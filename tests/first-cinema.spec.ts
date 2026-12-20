import { expect, test, type Page } from '@playwright/test'
import { World, jobs } from '../src/engine.ts'

const checkpoint = 'life-zero:first:v1:?seed=58'
const url = '/?seed=58'
const button = (page: Page, key: string) => page.locator(`[data-act="${key}"]`)

test('The First Life · settings, both Creator options and skippable opening', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(url)
  await expect(page.getByRole('heading', { name: 'LIFE ZERO' })).toBeVisible()
  await expect(button(page, 'continue')).toBeDisabled()
  await page.screenshot({ path: info.outputPath('sanctuary.jpg') })
  await button(page, 'settings').click()
  const settings = page.getByRole('dialog', { name: '설정' })
  await settings.locator('#volume').fill('42')
  await expect(settings.locator('#volume-value')).toHaveText('42%')
  await settings.locator('#music').fill('23')
  await expect(settings.locator('#music-value')).toHaveText('23%')
  await button(page, 'preset:wasd').click()
  await button(page, 'shake').click()
  await settings.getByRole('button', { name: '확인' }).click()
  await button(page, 'settings').click()
  await expect(settings.locator('#volume')).toHaveValue('42')
  await expect(settings.locator('#music')).toHaveValue('23')
  await expect(button(page, 'preset:wasd')).toHaveAttribute('aria-pressed', 'true')
  await expect(button(page, 'shake')).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.press('Escape')
  await button(page, 'start').click()
  const portraits = page.locator('.origin-choice img')
  await expect(portraits).toHaveCount(2)
  await expect.poll(() => portraits.evaluateAll(images =>
    new Set(images.map(img => (img as HTMLImageElement).naturalWidth ? (img as HTMLImageElement).src : '').filter(Boolean)).size
  )).toBe(2)
  await page.screenshot({ path: info.outputPath('creators.jpg') })
  await button(page, 'creator:male').click()
  const intro = page.locator('.opening')
  await expect(intro.locator('video')).toHaveAttribute('src',/opening.mp4/)
  await expect(intro).toContainText('OpenAI')
  await page.keyboard.press('Escape')
  await expect(intro).toHaveCount(0)
  await expect(button(page, 'birth')).toBeVisible()
  expect(errors).toEqual([])
})

const endings = [
  { route: 'control', title: 'THE GOD', sold: [0], quote: 'You created life. Then took its freedom away.' },
  { route: 'freedom', title: 'THE LEGACY', sold: [0, 1, 2], quote: '세 이름을 불러 보았다. 기록에는 목소리가 없었다.' },
  { route: 'rescue', title: 'THE FIRST FAMILY', sold: [], quote: '당신은 생명을 만들었다. 생명은 당신에게 가족이 무엇인지 가르쳐 주었다.' },
] as const

// This fixture isolates the film renderer. The live campaign tests exercise battle input separately.
function beforeFilm(route: string, sold: readonly number[]) {
  const world = new World(58, true)
  world.start()
  jobs.forEach((job, i) => world.birth(['새벽솔','찬이슬','반달'][i], job))
  world.journal.push('이름나무에 첫 발자국을 그렸다.')
  for (let day=0; day<6; day++) {
    world.work([[0, 2], [1, 2], [0, 1]][day%3].filter(slot => !world.beings[slot].sold))
    world.advance()
    if (day === 2) {
      sold.forEach(slot => world.bargain(slot))
      world.bargain(null)
    }
  }
  world.enterBattle()
  world.finishActionBattle(true)
  expect(world.phase).toBe('choice')
  if(route!=='control')expect(world.bonded).toBe(route==='rescue')
  return world
}

for (const { route, sold, title, quote } of endings) {
  test(`The First Life · ${title} recalls the right companions, ends with an exhausted core and can replay`, async ({ page }, info) => {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    const world = beforeFilm(route, sold)
    await page.addInitScript(({key, save}) => localStorage.setItem(key, save),
      {key:checkpoint, save:JSON.stringify(world.snapshot())})
    await page.goto(url)
    await button(page, 'continue').click()
    const choice = page.locator('.last-choice')
    await expect(choice).toContainText('0.00%')
    await expect(button(page,'free')).toContainText(world.bonded?'동행':'DNA')
    await expect(button(page,'control')).toContainText('지배')
    await page.screenshot({path:info.outputPath(route+'-choice.jpg')})
    await button(page,route==='control'?'control':'free').click()
    expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)!).state.core,checkpoint)).toBe(0)
    const film = page.locator('.first-life-film')
    const cast = film.locator('.cinema-cast')
    const lines: string[] = []
    for(let beat=1; beat<=10; beat++){
      await expect(film).toHaveAttribute('data-beat', String(beat))
      await expect(film).toHaveAttribute('data-ending', route)
      lines.push(await film.locator('.cinema-words p').innerText())
      if(beat===1) {
        await expect(film).toContainText('기억')
        await expect(cast.locator('canvas')).toHaveCount(sold.length || 1)
        for(const member of world.sold)await expect(film).toContainText(member.name)
        if(!sold.length)await expect(film).toContainText(world.journal[0])
        await page.screenshot({path:info.outputPath(route+'-memory.jpg')})
      }
      if(beat===3 || beat===6){
        for(const member of world.sold)await expect(cast).not.toContainText(member.name)
      }
      if(beat===6 && route==='rescue'){
        await expect(cast.locator('canvas')).toHaveCount(3)
        expect(await cast.evaluate(group => {
          const frame = group.closest('.cinema-stage')!.getBoundingClientRect()
          return Array.from(group.querySelectorAll('canvas')).every(canvas => {
            const bounds = canvas.getBoundingClientRect()
            return bounds.top >= frame.top && bounds.bottom <= frame.bottom
          })
        })).toBe(true)
        await page.screenshot({path:info.outputPath('reunion.jpg')})
      }
      if(beat===5&&route==='freedom')await expect(film).toContainText('숨을 거뒀다')
      if(beat>=5&&route==='freedom')await expect(cast.locator('canvas')).toHaveCount(0)
      if(beat===5&&route==='control')await expect(film).toContainText('다음 세대')
      if(beat===7){
        await expect(film.locator('p')).toHaveText(quote)
        await expect(film.locator('h2')).toHaveText(title)
        await page.screenshot({path:info.outputPath(route+'-ending.jpg')})
      }
      if(beat===8)await expect(film).toContainText('LIFE CORE: 0.00%')
      if(beat===9){
        await expect(film).toContainText('새로운 생명 신호')
        await expect(film).toContainText(route==='control'?'군대':route==='freedom'?'DNA':'함께 자랄 집')
      }
      if(beat===10){
        await expect(film).toContainText('LIFE ZERO II — THE LIFE HARVESTER')
        await expect(film).toContainText('이번에는 생명을 지킬 것인가, 이용할 것인가.')
        await page.screenshot({path:info.outputPath('harvester.jpg')})
      }
      await page.keyboard.press('Enter')
    }
    if(route==='rescue'){
      expect([lines[1],lines[2],lines[4],lines[5]]).toEqual([
        '이제 내 명령을 따르지 않아도 돼.', '알아요.', '그런데 왜 돌아온 거야?', '이번에는 우리가 당신을 선택했으니까요.',
      ])
    }
    await expect(film).toHaveCount(0)
    await expect(page.locator('[data-movie=ending]')).toBeVisible()
    await page.locator('[data-movie-skip]').click()
    await expect(page.getByRole('heading', { name:title })).toBeVisible()
    await button(page,'cinema').click()
    await expect(film).toHaveAttribute('data-beat','1')
    await page.keyboard.press('Escape')
    await expect(film).toHaveCount(0)
    await button(page,'signal').click()
    await expect(page.locator('[data-movie]')).toHaveCount(0)
    await expect(page.getByRole('heading', { name:'LIFE ZERO II — THE LIFE HARVESTER' })).toBeVisible()
    expect(errors).toEqual([])
  })
}
