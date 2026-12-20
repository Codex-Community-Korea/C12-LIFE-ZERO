import { expect, test, type Page } from '@playwright/test'
import { World, jobs } from '../src/engine.ts'

const checkpoint='life-zero:action:v1:?seed=58'
type Scenario = 'refusal'|'return'|'hesitate'|'revenge'
const point=(el:Element)=>({x:Number(el.getAttribute('data-x')),y:Number(el.getAttribute('data-y'))})

function prepared(scenario:Scenario){
  const visits={refusal:2,return:3,hesitate:2,revenge:0}[scenario]
  const w=new World(58)
  w.start()
  jobs.forEach((role,i)=>w.birth(['루아','아린','노을'][i],role))
  for(let day=0;day<6;day++){
    w.work(day<visits?[0,2]:[0,1])
    w.advance()
    if(day===2)w.bargain(scenario==='refusal'?null:2)
  }
  return w
}
async function load(page:Page,w:World){
  await page.addInitScript(({key,value})=>{
    if(!sessionStorage.getItem(key))sessionStorage.setItem(key,value)
  },{key:checkpoint,value:JSON.stringify(w.snapshot())})
  await page.goto('/?seed=58&mode=legacy')
}
async function startBattle(page:Page){
  await page.keyboard.press('e')
  await expect(page.locator('.action-boss')).toBeVisible()
}
const soldMarker=(page:Page)=>page.locator('.map-sold')

for(const scenario of ['refusal','return','hesitate','revenge'] as const){
  test(`sold encounter keeps original identity in ${scenario}`,async({page})=>{
    await load(page,prepared(scenario))
    await startBattle(page)
    if(scenario==='refusal'){
      await expect(soldMarker(page)).toHaveCount(0)
      await expect(page.locator('.action-party button')).toHaveCount(3)
      return
    }
    // A returned actor travels in the ordinary party but remains the original sold identity.
    if(scenario==='return'){
      await expect(page.locator('.action-party button').filter({hasText:'노을'})).toHaveCount(1)
      await expect(page.locator('.action-party button')).toHaveCount(3)
      await page.keyboard.press('3')
      await expect(page.locator('.action-state')).toHaveAttribute('data-active','2')
    }else{
      const actor=soldMarker(page)
      await expect(actor).toHaveAttribute('data-state',scenario)
      await expect(page.locator('.action-sold')).toContainText('노을')
      await expect(page.locator('.action-party button')).toHaveCount(2)
    }
    await page.keyboard.press('Tab')
    await expect(page.getByRole('dialog')).toBeVisible()
    const tab=page.getByRole('dialog').locator('[data-act="gene:2"]')
    await expect(tab).toContainText('노을')
    await tab.click()
    await expect(page.getByRole('dialog').locator('canvas.gene-portrait')).toBeVisible()
    await expect(page.getByRole('dialog')).toContainText('0000003a-2')
    await page.keyboard.press('Escape')
  })
}

test('keyboard appeal frees a hesitant companion during phase two and restores the rescue after reload',async({page})=>{
  const w=prepared('hesitate')
  while(w.canForge('mail'))w.forge('mail')
  w.enterBattle()
  // Start from a phase-two save with the original actor nearby. Both transactions use keyboard input.
  w.enemy=253
  w.actionProgress={elapsed:50,charge:40,pattern:3,bossX:750,bossY:515,slot:0,x:820,y:628}
  w.actionSold={slot:2,state:'hesitate',x:856,y:628,appealDelay:0,openings:0}
  await load(page,w)
  await expect(page.locator('.action-boss')).toBeVisible()
  await expect(soldMarker(page)).toHaveAttribute('data-state','hesitate')
  await expect(page.locator('.action-interact')).toContainText('노을')
  await page.keyboard.press('e')
  await expect(soldMarker(page)).toHaveAttribute('data-state','resisted')
  await page.keyboard.down('l')
  try{await expect(page.locator('.action-interact')).toContainText('사슬 끊기',{timeout:13500})}
  finally{await page.keyboard.up('l')}
  await page.keyboard.press('e')
  await expect(soldMarker(page)).toHaveAttribute('data-state','rescued')
  await expect(page.locator('.action-sold')).toContainText('노을')
  await page.reload()
  await expect(soldMarker(page)).toHaveAttribute('data-state','rescued')
  await expect(page.locator('.action-party button')).toHaveCount(2)
  expect(w.bonded).toBe(false)
})

test('revenge actor gets close enough to attack and the player can parry with L',async({page})=>{
  const w=prepared('revenge')
  w.enterBattle()
  // Put the boss well away from the test position so the parry count is attributable to the sold actor.
  w.actionProgress={elapsed:10,charge:30,pattern:0,bossX:840,bossY:290,slot:0,x:525,y:565}
  w.actionSold={slot:2,state:'revenge',x:599,y:565,appealDelay:0,openings:0}
  await load(page,w)
  const actor=soldMarker(page)
  await expect(actor).toHaveAttribute('data-state','revenge')
  const initial=await actor.evaluate(point)
  await page.keyboard.down('d')
  try{await page.waitForTimeout(85)}
  finally{await page.keyboard.up('d')}
  await expect.poll(async()=>{
    const time=Number(await actor.getAttribute('data-tell-time'))
    return time>0&&time<.16
  },{intervals:[22,26,31],timeout:9500}).toBe(true)
  await page.keyboard.down('l')
  try{await expect(page.locator('.action-state')).toHaveAttribute('data-parries','1',{timeout:2200})}
  finally{await page.keyboard.up('l')}
  await expect(page.locator('.action-interact')).toContainText('노을')
  await page.keyboard.press('e')
  await expect(actor).toHaveAttribute('data-state','resisted')
  expect(Number.isFinite(initial.x)).toBe(true)
})

test('a farmer sold from the other eligible slot enters the active boss room',async({page})=>{
  const w=new World(58)
  w.start()
  jobs.forEach((role,i)=>w.birth(['루아','아린','노을'][i],role))
  for(let day=0;day<6;day++){
    w.work(day<2?[0,1]:[0,2])
    w.advance()
    if(day===2){
      expect(w.canSell(0)).toBe(false)
      expect(w.canSell(1)).toBe(true)
      w.bargain(1)
    }
  }
  expect(w.sold.map(b=>[b.name,b.job])).toEqual([['아린','farmer']])
  await load(page,w)
  await startBattle(page)
  await expect(soldMarker(page)).toHaveAttribute('data-state','hesitate')
  await expect(page.locator('.action-sold')).toContainText('아린')
  await page.keyboard.press('Tab')
  await page.locator('[data-act="gene:1"]').click()
  await expect(page.getByRole('dialog')).toContainText('0000003a-1')
  await expect(page.getByRole('dialog')).toContainText('농부')
})
