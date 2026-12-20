// Default production UI only. Fresh browser contexts, no clock manipulation,
// no writes to game state or storage. Derive genetics from the saved seed
// with the shipped World.restore and verify against the visible inspector.
import { chromium, expect } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { World, inspect, bond, stage, stages, stats, personalities } from '../src/engine.ts'
import { appearance } from '../src/dna-appearance.ts'
import { adventureExpeditions } from '../src/expeditions.ts'
import { melody } from '../src/journey.ts'

const url='http://127.0.0.1:'+(Number(process.env.LIFE_ZERO_PORT)||4182)
const out=process.env.DNA_OUT||'test-results/dna-proof'
await mkdir(out,{recursive:true})
await mkdir('test-results/dna-proof',{recursive:true})
const browser=await chromium.launch()
const json=(path,data)=>writeFile(path,JSON.stringify(data,null,2)+'\n')
const click=(page,id)=>page.locator('[data-act="'+id+'"]').click()
const shot=async(page,name,wait=420)=>{
  await page.waitForTimeout(wait)
  await page.screenshot({path:out+'/'+name+'.jpg',quality:93})
}
const snapshot=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('life-zero:first:v1:'+location.search)))
const read=async page=>{
  const w=World.restore(await snapshot(page))
  assert.equal(w.adventure,true)
  return w
}
const digest=async(page,selector)=>{
  const image=await page.locator(selector).evaluate(c=>{
    const rgba=c.getContext('2d').getImageData(0,0,c.width,c.height).data
    if(!rgba.some((v,i)=>i%4===3&&v>80))throw Error('Empty '+c.className)
    return c.toDataURL()
  })
  return createHash('sha256').update(image).digest('hex')
}
const errors=[]
let entry
async function birth(seed,opening=false){
  const page=await browser.newPage({viewport:{width:1600,height:900},reducedMotion:'no-preference'})
  page.setDefaultTimeout(7500)
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto(url+'/'+(seed===undefined?'':'?seed='+seed))
  await page.locator('.origin-logo').waitFor()
  const script=await page.locator('script[type=module][src]').first().getAttribute('src')
  assert.match(script,/assets\/[^/]+\.js$/)
  if(entry)assert.equal(script,entry)
  entry=script
  if(opening)await shot(page,'title',1300)
  await click(page,'start')
  if(opening)await shot(page,'creator',800)
  await click(page,'creator:female')
  await page.locator('.cinema.opening').waitFor()
  if(opening){
    await page.keyboard.press('Enter')
    await shot(page,'opening',1450)
  }
  await page.keyboard.press('Escape')
  for(let i=0;i<3;i++)await click(page,'birth')
  await page.locator('.action-state').waitFor()
  const w=await read(page)
  if(seed!==undefined)assert.equal(w.seed,seed)
  assert.equal(w.beings.length,3)
  return page
}
async function profile(page,slot,photo){
  await page.keyboard.press('Tab')
  await click(page,'gene:'+slot)
  const w=await read(page)
  const b=w.beings[slot], d=b.dna, look=appearance(d), mind=inspect(b)
  await expect(page.locator('#dna-title')).toHaveText(b.name)
  await expect(page.locator('.gene-look')).toHaveAttribute('data-species',look.species)
  await expect(page.locator('.gene-look')).toHaveAttribute('data-element',look.element)
  await expect(page.locator('.gene-stage [aria-current="step"]')).toHaveText(stages[stage(b)])
  await expect(page.locator('.dna-temper')).toContainText(mind.mood)
  await expect(page.locator('.dna-temper')).toContainText(personalities[d.personality])
  const skill=await page.locator('.dna-skill strong').evaluate(el=>
    Array.from(el.childNodes).filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join('').trim())
  assert(skill.length>0)
  for(const [label,value] of [['신뢰',mind.trust],['유대',mind.bond]])
    await expect(page.locator('meter[aria-label="'+label+'"]')).toHaveAttribute('value',String(value))
  const portrait=await digest(page,'.gene-portrait')
  if(photo)await shot(page,photo)
  const id=(await page.locator('.gene-id code').textContent()).trim()
  assert.equal(id,mind.id)
  await page.keyboard.press('Escape')
  return {name:b.name,job:b.job,id,personality:personalities[d.personality],species:look.species,element:look.element,skill,
    dna:d,portrait,stage:stages[stage(b)],trust:b.trust,bond:mind.bond,mood:mind.mood,
    memories:b.memories,links:w.beings.map((_,i)=>bond(b,i)),stats:stats(b)}
}
async function family(page,group){
  const seed=(await read(page)).seed
  const cast=[]
  for(let slot=0;slot<3;slot++)cast.push(await profile(page,slot,group&&group+'-'+slot))
  for(const k of ['species','portrait','personality','id'])assert.equal(new Set(cast.map(b=>b[k])).size,3)
  return {seed,cast}
}
async function persist(page,n,photo){
  const before=await profile(page,0)
  assert.equal(before.stage,stages[n])
  const all=(await read(page)).beings
  await page.reload()
  await click(page,'continue')
  await page.locator('.action-state').waitFor()
  const after=await profile(page,0,photo)
  assert.deepEqual(after,before)
  assert.deepEqual((await read(page)).beings,all)
  console.log(photo||'reload',n,before.id,before.trust,before.bond)
  return {stage:after.stage,trust:after.trust,bond:after.bond,mood:after.mood,
    before:before.portrait,after:after.portrait,allBeingsEqual:true}
}
async function prepare(page,day,paired){
  const w=await read(page)
  assert.equal(w.day,day)
  const room=adventureExpeditions[day-1].rooms[0]
  const order=day===1?[0,1]:day===2?melody(w):[1]
  for(const [step,i] of order.entries()){
    const node=room.nodes[i]
    await page.mouse.click(800+1.3*(node.x-480),450+1.3*(node.y+room.y-473),{button:'right'})
    await expect(page.locator('.action-interact')).toContainText(room.labels[i],{timeout:6800})
    await page.keyboard.press('f')
    await click(page,'reply:'+(day===2&&!paired&&step<2?1:0))
  }
  if(day!==2)await page.keyboard.press('t')
  await page.locator('.firelight').waitFor()
  const chosen=paired?[0,1]:[1,2]
  for(const i of [0,1,2])if(!chosen.includes(i)&&await page.locator('[data-act="pick:'+i+'"].chosen').count())
    await click(page,'pick:'+i)
  for(const i of chosen)if(!await page.locator('[data-act="pick:'+i+'"].chosen').count())await click(page,'pick:'+i)
  await click(page,'work')
  await page.locator('.night-echo').waitFor()
  if(day===3&&paired)await shot(page,'evolution',980)
  await page.keyboard.press('f')
  if(day===3){
    await click(page,'offer:2')
    await click(page,'sell')
    await click(page,'refuse')
  }
  await page.locator('.action-state').waitFor()
}
async function observe(page,name){
  const trace=[]
  for(const t of [.22,.48,.8,1.3,2,2.8,3.5]){
    await page.waitForFunction(t=>+document.querySelector('.action-state').dataset.clock>=t,t)
    const s=await page.evaluate(()=>{
      const player=document.querySelector('.action-state')
      const card=document.querySelector('.actor-card[data-act="switch:0"]')
      const xy=el=>[+el.dataset.x,+el.dataset.y]
      return {time:+player.dataset.clock,creator:xy(player),companion:xy(card),
        action:card.querySelector('small').innerText,
        energy:+document.querySelector('.action-vitals').innerText.match(/궁극기 충전\s*(\d+)/)[1]}
    })
    trace.push(s)
    if(t===.8)await shot(page,name+'-field',0)
    if(t===2)await shot(page,name+'-result',0)
  }
  console.log(name,trace)
  return trace
}
async function route(paired){
  const name=paired?'paired':'alone'
  const page=await birth(14,paired)
  const initial=await family(page)
  const growth=[]
  let day3
  for(let day=1;day<=3;day++){
    if(paired)growth.push(await persist(page,day-1,'growth-'+(day-1)))
    if(day===3)day3=await profile(page,0,paired?undefined:'alone-day3')
    await prepare(page,day,paired)
  }
  const trace=await observe(page,name)
  const result=await profile(page,0,paired?'growth-3':'alone-0')
  await json('test-results/dna-proof/'+name+'.json',await snapshot(page))
  assert.deepEqual(initial.cast[0].dna,result.dna)
  await page.keyboard.press('Tab')
  const detail=page.locator('[data-dna-detail]')
  await detail.click()
  await expect(page.locator('.gene-id code')).toBeVisible()
  await shot(page,name+'-detail',560)
  const frames=[await digest(page,'canvas.helix')]
  await page.waitForTimeout(470)
  frames.push(await digest(page,'canvas.helix'))
  assert.notEqual(...frames)
  await page.keyboard.press('Escape')
  growth.push(await persist(page,paired?3:0))
  await page.close()
  return {initial,day3,day4:result,growth,trace,frames}
}

try {
  const paired=await route(true), alone=await route(false)
  assert.deepEqual(paired.initial,alone.initial)
  assert.equal(new Set(paired.growth.map(x=>x.after)).size,4)
  for(const key of ['memories','mood','trust','bond','stage'])assert.notDeepEqual(paired.day3[key],alone.day3[key])
  for(const key of ['memories','trust','bond','stage'])assert.notDeepEqual(paired.day4[key],alone.day4[key])
  assert(paired.trace.some(f=>f.action.includes('탐색')))
  assert(alone.trace.every(f=>f.action.includes('경계')))
  for(const s of [...paired.trace,...alone.trace])assert.deepEqual(s.creator,paired.trace[0].creator)
  assert(paired.trace.at(-1).energy>alone.trace.at(-1).energy)
  const worlds=[]
  // Fixed sample size. Do not reroll games that share a species or skill.
  for(let i=0;i<4;i++){
    const page=await birth()
    const initial=await family(page,'world-'+(i+1))
    await page.reload()
    await click(page,'continue')
    await page.locator('.action-state').waitFor()
    assert.deepEqual(await family(page),initial)
    worlds.push(initial)
    await page.close()
  }
  assert.equal(new Set(worlds.map(w=>w.seed)).size,worlds.length)
  const people=worlds.flatMap(w=>w.cast)
  const counts=Object.fromEntries(['id','personality','species','element','portrait'].map(k=>[k,new Set(people.map(b=>b[k])).size]))
  counts.traits=new Set(people.map(b=>b.dna.genes.trait)).size
  counts.skills=new Set(people.map(b=>b.skill)).size
  counts.skillsWithElement=new Set(people.map(b=>b.dna.genes.trait+'-'+b.element)).size
  assert.deepEqual(errors,[])
  console.log(worlds.map(w=>w.seed),counts)
  await json(out+'/verification.json',{
    method:'Chromium 1600x900. Default adventure. New Game, real pointer and keyboard input. Untouched localStorage saves read via World.restore. No fixtures. World portraits and growth stages checked against Continue.',
    portrait:'SHA-256 of canvas.toDataURL() string, same Chromium context before and after reload.',
    frames:'Two helix canvas digests ~470 ms apart.',
    entry,chromium:browser.version(),counts,worlds,
    comparison:'Both routes sell slot 2 only. paired trains 0 and 1 and chooses harmonies. alone trains 1 and 2 and gathers Life Energy. Trace begins upon entering day 4 without movement.',
    initial:paired.initial,
    paired:{...paired,initial:undefined},
    alone:{...alone,initial:undefined},
  })
}finally{await browser.close()}
