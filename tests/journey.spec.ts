import { test, expect, type Page } from '@playwright/test'
import { World, jobs } from '../src/engine.ts'
import { adventureExpeditions, type Point } from '../src/expeditions.ts'
import { melody } from '../src/journey.ts'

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
  const order=melody(w)
  for(let day=1;day<=6;day++){
    const chapter=adventureExpeditions[day-1]
    await expect(page.locator('.action-location h2')).toHaveText(chapter.name)
    const room=chapter.rooms[0]
    const nodes=day===2?order:room.nodes.map((_,i)=>i)
    const state=page.locator('.action-state')
    if(day===5){
      const foe=page.locator('.map-foe').first()
      for(let i=0;i<150&&await foe.count();i++){
        const cur=await page.evaluate(()=>{
          const extract=(q:string)=>{
            const el=document.querySelector<HTMLElement>(q)
            if(el)return {x:Number(el.dataset.x),y:Number(el.dataset.y)}
          }
          return {me:extract('.action-state')!,foe:extract('.map-foe')}
        })
        if(!cur.foe)break
        const xy=coords(cur.foe)
        if(distance(cur.me,cur.foe)>120)await page.mouse.click(...xy,{button:'right'})
        else {
          await page.mouse.click(...xy)
          if(i%5===0)await page.keyboard.press('q')
          if(i%7===0)await page.keyboard.press('w')
        }
        await page.waitForTimeout(145)
      }
      await expect(foe).toHaveCount(0)
    }
    for(let step=0;step<nodes.length;step++){
      if(day===4&&step===1&&await page.locator('.action-objective').innerText().then(t=>t.includes('빛이 먼저')))nodes.splice(0,3,0,2,1)
      const index=nodes[step]
      const node=room.nodes[index]
      const target={x:node.x,y:node.y+room.y}
      await page.mouse.click(...coords(target),{button:'right'})
      await expect(page.locator('.action-interact')).toContainText(room.labels![index],{timeout:5500})
      await page.keyboard.press('f')
      await expect(page.locator('.encounter-dialog')).toBeVisible()
      if(day===1&&step===0)await shot(page,'spring')
      await click(page,'reply:0')
      if(day===1&&step===1){
        const at=await state.getAttribute('data-x')
        await page.reload()
        await click(page,'continue')
        await expect(state).toHaveAttribute('data-x',at!)
        await expect(page.locator('.map-node')).toHaveCount(1)
      }
    }
    await expect(page.locator('.firelight')).toBeVisible()
    if(day===1||day===4){
      await click(page,'listen')
      await expect(page.locator('.encounter-dialog')).toBeVisible()
      await click(page,day===1?'reply:0':'reply:1')
      await expect(page.locator('[data-act=listen]')).toHaveCount(0)
      expect((await read(page)).state.fireDay).toBe(day)
    }
    if(day===2||day===6)await shot(page,'camp'+day)
    await click(page,'work')
    await expect(page.locator('.night-echo')).toBeVisible()
    if(day===2){await page.waitForTimeout(280);await shot(page,'growth')}
    await page.keyboard.press('f')
    if(day===3){
      await expect(page.locator('[data-act="offer:0"]')).toBeEnabled()
      for(let i=0;i<3;i++)if(mask&(1<<i)){
        await click(page,'offer:'+i)
        await click(page,'sell')
      }
      if(mask!==7)await click(page,'refuse')
    }
  }
  await expect(page.locator('.eve-screen')).toBeVisible()
  const ready=World.restore(await read(page))
  expect(ready.beings.flatMap((b,i)=>b.sold?[i]:[])).toEqual(saleSlots(mask))
  expect(ready.discoveries).toEqual([1,2,3,4,5,6])
  expect(ready.bonded).toBe(mask===0)
  await click(page,'forge')
  await click(page,'gear:blade')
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
      open:Number(form?.exposed),form:Number(form?.phase),
      enemy:point(get('.map-foe')!),extra:get('.map-foe+.map-foe'),
      hp:document.querySelector('.action-vitals>div>span')!.textContent,
      canCall:!!get('.action-interact'),ready:!!get('.skill.ready[data-key=R]'),
      tell:tell?{...point(tell),time:Number(tell.until),parry:tell.blockable==='true',inner:Number(tell.inner)}:null}
  })
}

async function judgment(page:Page,sold:number){
  const forms=new Set<number>()
  const acted=new Set<number>()
  let parries=0,elapsed=0,started=0,dodges=0,trace=''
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
      if(distance(c,foe)>109)await page.mouse.click(...coords(foe),{button:'right'})
      else if(c.canCall)await page.keyboard.press('f')
      else if(foe.tell>0&&foe.tell<.19){
        await page.mouse.move(...coords(foe))
        await page.keyboard.press('d')
      }else await page.mouse.click(...coords(foe))
      await page.clock.fastForward(110)
      continue
    }
    if(!started)started=elapsed
    if(!forms.has(c.form)){
      await shot(page,'form'+c.form)
      forms.add(c.form)
    }
    const xy=coords(c.enemy)
    if(distance(c,c.enemy)>132)await page.mouse.click(...xy,{button:'right'})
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
      if(c.open>.05){
        if(c.ready)await page.keyboard.press('r')
        else await page.mouse.click(...xy)
      }else if(c.extra&&!tell)await page.mouse.click(...coords({x:+c.extra.x!,y:+c.extra.y!}))
      await page.clock.fastForward(tell&&tell.time<.44?85:142)
    }
  }
  console.log({sold,elapsed,started,parries,dodges,acted:[...acted],forms:[...forms]})
  // The optional reunion duel has its own clock. Measure the three
  // successive forms from the first unlocked frame of the Merchant.
  expect(elapsed-started).toBeGreaterThanOrEqual(45)
  expect(elapsed-started).toBeLessThanOrEqual(75)
  expect(acted.size,trace).toBe(sold)
  expect([...forms],trace).toEqual([1,2,3])
  expect(parries).toBeGreaterThanOrEqual(8)
  expect(dodges).toBeGreaterThanOrEqual(3)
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
