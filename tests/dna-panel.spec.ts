import { test, expect } from '@playwright/test'
import { World, bond, inspect, jobs, stage, stages } from '../src/engine.ts'

test('adventure DNA book separates current abilities from inherited values and keeps departed lives readable',async({page})=>{
  const w=new World(58,true)
  w.start()
  jobs.forEach((job,i)=>w.birth(['아주오래남을이름','유리별','<노을>'][i],job))
  for(let day=1;day<=3;day++){
    w.work([0,1])
    w.advance()
  }
  w.bargain(1)
  w.bargain(null)
  await page.addInitScript(snapshot=>localStorage.setItem('life-zero:first:v1:?seed=58',JSON.stringify(snapshot)),w.snapshot())
  await page.goto('/?seed=58')
  await page.locator('[data-act="continue"]').click()
  await expect(page.locator('.action-state')).toBeVisible()
  await page.keyboard.press('Tab')
  const book=page.locator('.dna-modal')
  const details=book.locator('[data-dna-detail]')
  for(const [i,b] of w.beings.entries()){
    await page.keyboard.press(String(i+1))
    await expect(book.locator('#dna-title')).toHaveText(b.name)
    await expect(book.locator('.gene-stage [aria-current]')).toHaveText(stages[stage(b)])
    await expect(book.locator('.dna-temper')).toContainText(inspect(b).mood)
    await expect(book.locator('meter[aria-label="유대"]')).toHaveAttribute('value',String(bond(b)))
    await expect(book.locator('.gene-id code')).toBeHidden()
    await expect(book.locator('.dna-skill kbd')).toHaveCount(b.sold?0:1)
    if(i===0)await details.click()
    else await page.keyboard.press('v')
    await expect(book.locator('.gene-id code')).toBeVisible()
    await expect(book.locator('.gene-id code')).toHaveText(b.dna.genes.id)
    await expect(book.locator('.gene-history div')).toHaveCount(b.memories.length)
    if(b.sold)await expect(book.locator('.gene-history')).toContainText('상인에게 넘겨짐')
    expect(await book.evaluate(el=>el.scrollWidth<=el.clientWidth&&el.scrollHeight<=el.clientHeight)).toBe(true)
    expect(await book.locator('.gene-history').evaluate(el=>el.clientHeight)).toBeGreaterThan(45)
    await page.keyboard.press('v')
    await expect(book.locator('.dna-simple')).toBeVisible()
  }
  await page.keyboard.press('Tab')
  await expect(book).toBeHidden()
})
