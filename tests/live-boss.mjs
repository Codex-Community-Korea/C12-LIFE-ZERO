// Optional wall-clock playtest. Start a production preview first. No clock
// override, input injection into the engine, or mutations after Continue.
import { chromium } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { World,jobs } from '../src/engine.ts'
import { growthParty } from '../src/journey.ts'

const mask=Number(process.env.LIFE_ZERO_SALE_MASK??7)
assert.ok(Number.isInteger(mask)&&mask>=0&&mask<=7)
const saleOrder=[2,0,1].filter(i=>mask&(1<<i))
const folder='test-results/live-boss'+(mask===7?'':'-'+mask)
await mkdir(folder,{recursive:true})
const w=new World(58,true)
w.start()
jobs.forEach((job,i)=>w.birth(['루아','아린','노을'][i],job))
for(let day=1;day<=6;day++){
  w.work(growthParty(w))
  w.advance()
  if(day===3){
    for(const i of saleOrder)w.bargain(i)
    if(w.phase==='merchant')w.bargain(null)
  }
}
w.forge('blade')
for(let i=0;i<5;i++)w.forge('mail')
w.enterBattle()
const browser=await chromium.launch()
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'no-preference'})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.addInitScript(save=>localStorage.setItem('life-zero:first:v1:?seed=58',JSON.stringify(save)),w.snapshot())
  await page.goto('http://127.0.0.1:'+(Number(process.env.LIFE_ZERO_PORT)||4173)+'/?seed=58')
  await page.locator('[data-act=continue]').click()
  await page.waitForSelector('.action-state')
  const start=performance.now()
  const time=()=>Math.round((performance.now()-start)/100)/10
  const forms=new Set(),acted=new Set(),captures=new Set()
  let since=0,last
  const story=new Map()
  while(time()<160){
    const state=await page.evaluate(()=>{
      const get=q=>document.querySelector(q)?.dataset
      const actor=get('.action-state')
      const title=document.querySelector('.judgment-beat')
      if(title?.dataset.beat==='victory')return {victory:true}
      if(!actor||!get('.map-foe'))return
      const point=el=>({x:+el.x,y:+el.y})
      const sold=[...document.querySelectorAll('.map-sold')].map(el=>el.dataset)
        .filter(b=>!['rescued','resisted'].includes(b.state))
      const foe=sold.find(b=>b.tellTime)||sold[0]||get('.map-foe')
      const boss=get('.action-boss'),tell=get('.action-tell')
      return {actor:point(actor),target:point(foe),duel:sold.length,slot:foe.id,
        tell:+(sold.length?foe.tellTime:tell?.until)||0,parry:sold.length||tell?.blockable==='true',
        open:+boss?.exposed,phase:+boss?.phase,hp:document.querySelector('.action-vitals span').textContent,
        call:!!get('.action-interact'),ready:!!get('.skill.ready[data-key=R]'),heal:!!get('.skill.ready[data-key=W]'),
        extra:get('.map-foe+.map-foe')&&point(get('.map-foe+.map-foe')),
        beat:title?.dataset.beat,core:document.querySelector('.action-location span').textContent,
        clock:+actor.clock,parries:+actor.parries}
    })
    if(!state||state.victory)break
    const {actor,target,duel,tell,parry,open,phase,call,ready,heal,extra,hp,slot}=state
    const dist=Math.hypot(actor.x-target.x,actor.y-target.y)
    const coords=p=>[640+(p.x-480)*1.04,360+(p.y-473)*1.04]
    const xy=coords(target)
    if(duel&&tell)acted.add(slot)
    if(!duel&&!forms.has(phase)){
      if(!forms.size)since=time()
      forms.add(phase)
      console.log({wall:time(),phase,hp,parries:state.parries,acted:[...acted]})
    }
    if(state.beat&&!story.has(state.beat)){
      story.set(state.beat,state.core)
      await page.waitForTimeout(680)
      await page.screenshot({path:folder+'/reveal-'+state.beat+'.jpg',quality:94})
    }
    if(dist>126)await page.mouse.click(...xy,{button:'right'})
    else await page.mouse.move(...xy)
    if(tell&&tell<=.19){
      await page.keyboard.press(parry?'d':'Space')
      await page.waitForTimeout(168)
    }else if(call)await page.keyboard.press('f')
    else if(duel&&!tell)await page.mouse.click(...xy)
    else if(open>0){
      if(ready)await page.keyboard.press('r')
      else await page.mouse.click(...xy)
    }else if(!duel&&heal&&parseInt(hp)<120)await page.keyboard.press('w')
    else if(extra&&!tell)await page.mouse.click(...coords(extra))
    if(tell>.5){
      const key=duel?'chains':phase+'-'+(parry?'guard':'dodge')
      if(!captures.has(key)){
        captures.add(key)
        await page.screenshot({path:folder+'/'+key+'.jpg',quality:92})
      }
    }
    last=state
    await page.waitForTimeout(55)
  }
  const fallen=page.locator('.judgment-beat[data-beat=victory]')
  await fallen.waitFor({timeout:1600})
  await page.waitForTimeout(680)
  await page.screenshot({path:folder+'/victory.jpg',quality:94})
  assert.deepEqual([...story.keys()],['1','2','3'])
  const remaining=w.core-Math.ceil(w.core/4)
  const levels=[...story.values()].map(label=>Number(label.match(/(\d+)%/)[1]))
  assert.deepEqual(levels,[w.core,remaining,remaining-Math.ceil(remaining/2)])
  console.log('core at reveal',levels)
  await page.locator('.choice-screen').waitFor({timeout:3500})
  const wall=time(),bossSeconds=Number((wall-since).toFixed(1))
  console.log({mask,saleOrder,gear:w.gear,wall,duelSeconds:since,bossSeconds,game:last.clock,hp:last.hp,parries:last.parries})
  assert.deepEqual([...forms],[1,2,3])
  assert.equal(acted.size,saleOrder.length)
  assert.ok(bossSeconds>=45&&bossSeconds<=75)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
