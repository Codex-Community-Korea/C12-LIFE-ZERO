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
