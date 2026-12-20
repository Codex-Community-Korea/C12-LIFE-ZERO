import { expect, test, type Page } from '@playwright/test'
import { World, jobs, type Ending } from '../src/engine.ts'

const checkpoint = 'life-zero:action:v1:?seed=58'
const party = ['루아', '아린', '노을']
const routes = [
  { ending: 'control', title: '영원한 정원', credit: 'THE GOD' },
  { ending: 'freedom', title: '주인 없는 봄', credit: 'THE FREEDOM' },
  { ending: 'rescue', title: '나의 첫 번째 생명', credit: 'THE FIRST FAMILY' },
] as const

function endingWorld(ending: Ending) {
  const world = new World(58)
  world.start()
  for (const [slot, job] of jobs.entries()) world.birth(party[slot], job)
  const sold = ending === 'freedom'
  for (let day = 0; day < 6; day++) {
    const slots = sold && day > 2 ? [0, 1] : [[0, 2], [1, 2], [0, 1]][day % 3]
    world.work(slots)
    world.advance()
    if (day === 2) world.bargain(sold ? 2 : null)
  }
  world.forge('mail')
  world.enterBattle()
  world.beginActionBattle()
  world.finishActionBattle(ending !== 'defeat')
  if (ending !== 'defeat') world.choose(ending === 'control')
  return world
}

async function restore(page: Page, world: World) {
  await page.addInitScript(({ key, save }) => {
    if (sessionStorage.getItem(key) === null) sessionStorage.setItem(key, save)
  }, { key: checkpoint, save: JSON.stringify(world.snapshot()) })
  await page.goto('/?seed=58&mode=legacy')
}

for (const route of routes) {
  test(`${route.credit} retains the checkpoint, draws original portraits and reaches the sequel signal`, async ({ page }, info) => {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    const world = endingWorld(route.ending)
    expect(world.ending).toBe(route.ending)
    await restore(page, world)

    const cinema = page.getByRole('dialog', { name: route.title })
    await expect(cinema).toHaveAttribute('data-beat', '1')
    await expect(page.locator('.ending-screen')).toBeHidden()
    await expect(cinema).toHaveAttribute('data-ending', route.ending)
    await expect(cinema.getByRole('heading', { name: route.title })).toBeVisible()
    await expect(cinema.getByText(route.credit, { exact: true })).toBeVisible()
    await expect(cinema).toContainText('기억 · 루아')
    const portrait = cinema.locator('canvas').first()
    await expect(portrait).toBeVisible()
    expect(await portrait.evaluate((canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext('2d')
      if (!ctx) return 0
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
      let painted = 0
      for (let i = 3; i < data.length; i += 4) if (data[i] > 24) painted++
      return painted
    })).toBeGreaterThan(100)
    await page.screenshot({ path: info.outputPath(route.ending + '-memory.png') })

    if (route.ending === 'control') {
      await expect(cinema).toHaveAttribute('data-beat', '2', { timeout: 8500 })
    } else {
      await page.keyboard.press('Enter')
      await expect(cinema).toHaveAttribute('data-beat', '2')
    }
    if (route.ending === 'freedom') {
      await page.reload()
      await expect(cinema).toHaveAttribute('data-beat', '1')
      await page.keyboard.press('Enter')
      await expect(cinema).toHaveAttribute('data-beat', '2')
    }
    for (let beat = 3; beat <= 7; beat++) {
      await page.keyboard.press('Enter')
      await expect(cinema).toHaveAttribute('data-beat', String(beat))
    }
    await expect(cinema).toContainText('거기에도 생명이 있나요?')
    await page.screenshot({ path: info.outputPath(route.ending + '-signal.png') })
    await page.keyboard.press('Enter')
    await expect(cinema).toHaveCount(0)
    await expect(page.getByRole('heading', { name: route.title })).toBeVisible()

    await page.reload()
    await expect(cinema).toHaveCount(0)
    await expect(page.getByRole('heading', { name: route.title })).toBeVisible()
    await page.locator('[data-act="cinema"]').click()
    await expect(cinema).toHaveAttribute('data-beat', '1')
    await page.keyboard.press('Escape')
    await expect(cinema).toHaveCount(0)
    await page.locator('[data-act="signal"]').click()
    await expect(page.getByRole('heading', { name: '라이프 제로 Ⅱ' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { name: '라이프 제로 Ⅱ' })).toBeVisible()
    expect(errors).toEqual([])
  })
}

test('restoring a defeat and retrying resets the live boss and party life', async ({ page }) => {
  const world = endingWorld('defeat')
  const retryHp = world.power.life
  await restore(page, world)
  await expect(page.getByRole('heading', { name: '빛이 꺼진 자리' })).toBeVisible()
  await expect(page.locator('.cinema')).toHaveCount(0)

  await page.reload()
  await expect(page.getByRole('heading', { name: '빛이 꺼진 자리' })).toBeVisible()
  await page.locator('[data-act="retry"]').click()
  await expect(page.locator('.action-boss')).toContainText('390 / 390')
  await expect(page.locator('.action-vitals')).toContainText(`${retryHp} / ${retryHp}`)
  await expect(page.locator('.action-state')).toBeVisible()

  await page.reload()
  await expect(page.locator('.action-boss')).toContainText('390 / 390')
  await expect(page.locator('.action-state')).toBeVisible()
  await expect(page.locator('[data-act="retry"]')).toHaveCount(0)
})
