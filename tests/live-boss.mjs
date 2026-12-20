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
w.story=true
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
  let since=0,last,locked,clicks=0,armorDamage=0,parryAt=-1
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
        call:!!get('.action-interact'),ready:!!get('.skill.ready[data-key=R]'),
        dash:!!get('.skill.ready[data-key=W]'),resonate:!!get('.skill.ready[data-key=E]'),
        health:Number(document.querySelector('.action-boss span')?.textContent.match(/(\d+) \//)?.[1]),
        beat:title?.dataset.beat,core:document.querySelector('.action-location span').textContent,
        clock:+actor.clock,parries:+actor.parries}
    })
    if(!state||state.victory)break
    const {actor,target,duel,tell,parry,open,phase,call,ready,hp,slot}=state
    const dist=Math.hypot(actor.x-target.x,actor.y-target.y)
    const coords=p=>[640+(p.x-480)*1.04,360+(p.y-473)*1.04]
    const xy=coords({...target,y:target.y-15})
    const id=(duel?'duel:':'boss:')+slot
    if(locked!==id){
      await page.mouse.click(...xy)
      locked=id
      clicks++
    }else await page.mouse.move(...xy)
    // A damage tick during the same closed wind-up cannot be a riposte.
    if(!duel&&last?.phase===phase&&last.tell>tell&&tell>0&&last.open===0&&open===0){
      const chip=last.health-state.health
      if(chip>0&&chip<12)armorDamage+=chip
    }
    if(duel&&tell)acted.add(slot)
    if(!duel&&!forms.has(phase)){
      if(!forms.size&&saleOrder.length)since=time()
      forms.add(phase)
      console.log({wall:time(),phase,hp,parries:state.parries,acted:[...acted]})
    }
    if(state.beat&&!story.has(state.beat)){
      story.set(state.beat,state.core)
      await page.waitForTimeout(340)
      await page.screenshot({path:folder+'/reveal-'+state.beat+'.jpg',quality:94})
    }
    if(tell&&tell<=.18&&time()-parryAt>.54){
      await page.keyboard.press(parry?'d':'Space')
      parryAt=time()
    }else if(call&&duel)await page.keyboard.press('f')
    else if(!duel&&!state.beat&&dist<190&&(!tell||tell>.26)){
      if(ready)await page.keyboard.press('r')
      else if(state.dash)await page.keyboard.press('w')
      else if(state.resonate)await page.keyboard.press('e')
    }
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
  const wall=time(),bossSeconds=Number((wall-since).toFixed(1))
  const fallen=page.locator('.judgment-beat[data-beat=victory]')
  await fallen.waitFor({timeout:1600})
  await page.waitForTimeout(340)
  await page.screenshot({path:folder+'/victory.jpg',quality:94})
  assert.deepEqual([...story.keys()],['1','2','3'])
  const remaining=w.core-Math.ceil(w.core/4)
  const levels=[...story.values()].map(label=>Number(label.match(/(\d+)%/)[1]))
  assert.deepEqual(levels,[w.core,remaining,remaining-Math.ceil(remaining/2)])
  console.log('core at reveal',levels)
  await page.locator('.choice-screen').waitFor({timeout:3500})
  console.log({mask,saleOrder,gear:w.gear,clicks,armorDamage,wall,duelSeconds:since,bossSeconds,game:last.clock,hp:last.hp,parries:last.parries})
  assert.deepEqual([...forms],[1,2,3])
  assert.deepEqual(acted,new Set(saleOrder.map(String)))
  assert.ok(armorDamage>0)
  assert.ok(wall>=30&&wall<=60)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
