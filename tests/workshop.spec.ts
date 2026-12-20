import { expect, test } from '@playwright/test'
import { World, jobs } from '../src/engine.ts'
import { combatValues } from '../src/combat-values.ts'

test('adventure workshop shows the current first hit, exact upgrades, materials and capped energy',async({page},info)=>{
  const w=new World(14,true)
  w.start()
  jobs.forEach((j,i)=>w.birth(['루아','아린','노을'][i],j))
  for(let i=0;i<6;i++){
    w.work([0,2])
    w.advance()
    if(w.phase==='merchant'){w.bargain(1);w.bargain(null)}
  }
  // Deliberately put the initial energy over cap for this boundary test.
  w.resolve=90
  const key='life-zero:first:v1:?seed=14'
  await page.goto('/?seed=14')
  await page.evaluate(({key,save})=>localStorage.setItem(key,JSON.stringify(save)),{key,save:w.snapshot()})
  await page.reload()
  await page.locator('[data-act=continue]').click()
  await expect(page.locator('[data-stat=energy]')).toHaveText('100%')
  await page.keyboard.press('i')
  const modal=page.getByRole('dialog')
  const check=async()=>{
    await expect(modal.locator('[data-resource=life]')).toHaveText(String(w.funds))
    await expect(modal.locator('[data-resource=core]')).toHaveText(w.core+'%')
    await expect(modal.locator('[data-resource=food]')).toHaveText(String(w.food))
    await expect(modal.locator('.forge-price')).toContainText('생명 에너지 4 + 코어 3%')
    await expect(modal).not.toContainText(/금화|광석/)
    for(const [stat,n] of Object.entries(combatValues(w)))await expect(modal.locator('[data-stat='+stat+']')).toHaveText(String(n))
    expect(await modal.evaluate(el=>el.scrollWidth<=el.clientWidth&&el.scrollHeight<=el.clientHeight)).toBe(true)
  }
  await check()
  await page.screenshot({path:info.outputPath('before.jpg'),quality:94})
  for(const keyName of ['blade','mail','blood'] as const){
    const gear=modal.locator('[data-act="gear:'+keyName+'"]')
    const before=combatValues(w),next=combatValues(w,keyName)
    for(const k of ['life','attack','defense'] as const){
      if(before[k]!==next[k])await expect(gear).toContainText(before[k]+' → '+next[k])
    }
    await gear.click()
    w.forge(keyName)
    await expect(modal.getByRole('status')).toContainText('+1강')
    await check()
    const save=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),key)
    for(const k of ['gear','ore','gold','core'] as const)expect(save.state[k]).toEqual(w[k])
    if(keyName==='mail')await page.screenshot({path:info.outputPath('after.jpg'),quality:94})
  }
  await page.keyboard.press('Escape')
  await page.reload()
  await page.locator('[data-act=continue]').click()
  await page.locator('[data-act=forge]').click()
  await check()
  await expect(modal.getByRole('status')).not.toHaveClass(/forged/)
})

test('new game · U respects the movie, chapter and empty purse, then works in free exploration',async({page},info)=>{
  await page.goto('/?seed=14')
  const act=(id:string)=>page.locator(`[data-act="${id}"]`)
  const smith=page.locator('.smith')
  await act('start').click()
  await act('creator:female').click()
  await expect(page.locator('[data-movie=opening]')).toBeVisible()
  await page.keyboard.press('u')
  await expect(smith).toHaveCount(0)
  await page.locator('[data-movie-skip]').click()
  for(let i=0;i<3;i++)await act('birth').click()
  const chapter=page.locator('.chapter-card')
  await chapter.locator('.upgrade-button[data-act=forge]').click()
  await expect(smith.locator('[data-resource=life]')).toHaveText('0')
  for(const item of ['blade','mail','blood'])await expect(act('gear:'+item)).toBeDisabled()
  await page.keyboard.press('u')
  await expect(chapter).toBeVisible()
  await act('explore').click()
  await expect(page.locator('.action-layout .upgrade-button[data-act=forge]')).toBeVisible()
  await page.screenshot({path:info.outputPath('upgrade-hud.jpg'),quality:94})
  await page.keyboard.press('u')
  await expect(smith).toBeVisible()
  await page.keyboard.press('u')
  await expect(smith).toHaveCount(0)
})

test('battle · a paid upgrade pauses the clock and survives reload, defeat and retry exactly once',async({page},info)=>{
  const w=new World(14,true)
  w.story=true
  w.start()
  jobs.forEach((job,i)=>w.birth(['루아','아린','노을'][i],job))
  for(let i=0;i<6;i++){
    w.work([])
    w.advance()
    if(w.phase==='merchant')w.bargain(null)
  }
  w.enterBattle()
  // A wounded checkpoint keeps the defeat test short without faking the hit or retry.
  w.hp=1
  const key='life-zero:first:v1:?seed=14'
  const act=(id:string)=>page.locator(`[data-act="${id}"]`)
  const read=async()=>World.restore(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),key))
  const smith=page.locator('.smith')
  await page.goto('/?seed=14')
  await page.evaluate(({key,save})=>localStorage.setItem(key,JSON.stringify(save)),{key,save:w.snapshot()})
  await page.reload()
  await act('continue').click()
  const reveal=page.locator('.judgment-beat')
  await expect(reveal).toBeVisible()
  await page.keyboard.press('u')
  await expect(smith).toHaveCount(0)
  await expect(reveal).toHaveCount(0)
  await page.locator('.action-layout .upgrade-button[data-act=forge]').click()
  await expect(smith).toBeVisible()
  const clock=()=>page.locator('.action-state').getAttribute('data-clock')
  const paused=await clock()
  expect(Number(paused)).toBeGreaterThan(0)
  await page.keyboard.press('w')
  await page.waitForTimeout(350)
  expect(await clock()).toBe(paused)
  const next=combatValues(w,'mail')
  await act('gear:mail').click()
  await expect(smith.locator('[data-stat=life]')).toHaveText(String(next.life))
  await expect(smith.locator('[data-stat=defense]')).toHaveText(String(next.defense))
  await expect(act('gear:mail')).toBeDisabled()
  await expect(page.locator('.action-vitals')).toContainText('7 / '+next.life)
  await page.screenshot({path:info.outputPath('battle-upgrade.jpg'),quality:94})
  const paid=async()=>{
    const saved=await read()
    expect(saved.funds).toBe(w.funds-4)
    expect(saved.core).toBe(w.core-3)
    expect(saved.gear.mail).toBe(1)
  }
  await paid()
  await page.reload()
  await act('continue').click()
  await expect(page.locator('.action-vitals')).toContainText('7 / '+next.life)
  await paid()
  await expect(act('retry')).toBeVisible({timeout:20000})
  await act('retry').click()
  await expect(page.locator('.action-vitals')).toContainText(next.life+' / '+next.life)
  await paid()
})
