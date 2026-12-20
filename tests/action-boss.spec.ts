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

test('action mode passes the third-night choice to the next expedition',async({page})=>{
  const w=world()
  for(const slots of [[0,2],[0,2],[0,2]]){w.work(slots);w.advance()}
  await page.addInitScript(({key,value})=>sessionStorage.setItem(key,value),{key:checkpoint,value:JSON.stringify(w.snapshot())})
  await page.goto('/?seed=58&mode=legacy')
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

test('keyboard fight clears all three forms and measures the production battle',async({page})=>{
  test.setTimeout(240000)
  const w=world()
  for(let d=0;d<6;d++){
    w.work(d<3?[0,2]:[0,1])
    w.advance()
    if(d===2)w.bargain(2)
  }
  w.forge('mail')
  w.forge('mail')
  while(w.canForge('blade'))w.forge('blade')
  await page.clock.install()
  await page.addInitScript(({key,value})=>{
    if(!sessionStorage.getItem(key))sessionStorage.setItem(key,value)
  },{key:checkpoint,value:JSON.stringify(w.snapshot())})
  const errors:string[]=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.goto('/?seed=58&mode=legacy')
  await expect(page.getByRole('heading',{name:'질서의 지배자'})).toBeVisible()
  await page.keyboard.press('e')
  await expect(page.locator('.action-announcement')).toContainText('귀환')
  const forms=new Set<number>()
  const attacks=new Set<string>()
  const held=new Set<string>()
  let seconds=0
  let parries=0
  let acted=false
  let status=''
  async function holding(keys:string[]) {
    for(const key of held){
      if(keys.includes(key))continue
      await page.keyboard.up(key)
      held.delete(key)
    }
    for(const key of keys){
      if(held.has(key))continue
      await page.keyboard.down(key)
      held.add(key)
    }
  }
  async function statusView() {
    return page.evaluate(()=>{
      const actor=document.querySelector<HTMLElement>('.action-state')?.dataset
      const boss=document.querySelector<HTMLElement>('.map-foe[title="질서의 지배자"]')?.dataset
      const tell=document.querySelector<HTMLElement>('.action-tell')
      const form=document.querySelector<HTMLElement>('.action-boss')
      const hp=document.querySelector('.action-vitals>div>span')?.textContent
      const label=form?.querySelector('span')?.textContent
      if(!actor||!boss||!form)return null
      return {x:Number(actor.x),y:Number(actor.y),bossX:Number(boss.x),bossY:Number(boss.y),
        phase:Number(form.dataset.phase),time:Number(actor.clock),parry:Number(actor.parries),
        exposed:Number(form.dataset.exposed),tell:tell?{until:Number(tell.dataset.until),shape:tell.dataset.shape,
          range:Number(tell.dataset.range),inner:Number(tell.dataset.inner),x:Number(tell.dataset.x),
          y:Number(tell.dataset.y),blockable:tell.dataset.blockable==='true',label:tell.textContent?.trim()??''}:null,
        hp,label}
    })
  }
  await page.clock.pauseAt(new Date(Date.now()+100))
  try{
    for(let step=0;step<2850;step++){
      const current=await statusView()
      if(!current)break
      status=`life ${current.hp} · boss ${current.label} · ${current.time.toFixed(1)}s`
      seconds=current.time
      parries=current.parry
      const {phase,tell}=current
      if(!forms.has(phase)&&phase>1)
        await page.screenshot({path:`test-results/screens/action-boss-${phase}.jpg`,quality:91})
      forms.add(phase)
      const dx=current.bossX-current.x,dy=current.bossY-current.y
      const distance=Math.hypot(dx,dy)
      const goal=distance>132
      const motion:string[]=[]
      if(goal&&Math.abs(dx)>30)motion.push(dx>0?'d':'a')
      if(goal&&Math.abs(dy)>34)motion.push(dy>0?'s':'w')
      const face=()=>[Math.abs(dx)>=Math.abs(dy)?(dx>0?'d':'a'):(dy>0?'s':'w')]
      if(tell){
        attacks.add(tell.label)
        if(tell.until<.36&&tell.until>.20&&tell.blockable&&distance<220){
          await holding(face())
          await page.clock.runFor(36)
          await holding([])
        }
        const d=Math.hypot(tell.x-current.x,tell.y-current.y)
        const inRange=tell.shape==='ring'?d>=tell.inner-18&&d<=tell.range+15:tell.shape==='ray'||d<=tell.range+14
        if(tell.until>.48)acted=false
        if(tell.until<=.165&&inRange&&!acted){
          acted=true
          await holding(tell.blockable?face():motion)
          if(tell.blockable)await page.keyboard.down('l')
          else await page.keyboard.down('Space')
          await page.clock.runFor(205)
          if(tell.blockable)await page.keyboard.up('l')
          else await page.keyboard.up('Space')
          await holding([])
          continue
        }
        await holding(motion)
        await page.clock.runFor(tell.until<.45?57:123)
      }else{
        acted=false
        if(current.exposed>.08){
          await holding(goal?[...motion,'j']:['j'])
          if(distance<220)await page.keyboard.press('k')
        }else await holding(motion)
        await page.clock.runFor(126)
      }
      if(errors.length)throw Error(errors.join('\n'))
    }
  }finally{
    await holding([])
    await page.clock.resume()
  }
  expect([...forms],status).toEqual([1,2,3])
  expect(attacks.size).toBeGreaterThanOrEqual(8)
  expect(parries).toBeGreaterThan(10)
  expect(seconds).toBeGreaterThanOrEqual(175)
  expect(seconds).toBeLessThan(300)
  await expect(page.getByRole('heading',{name:'마지막 권능'}),status).toBeVisible()
  await press(page,'free')
  await expect(page.locator('.cinema')).toContainText('THE FREEDOM')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading',{name:'주인 없는 봄'})).toBeVisible()
  await press(page,'signal')
  await expect(page.getByRole('heading',{name:'라이프 제로 Ⅱ'})).toBeVisible()
  const measurement=`${seconds.toFixed(1)}s, ${parries} parries, ${attacks.size} telegraphs`
  console.log('Production boss:',measurement)
  await test.info().attach('boss timing',{body:measurement,contentType:'text/plain'})
  expect(errors).toEqual([])
})
