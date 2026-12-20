import { expect,test } from '@playwright/test'
import { World, jobs, bond } from '../src/engine.ts'

test('life rift · leave, approach with a different helper, link a pair or exchange core for energy',async({page},info)=>{
  const w=new World(14,true)
  w.start()
  jobs.forEach((job,i)=>w.birth(['루아','아린','노을'][i],job))
  for(let i=0;i<2;i++){w.work([0,1]);w.advance()}
  const key='life-zero:first:v1:?seed=14'
  const saved=async()=>World.restore(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)!),key))
  const act=(id:string)=>page.locator('[data-act="'+id+'"]')
  const interact=page.locator('.action-interact')
  for(const path of ['stabilize','extract']){
    // Leave the live field before writing the next checkpoint. Closing a
    // running field automatically saves the player's latest position.
    await page.goto('/?seed=14')
    await page.evaluate(({key,save})=>localStorage.setItem(key,JSON.stringify(save)),{key,save:w.snapshot()})
    await page.reload()
    await act('continue').click()
    await expect(page.locator('.action-state')).toHaveAttribute('data-region','3')
    await page.mouse.click(640+1.04*(516-480),360+1.04*(405-473),{button:'right'})
    await expect(interact).toContainText('생명의 균열')
    await expect(act('switch:1')).toContainText('빛 잇기')
    await expect.poll(async()=>Number(await act('switch:1').getAttribute('data-x'))).toBeGreaterThan(552)
    if(path==='stabilize')await page.screenshot({path:info.outputPath('rift-field.jpg'),quality:95})
    await page.keyboard.press('f')
    await expect(act('reply:1')).toContainText('코어 −6%')
    await act('reply:2').click()
    await page.mouse.move(20,425)
    await expect(interact).toContainText('생명의 균열')
    expect((await saved()).echoes).toEqual([])
    if(path==='extract')await page.keyboard.press('2')
    await page.keyboard.press('f')
    if(path==='stabilize'){
      await expect(act('reply:0')).toContainText('신뢰 +12 · 유대 +15')
      await page.screenshot({path:info.outputPath('rift-choice.jpg'),quality:95})
      await act('reply:0').click()
    }else{
      await expect(act('reply:1')).toContainText('코어 −4%')
      await act('reply:1').click()
    }
    await expect(interact).toHaveCount(0)
    const result=await saved()
    expect(result.echoes).toEqual([3])
    expect(result.core).toBe(w.core-(path==='extract'?4:0))
    expect(result.funds).toBe(w.funds+(path==='extract'?8:0))
    expect(result.dna).toEqual(w.dna)
    expect(bond(result.beings[0],1)).toBe(path==='extract'?30:45)
    expect(result.beings[1].trust).toBe(path==='extract'?60:72)
    await page.reload()
    await act('continue').click()
    await expect(page.locator('.action-state')).toHaveAttribute('data-region','3')
    await expect(interact).toHaveCount(0)
    expect((await saved()).beings).toEqual(result.beings)
  }
})
