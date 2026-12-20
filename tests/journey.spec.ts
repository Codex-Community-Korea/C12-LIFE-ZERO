import { test, expect, type Page } from '@playwright/test'
import { World, jobs } from '../src/engine.ts'
import { type Point } from '../src/expeditions.ts'

const click=(p:Page,id:string)=>p.locator(`[data-act="${id}"]`).click()
const key='life-zero:first:v1:?seed=12'
const saleSlots=(mask:number)=>[0,1,2].filter(i=>mask&(1<<i))
const read=(p:Page)=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)!),key)
const coords=(point:Point)=>[640+1.04*(point.x-480),360+1.04*(point.y-473)] as const
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)
const shot=(page:Page,id:string)=>page.screenshot({path:test.info().outputPath(id+'.jpg'),quality:89})
async function playField(page:Page,mask:number){
  await page.goto('/?seed=12')
  await click(page,'start')
  await click(page,'creator:female')
  await page.keyboard.press('Escape')
  for(let i=0;i<3;i++)await click(page,'birth')
  const w=World.restore(await read(page))
  expect(w.core).toBe(82)
  expect(w.story).toBe(true)
  const stage=page.locator('.chapter-shade')
  await expect(stage).toHaveAttribute('data-day','1')
  await expect(stage.locator('.chapter-life')).toHaveCount(3)
  if(!mask)await shot(page,'births')
  await click(page,'chapter:0')
  await expect(page.locator('.map-foe')).toHaveCount(2)
  await expect(page.locator('.action-objective')).toContainText('자동 공격')
  const state=page.locator('.action-state')
  const from=Number(await state.getAttribute('data-x'))
  await page.mouse.click(...coords({x:310,y:530}))
  await expect.poll(async()=>Number(await state.getAttribute('data-x'))).toBeGreaterThan(from+45)
  if(!mask)await shot(page,'tutorial')
  const first=await page.locator('.map-foe').first().evaluate(el=>({x:+el.getAttribute('data-x')!,y:+el.getAttribute('data-y')!-15}))
  await page.mouse.click(...coords(first))
  await expect(page.locator('.action-objective')).toContainText('자동 연격')
  await expect(page.locator('.night-echo')).toBeVisible({timeout:12000})
  await click(page,'advance')
  await expect(stage).toHaveAttribute('data-day','3')
  if(!mask)await shot(page,'merchant')
  await click(page,'chapter:0')
  for(const slot of saleSlots(mask)){
    await click(page,'offer:'+slot)
    await click(page,'sell')
  }
  if(mask!==7)await click(page,'refuse')
  await expect(stage).toHaveAttribute('data-day','4')
  await expect(stage.locator('.chapter-go')).toHaveCount(2)
  const before=await read(page)
  if(!mask||mask===7){
    await shot(page,'memory')
    await page.reload()
    await click(page,'continue')
    await expect(stage).toHaveAttribute('data-day','4')
    expect((await read(page)).beings).toEqual(before.beings)
  }
  await click(page,'chapter:'+mask%2)
  await expect(stage).toHaveAttribute('data-day','5')
  expect((await read(page)).state.journal.length).toBeGreaterThan(before.state.journal.length)
  await click(page,'forge')
  await click(page,'gear:blade')
  await page.keyboard.press('Escape')
  await expect(stage).toHaveAttribute('data-day','5')
  await click(page,'chapter:0')
  await expect(page.locator('.night-echo')).toBeVisible()
  if(!mask)await shot(page,'growth')
  await click(page,'advance')
  await expect(stage).toHaveAttribute('data-day','6')
  await click(page,'chapter:0')
  await expect(page.locator('.eve-screen')).toBeVisible()
  const ready=World.restore(await read(page))
  expect(ready.beings.flatMap((b,i)=>b.sold?[i]:[])).toEqual(saleSlots(mask))
  expect(ready.discoveries).toEqual([1,2,3,4,5,6])
  expect(ready.bonded).toBe(mask===0)
  await click(page,'forge')
  const mail=page.locator('[data-act="gear:mail"]')
  for(let i=0;i<7&&await mail.isEnabled();i++)await mail.click()
  await page.keyboard.press('Escape')
}

async function readCombat(page:Page){
  return page.evaluate(()=>{
    const get=(qs:string)=>document.querySelector<HTMLElement>(qs)?.dataset
    const point=(el:DOMStringMap)=>({x:Number(el.x),y:Number(el.y)})
    const a=get('.action-state')
    if(!a||!get('.map-foe'))return null
    const cast=[...document.querySelectorAll<HTMLElement>('.map-sold')].map(el=>({
      ...point(el.dataset),slot:Number(el.dataset.id),state:el.dataset.state,tell:Number(el.dataset.tellTime),
    }))
    const form=get('.action-boss'),tell=get('.action-tell')
    return {...point(a),time:Number(a.clock),parries:Number(a.parries),cast,
      intro:!!get('.judgment-beat'),dash:!!get('.skill.ready[data-key=W]'),resonate:!!get('.skill.ready[data-key=E]'),open:Number(form?.exposed),form:Number(form?.phase),
      enemy:point(get('.map-foe')!),extra:get('.map-foe+.map-foe'),
      hp:document.querySelector('.action-vitals>div>span')!.textContent,
      canCall:!!get('.action-interact'),basic:!!get('.skill.ready[data-key=Q]'),bossHP:Number(form?.hp),
      tell:tell?{...point(tell),time:Number(tell.until),parry:tell.blockable==='true',inner:Number(tell.inner)}:null}
  })
}

async function manualOpening(page:Page){
  const cards=page.locator('.action-skills .skill')
  expect(await cards.evaluateAll(els=>els.map(el=>el.getAttribute('data-key')))).toEqual(['Q','W','E'])
  const start=await readCombat(page)
  expect(start).not.toBeNull()
  const boss=start!.enemy
  // Aim past the boss. The Creator is still moving and has no locked target
  // at the moment Q is pressed, so an idle swing cannot satisfy this check.
  await page.mouse.click(...coords({x:boss.x+50,y:boss.y+120}))
  await page.mouse.move(...coords(boss))
  for(let i=0;i<35;i++){
    await page.clock.runFor(65)
    const c=await readCombat(page)
    if(!c||distance(c,c.enemy)>183)continue
    expect(c.bossHP).toBe(start!.bossHP)
    await page.keyboard.press('q')
    await page.clock.runFor(138)
    const after=await readCombat(page)
    expect(after!.bossHP).toBeLessThan(c.bossHP)
    await checkCooldown(page,'Q',.35)
    return
  }
  throw Error('Creator never reached manual attack range')
}

async function checkCooldown(page:Page,key:string,total:number){
  const skill=page.locator('.skill[data-key='+key+']')
  const value=Number(await skill.getAttribute('data-cooldown'))
  expect(value).toBeGreaterThan(0)
  expect(value).toBeLessThanOrEqual(total)
  expect(await skill.locator('small').textContent()).toMatch(/\d+(?:\.\d+)?/)
}

async function judgment(page:Page,sold:number){
  const forms=new Set<number>()
  const acted=new Set<number>()
  const checked=new Set<string>()
  let parries=0,elapsed=0,started=0,dodges=0,trace='',lastTarget=-1
  if(!sold)await manualOpening(page)
  for(let frame=0;frame<3350;frame++){
    const c=await readCombat(page)
    if(!c){await page.clock.runFor(180);break}
    elapsed=c.time
    parries=c.parries
    const pending=c.cast.filter(s=>!['rescued','resisted'].includes(s.state!))
    trace=JSON.stringify(c)
    if(pending.length){
      expect(c.form).toBeNaN()
      for(const a of pending)if(a.tell)acted.add(a.slot)
      if(!frame)await shot(page,'sold')
      const foe=pending.find(b=>b.tell>0&&b.tell<.19)??pending[0]
      if(lastTarget!==foe.slot){await page.mouse.click(...coords(foe));lastTarget=foe.slot}
      else if(c.canCall)await page.keyboard.press('f')
      else if(foe.tell>0&&foe.tell<.19){
        await page.mouse.move(...coords(foe))
        await page.keyboard.press('d')
      }
      await page.clock.fastForward(110)
      continue
    }
    if(!started)started=elapsed
    if(!forms.has(c.form)){
      await shot(page,'form'+c.form)
      forms.add(c.form)
    }
    const xy=coords(c.enemy)
    if(lastTarget!==3){await page.mouse.click(...xy);lastTarget=3}
    else await page.mouse.move(...xy)
    const tell=c.tell
    if(tell&&tell.time<.18){
      if(tell.parry)await page.keyboard.press('d')
      else if(!tell.inner||distance(c,tell)>=tell.inner-12){
        await page.keyboard.press('Space')
        dodges++
      }
      await page.clock.fastForward(166)
    }else{
      if(!c.intro&&distance(c,c.enemy)<190&&(!tell||tell.time>.28)){
        if(c.dash)await page.keyboard.press('w')
        else if(c.resonate)await page.keyboard.press('e')
        else if(c.open>0&&c.basic)await page.keyboard.press('q')
      }
      await page.clock.fastForward(tell&&tell.time<.44?85:142)
      if(!sold&&checked.size<2){
        for(const key of ['W','E']){
          if(checked.has(key)||!await page.locator('.skill[data-key='+key+']:not(.ready)').count())continue
          await checkCooldown(page,key,key==='W'?3:5)
          checked.add(key)
        }
      }
    }
  }
  console.log({sold,elapsed,started,parries,dodges,acted:[...acted],forms:[...forms]})
  // This simulation clock excludes hit-stop and victory. Wall time is checked separately.
  expect(elapsed).toBeGreaterThan(20)
  expect(elapsed).toBeLessThanOrEqual(60)
  expect(acted.size,trace).toBe(sold)
  expect([...forms],trace).toEqual([1,2,3])
  expect(parries).toBeGreaterThanOrEqual(4)
  expect(dodges).toBeGreaterThanOrEqual(1)
  if(!sold)expect([...checked].sort()).toEqual(['E','W'])
  await expect(page.locator('.choice-screen'),trace).toBeVisible()
  await page.clock.resume()
}

for(const mask of [0,1,2,3,4,5,6,7])test('New Game to final choice · sale mask '+mask,async({page})=>{
  test.setTimeout(360000)
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.clock.install()
  await playField(page,mask)
  await page.clock.pauseAt(new Date(Date.now()+250))
  await page.keyboard.press('f')
  await page.clock.runFor(100)
  await judgment(page,saleSlots(mask).length)
  await click(page,mask===1?'control':'free')
  await expect(page.locator('.cinema')).toHaveAttribute('data-ending',mask===0?'rescue':mask===1?'control':'freedom')
  expect((await read(page)).state.core).toBe(0)
  await page.keyboard.press('Escape')
  await click(page,'signal')
  await page.locator('[data-movie-skip]').click()
  await click(page,'restart')
  await expect(page.locator('.origin-logo')).toBeVisible()
  expect(errors).toEqual([])
})

test('All eight merchant portfolios physically appear, restore and cannot bypass their duel',async({page})=>{
  test.setTimeout(110000)
  await page.goto('/?seed=12')
  for(let mask=0;mask<8;mask++){
    const w=new World(12,true)
    w.start()
    jobs.forEach((job,i)=>w.birth('별'+i,job))
    for(let day=1;day<=6;day++){
      w.work(w.party.slice(0,2).map(b=>w.beings.indexOf(b)))
      w.advance()
      if(day===3){
        for(let i=0;i<3;i++)if(mask&(1<<i))w.bargain(i)
        w.bargain(null)
      }
    }
    w.enterBattle()
    // Leave the previous fight before seeding the next save. Reload the title
    // after writing, so Continue reads the fixture even if Phaser booted early.
    if(mask!==0)await page.reload()
    await expect(page.locator('.origin-logo')).toBeVisible()
    await page.evaluate(({k,v})=>localStorage.setItem(k,v),{k:key,v:JSON.stringify(w.snapshot())})
    await page.reload()
    await click(page,'continue')
    await expect(page.locator('.map-sold')).toHaveCount(w.sold.length)
    await expect(page.locator('.actor-card')).toHaveCount(w.party.length)
    await expect(page.locator('.action-boss')).toHaveCount(mask?0:1)
    for(const b of w.sold)await expect(page.locator('.map-sold[title="'+b.name+'"]')).toHaveCount(1)
    if(mask)await expect(page.locator('.map-sold:not([data-tell-time=""])').first()).toBeAttached({timeout:8500})
    await page.keyboard.press('Escape')
    const save=World.restore(await read(page))
    expect(save.beings).toEqual(w.beings)
    expect(save.actionSoldGroup?.length).toBe(w.sold.length)
    expect(save.enemy).toBe(w.enemy)
    if(mask===7){
      await page.reload()
      await click(page,'continue')
      await expect(page.locator('.map-sold')).toHaveCount(3)
      await expect(page.locator('[data-act=retry]')).toBeVisible({timeout:42000})
      await click(page,'retry')
      await expect(page.locator('.map-sold')).toHaveCount(3)
      expect((await readCombat(page))?.cast.every(s=>!['rescued','resisted'].includes(s.state!))).toBeTruthy()
    }
  }
})
