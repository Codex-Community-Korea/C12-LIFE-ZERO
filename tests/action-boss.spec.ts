import { test, expect, type Page } from '@playwright/test'
import { World, jobs } from '../src/engine.ts'

const checkpoint='life-zero:action:v1:?seed=58'
const world=()=>{
  const w=new World(58)
  w.start()
  jobs.forEach((job,index)=>w.birth(['루아','아린','노을'][index],job))
  return w
}
const press=(page:Page,id:string)=>page.locator(`[data-act="${id}"]`).click()
const position=(el:Element)=>({
  x:Number((el as HTMLElement).dataset.x),
  y:Number((el as HTMLElement).dataset.y),
})

test('action mode passes the third-night choice to the next expedition',async({page})=>{
  const w=world()
  for(const slots of [[0,2],[0,2],[0,2]]){w.work(slots);w.advance()}
  await page.addInitScript(({key,value})=>sessionStorage.setItem(key,value),{key:checkpoint,value:JSON.stringify(w.snapshot())})
  await page.goto('/?seed=58')
  await expect(page.getByRole('heading',{name:'생명의 값'})).toBeVisible()
  await expect(page.locator('[data-act="offer:0"]')).toBeDisabled()
  await page.keyboard.press('3')
  await expect(page.getByRole('heading',{name:'돌이킬 수 없는 거래'})).toBeVisible()
  await press(page,'sell')
  await expect(page.getByRole('heading',{name:'잿빛 회랑'})).toBeVisible()
  await expect(page.locator('.action-party button')).toHaveCount(2)
  await page.keyboard.press('f')
  await expect(page.getByRole('heading',{name:'별빛 대장간'})).toBeVisible()
  await press(page,'gear:mail')
  await expect(page.getByRole('dialog')).toContainText('밤의 갑옷 +1')
  await page.keyboard.press('Escape')
  await expect(page.locator('.action-vitals')).toContainText('생명의 고리')
})

test('real-time sovereign changes form and yields the existing freedom ending',async({page})=>{
  test.setTimeout(65000)
  const w=world()
  for(let d=0;d<6;d++){
    w.work(d<3?[0,2]:[0,1])
    w.advance()
    if(d===2)w.bargain(2)
  }
  w.forge('mail')
  w.forge('mail')
  while(w.canForge('blade'))w.forge('blade')
  await page.addInitScript(({key,value})=>{
    if(!sessionStorage.getItem(key))sessionStorage.setItem(key,value)
  },{key:checkpoint,value:JSON.stringify(w.snapshot())})
  const errors:string[]=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.goto('/?seed=58')
  await expect(page.getByRole('heading',{name:'질서의 지배자'})).toBeVisible()
  await page.keyboard.press('f')
  await expect(page.locator('.action-announcement')).toContainText('귀환')
  const box=await page.locator('#world canvas').boundingBox()
  if(!box)throw Error('Canvas missing')
  const coordinates=(e:{x:number;y:number})=>({
    x:box.x+(800+(e.x-480)*1.36)*box.width/1600,
    y:box.y+(450+(e.y-473)*1.36)*box.height/900,
  })
  const boss=page.locator('.map-foe[title="질서의 지배자"]')
  const hero=page.locator('.action-state')
  let phase=1
  for(let i=0;i<155;i++){
    if(await page.getByRole('heading',{name:'마지막 권능'}).isVisible())break
    if(!await boss.count())break
    if(await page.locator('[data-act=retry]').isVisible())throw Error('Defeated before reaching freedom')
    const a=await hero.evaluate(position)
    const b=await boss.evaluate(position)
    const target=coordinates(b)
    const label=await page.locator('.action-boss span').textContent()
    const next=Number(label?.[0])
    if(next>phase){
      phase=next
      await page.screenshot({path:'test-results/screens/action-boss-'+phase+'.jpg',quality:91})
    }
    await page.mouse.move(target.x,target.y)
    const d=Math.hypot(b.x-a.x,b.y-a.y)
    const keys=[]
    if(d>154){
      if(Math.abs(b.x-a.x)>28)keys.push(b.x>a.x?'d':'a')
      if(Math.abs(b.y-a.y)>40)keys.push(b.y>a.y?'s':'w')
    }
    const life=await page.locator('.action-vitals span').innerText()
    const [hp,max]=life.split('/').map(Number)
    const food=Number((await page.locator('.action-vitals small').innerText()).match(/식량 (\d+)/)?.[1])
    if(hp<max*.55&&food>=2){
      await page.keyboard.press('2')
      await page.keyboard.press('e')
      await page.keyboard.press('1')
    }
    for(const key of keys)await page.keyboard.down(key)
    try{
      if(d<225){
        await page.keyboard.press('q')
        await page.keyboard.press('r')
      }
      await page.mouse.down()
      await page.waitForTimeout(230)
      await page.mouse.up()
    }finally{
      for(const key of keys)await page.keyboard.up(key)
    }
  }
  expect(phase).toBe(3)
  await expect(page.getByRole('heading',{name:'마지막 권능'})).toBeVisible()
  await press(page,'free')
  await expect(page.getByRole('heading',{name:'주인 없는 봄'})).toBeVisible()
  await press(page,'signal')
  await expect(page.getByRole('heading',{name:'라이프 제로 Ⅱ'})).toBeVisible()
  expect(errors).toEqual([])
})
