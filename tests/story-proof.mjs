// Run with the production preview already listening. All images are untouched
// Chromium frames. This is a checkpoint audit, not a continuous browser run.
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { World, bond, stage, stats, terms } from '../src/engine.ts'
import { ActionRun } from '../src/action.ts'
import { appearance } from '../src/dna-appearance.ts'

const seed = 58
const url = 'http://127.0.0.1:' + Number(process.env.LIFE_ZERO_PORT || 4173) + '/?seed=' + seed
const key = 'life-zero:first:v1:?seed=' + seed
const folder = 'docs/proof/story'
const viewport = {width:1600, height:900}
await mkdir(folder, {recursive:true})
const browser = await chromium.launch()
const errors = []
const report = {
  seed, viewport, mode:'default', chromium:browser.version(),
  method:[
    '새 게임과 탄생, 상인의 거래, 결전 입장 및 복원, 최종 선택과 시네마틱은 Chromium의 게임 화면에서 조작했다.',
    '세 동료 탄생 직후 저장본에서 World.work 및 advance로 야영을 진행해 3일차 상인과 6일차 결전 준비 저장본을 만들었다. 필드 탐험은 생략했다.',
    '각 경로의 결전 시작 저장본을 복제해 Node에서 ActionRun에 60 Hz로 이동·공격·패리·회피를 입력했다. 보스 생명력을 변경하거나 승리 처리를 호출하지 않았다.',
    '보스와 엔딩 캡처는 이 전투의 중간 저장본과 승리로 도달한 선택 저장본을 Chromium에서 이어하기로 열었다. 별도의 전체 여정 검사는 tests/journey.spec.ts를 참조한다.',
    '판매 직전과 직후에는 원래 기억을 보존하면서 배신을 기록하고 신뢰를 차감한다. 직후와 결전 사이에는 판매한 동료의 전체 기록을 비교한다. 슬롯은 0부터 센다.'
  ],
  captures:[], routes:[]
}
let page, initialPortrait
async function open(save){
  if(page)await page.close()
  page = await browser.newPage({viewport})
  page.on('pageerror',e=>errors.push(e.message))
  if(save)await page.addInitScript(([k,s])=>{
    if(localStorage.getItem(k)===null)localStorage.setItem(k,JSON.stringify(s))
  },[key,save])
  await page.goto(url)
  await page.locator('.origin-logo').waitFor()
  const entry=await page.locator('script[type=module][src]').first().getAttribute('src')
  assert.match(entry,/assets\/[^/]+\.js$/,'Run npm run build and use the production preview')
  if(report.entry)assert.equal(entry,report.entry,'The build changed during capture')
  report.entry=entry
  if(save)await click('continue')
}
const click = action=>page.locator('[data-act="'+action+'"]').click()
const read = async()=> World.restore(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key))
async function resume(){
  await page.reload()
  await click('continue')
}
async function capture(name,ms=900){
  await page.mouse.move(4,4)
  await page.evaluate(()=>document.fonts.ready)
  await page.waitForTimeout(ms)
  await page.screenshot({path:folder+'/'+name+'.jpg',quality:93})
  report.captures.push(name+'.jpg')
}
function camp(w){
  w.work([[0,1],[1,2],[2,0]][(w.day-1)%3].filter(i=>!w.beings[i].sold))
  assert.equal(w.phase,'dusk')
  w.advance()
}
function identity(b){
  return {name:b.name,dna:b.dna,appearance:appearance(b.dna),job:b.job,xp:b.xp,stage:stage(b),stats:stats(b)}
}
function experience(b){
  return {trust:b.trust,bond:bond(b),sold:b.sold,memories:b.memories}
}
async function portrait(member,file){
  await page.locator('.action-state').waitFor()
  await page.keyboard.press('Tab')
  await click('gene:1')
  assert.equal(await page.locator('#dna-title').innerText(),member.name)
  assert.equal(await page.locator('.gene-look').getAttribute('data-species'),appearance(member.dna).species)
  const portrait=await page.locator('.gene-portrait').evaluate(canvas=>{
    const {width,height}=canvas
    const data=canvas.getContext('2d').getImageData(0,0,width,height).data
    let pixels=0
    for(let i=3;i<data.length;i+=4)if(data[i])pixels++
    return {width,height,pixels,url:canvas.toDataURL()}
  })
  assert.ok(portrait.pixels>1000)
  await capture(file)
  await page.keyboard.press('Escape')
  return portrait
}
function simulate(start,slots){
  const world=World.restore(structuredClone(start))
  const run=new ActionRun(world,()=>{})
  const dist=p=>Math.hypot(p.x-run.active.x,p.y-run.active.y)
  const steer=(p,range)=>dist(p)>range?run.navigate(p):run.stop()
  const forms=new Set(), skills=new Map(), shots=new Map()
  for(let frame=0;frame<60*400&&!run.finished;frame++){
    let target=run.boss
    if(run.confronting){
      assert.equal(target.hp,terms.bossHp)
      assert.equal(target.pattern,0)
      target=run.soldActors.find(a=>!a.resolved)
      for(const actor of run.soldActors){
        assert.equal(actor.being,world.beings[actor.slot])
        if(actor.tell)skills.set(actor.slot,actor.tell.name)
      }
      if(frame%6===0){
        steer(target,106)
        run.command('attack',target)
      }
    }else{
      forms.add(run.bossPhase)
      const tell=target.tell
      if(tell&&tell.time>.7&&!shots.has(run.bossPhase)){
        run.checkpoint()
        shots.set(run.bossPhase,structuredClone(world.snapshot()))
      }
      if(frame%6===0){
        steer(target,128)
        if(tell&&tell.time<.17){
          const direction={x:target.x-run.active.x,y:target.y-run.active.y}
          if(tell.parryable)run.parry(direction)
          else if(tell.shape!=='ring'||dist(tell)>tell.inner-10)run.command('dodge',target,direction)
        }else if(target.exposed>0){
          if(run.charge>=100)run.command('r',target)
          run.command('attack',target)
        }else if(run.hp<run.maxLife*.7)run.command('dna',target)
        const mob=run.enemies.find(e=>e.hp>0&&e!==target&&dist(e)<173)
        if(mob&&!tell)run.command('attack',mob)
      }
    }
    run.tick(1/60,{x:0,y:0},false,target)
  }
  assert.deepEqual([...forms],[1,2,3])
  assert.deepEqual([...skills.keys()].sort(),slots)
  assert.equal(world.phase,'choice')
  return {choice:world.snapshot(),shots,forms:[...forms],skills:Object.fromEntries(skills)}
}
async function opening(){
  await open()
  await capture('title',1500)
  await click('start')
  await page.waitForFunction(()=>[...document.querySelectorAll('.origin-choice img')].filter(i=>i.naturalWidth).length===2)
  await capture('creator')
  await click('creator:female')
  await page.locator('.opening').waitFor()
  await page.keyboard.press('Enter')
  await capture('opening',1450)
  await page.keyboard.press('Escape')
  for(let i=0;i<3;i++)await click('birth')
  const w=await read()
  assert.equal(w.seed,seed)
  assert.equal(w.adventure,true)
  assert.equal(w.phase,'field')
  assert.equal(w.beings.length,3)
  for(let day=1;day<=2;day++)camp(w)
  // The second companion rests on day three, keeping the same visible stage.
  await open(w.snapshot())
  initialPortrait=await portrait(w.beings[1],'arin-day3')
  camp(w)
  assert.equal(w.phase,'merchant')
  report.beforeMerchant=w.beings.map(b=>({...identity(b),...experience(b)}))
  return w.snapshot()
}
async function sale(merchant,mask,slots){
  await open(merchant)
  if(mask===7)await capture('merchant-before',1450)
  const sales=[]
  for(const slot of slots){
    const before=(await read()).beings[slot]
    await click('offer:'+slot)
    await click('sell')
    const after=(await read()).beings[slot]
    assert.deepEqual(identity(before),identity(after))
    assert.deepEqual(after.memories.slice(0,-1),before.memories)
    assert.equal(after.memories.at(-1).event,'sold')
    assert.equal(after.trust,Math.max(0,before.trust-20))
    assert.equal(after.sold,true)
    sales.push({slot,genome:before.dna.genes.id,before:experience(before),after:experience(after)})
    if(mask===7&&slot===0)await capture('merchant-after',1450)
  }
  if(slots.length!==3)await click('refuse')
  const w=await read()
  assert.equal(w.day,4)
  for(let day=4;day<=6;day++)camp(w)
  w.forge('blade')
  while(w.canForge('mail'))w.forge('mail')
  assert.equal(w.phase,'eve')
  await open(w.snapshot())
  await click('battle')
  await page.locator('.action-state').waitFor()
  const start=await read()
  assert.equal(start.phase,'battle')
  if(mask===7)await capture('reunion',1500)
  if(slots.length)await page.locator('.map-sold:not([data-tell-time=""])').first().waitFor({state:'attached',timeout:10000})
  await page.keyboard.press('Escape')
  const paused=await read()
  assert.equal(paused.actionSoldGroup.length,slots.length)
  await resume()
  await page.locator('.action-state').waitFor()
  const actors=await page.locator('.map-sold').evaluateAll(marks=>marks.map(m=>({
    slot:Number(m.dataset.id),name:m.title,state:m.dataset.state
  })))
  assert.deepEqual(actors.map(a=>a.slot),slots)
  assert.equal(await page.locator('.actor-card').count(),3-slots.length)
  assert.equal(await page.locator('.action-boss').count(),slots.length?0:1)
  const restored=await read()
  assert.deepEqual(restored.beings,paused.beings)
  if(mask===7){
    const b=restored.beings[1]
    const result=await portrait(b,'arin-day7')
    assert.deepEqual(result,initialPortrait)
    report.portraitComparison={slot:1,name:b.name,genome:b.dna.genes.id,files:['arin-day3.jpg','arin-day7.jpg'],
      width:result.width,height:result.height,nonTransparentPixels:result.pixels,identicalPNG:result.url===initialPortrait.url}
  }
  for(const {slot,name} of actors){
    const original=World.restore(merchant).beings[slot]
    assert.equal(name,original.name)
    assert.deepEqual(identity(restored.beings[slot]),identity(original))
    assert.deepEqual(experience(restored.beings[slot]),sales.find(s=>s.slot===slot).after)
    assert.deepEqual(restored.beings[slot],start.beings[slot])
  }
  const {choice,shots,forms,skills}=simulate(start.snapshot(),slots)
  const record={mask,slots,sales,restoredActors:actors,simulationSkills:skills,forms}
  if(mask===0){
    for(const phase of [1,2,3]){
      assert.ok(shots.has(phase))
      await open(shots.get(phase))
      await page.locator('.action-boss[data-phase="'+phase+'"]').waitFor()
      await capture('boss-'+phase,340)
    }
  }
  if([0,1,7].includes(mask)){
    const route=mask===0?'rescue':mask===1?'control':'freedom'
    await open(choice)
    await click(mask===1?'control':'free')
    const film=page.locator('.first-life-film[data-ending="'+route+'"]')
    await film.waitFor()
    for(let beat=1;beat<=7;beat++){
      await page.locator('.first-life-film[data-beat="'+beat+'"]').waitFor()
      if(beat===6&&route==='rescue')await capture('family-reunion',1500)
      if(beat===7)break
      await page.keyboard.press('Enter')
    }
    await capture('ending-'+route,1550)
    record.ending={route,title:await film.locator('h2').innerText(),message:await film.locator('.cinema-words p').innerText()}
    assert.equal((await read()).core,0)
  }
  report.routes.push(record)
  console.log({mask,actors,skills,forms,ending:record.ending?.title})
}
try{
  const merchant=await opening()
  for(let mask=0;mask<8;mask++){
    const slots=[0,1,2].filter(i=>mask&(1<<i))
    await sale(merchant,mask,slots)
  }
  assert.deepEqual(errors,[])
  await writeFile(folder+'/story.json',JSON.stringify(report,null,2)+'\n')
  console.log(report.captures)
}finally{
  await browser.close()
}
