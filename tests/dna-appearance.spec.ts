import { expect, test, type Page } from '@playwright/test'
import { createHash } from 'node:crypto'
import { World, jobs, stages } from '../src/engine.ts'

const BASE = 'life-zero:action:v1:'
const names = ['루아', '아린', '노을']

async function birth(page: Page) {
  const start = page.locator('[data-act="start"]')
  await expect(start).toBeVisible()
  await start.focus()
  await page.keyboard.press('Enter')
  for (let i = 1; i <= 3; i++) {
    await expect(page.locator('.birth-left .kicker')).toContainText(`${i} / 3`)
    await page.keyboard.press('Enter')
  }
  await expect(page.locator('.action-state')).toBeVisible()
}

async function readGenes(page: Page, slot: number, classic = false) {
  if (classic) await page.locator(`[data-act="memory:${slot}"]`).click()
  else {
    await expect(page.locator('.action-state')).toBeVisible()
    await page.keyboard.press('Tab')
  }
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await dialog.locator(`[data-act="gene:${slot}"]`).click()
  const look = dialog.locator('.gene-look')
  const identity = (await dialog.locator('.gene-id code').textContent())!.trim()
  const race = await look.getAttribute('data-race')
  const element = await look.getAttribute('data-element')
  const colors = await look.locator('i').evaluateAll(items =>
    items.map(item => getComputedStyle(item).backgroundColor),
  )
  const portrait = await dialog.locator('canvas.gene-portrait').evaluate((surface: HTMLCanvasElement) => {
    const ctx = surface.getContext('2d')
    if (!ctx) throw new Error('Canvas unavailable')
    const { data } = ctx.getImageData(0, 0, surface.width, surface.height)
    let painted = 0
    for (let i = 3; i < data.length; i += 4) if (data[i] > 24) painted++
    return { image: surface.toDataURL(), painted }
  })
  expect(portrait.painted).toBeGreaterThan(100)
  const digest = createHash('sha256').update(portrait.image).digest('hex')
  const label = (await dialog.locator('.gene-stage').innerText()).trim()
  await page.keyboard.press('Escape')
  return { identity, race, element, colors, digest, label }
}

function world(seed = 58) {
  const run = new World(seed)
  run.start()
  jobs.forEach((job, i) => run.birth(names[i], job))
  return run
}

async function loadFixture(page: Page, value: World, suffix: string) {
  const url = '/?seed=58&fixture=' + suffix + '&mode=legacy'
  const key = BASE + url.slice(1).replace('&mode=legacy','')
  await page.addInitScript(({ key, save, search }) => {
    if (location.search === search && !sessionStorage.getItem(key)) sessionStorage.setItem(key, save)
  }, { key, save: JSON.stringify(value.snapshot()), search: url.slice(1) })
  await page.goto(url)
}

test('each unseeded birth gets new DNA looks while reload and seeded birth reproduce them', async ({ page }) => {
  const created = []
  for (let i = 0; i < 3; i++) {
    const fresh = await page.context().newPage()
    try {
      await fresh.goto('/?mode=legacy')
      await birth(fresh)
      const look = await readGenes(fresh, 0)
      created.push(look)
      await fresh.reload()
      expect(await readGenes(fresh, 0)).toEqual(look)
    } finally {
      await fresh.close()
    }
  }
  expect(new Set(created.map(look => look.identity)).size).toBe(3)
  expect(new Set(created.map(look => look.digest)).size).toBe(3)

  await page.goto('/?seed=58&mode=legacy')
  await birth(page)
  const seeded = await readGenes(page, 0)
  expect(seeded.identity).toBe('0000003a-0')
  const replay = await page.context().newPage()
  try {
    await replay.goto('/?seed=58&mode=legacy')
    await birth(replay)
    expect(await readGenes(replay, 0)).toEqual(seeded)
  } finally {
    await replay.close()
  }

  await page.goto('/?seed=58&mode=classic')
  await page.locator('[data-act="start"]').click()
  for (let i = 0; i < 3; i++) await page.locator('[data-act="birth"]').click()
  expect(await readGenes(page, 0, true)).toEqual(seeded)
})

test('growth changes the silhouette without rerolling its identity or sold portrait', async ({ page }, info) => {
  const appearances = []
  for (const [age, stageName] of stages.entries()) {
    const run = world()
    for (let d = 0; d < age; d++) {
      run.work([0, 2])
      run.advance()
      if (d === 2) run.bargain(null)
    }
    await loadFixture(page, run, 'stage-' + age)
    await expect(page.locator('.action-state')).toBeVisible()
    const genes = await readGenes(page, 2)
    expect(genes.identity).toBe('0000003a-2')
    expect(genes.label).toContain(stageName)
    appearances.push(genes)
  }
  expect(new Set(appearances.map(genes => genes.digest)).size).toBe(4)
  for (const { race, element, colors } of appearances.slice(1)) {
    expect({ race, element, colors }).toEqual({
      race: appearances[0].race, element: appearances[0].element, colors: appearances[0].colors,
    })
  }

  const sold = world()
  for (let d = 0; d < 6; d++) {
    sold.work(d < 2 ? [0, 2] : [0, 1])
    sold.advance()
    if (d === 2) sold.bargain(2)
  }
  sold.enterBattle()
  await loadFixture(page, sold, 'sold')
  await expect(page.locator('.map-sold')).toHaveAttribute('title', names[2])
  await expect(page.locator('.action-sold')).toContainText(names[2])
  await page.screenshot({ path: info.outputPath('sold-original-actor.png') })
  expect(await readGenes(page, 2)).toEqual(appearances[2])
  await page.reload()
  await expect(page.locator('.map-sold')).toHaveAttribute('title', names[2])
  expect(await readGenes(page, 2)).toEqual(appearances[2])
})
