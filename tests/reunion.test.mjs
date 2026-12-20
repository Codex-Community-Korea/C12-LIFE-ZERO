import test from 'node:test'
import assert from 'node:assert/strict'
import { World, jobs, bond, stage, stats } from '../src/engine.ts'
import { SoldCompanion, createConfrontation } from '../src/sold-companion.ts'
import { appearance, appearanceNames } from '../src/dna-appearance.ts'

const boss={x:644,y:545}
function reunion(seed,slot,work){
  const world=new World(seed,true)
  world.start()
  jobs.forEach((job,index)=>world.birth(['루아','아린','노을'][index],job))
  for(let day=1;day<=6;day++){
    world.work(day<=3?work:[])
    world.advance()
    if(day===3){
      world.bargain(slot)
      world.bargain(null)
    }
  }
  world.enterBattle()
  const [actor]=createConfrontation(world,boss)
  assert.equal(actor.being,world.beings[slot])
  return actor
}

function attack(actor){
  const player={x:actor.x+10,y:actor.y,slot:-1}
  let notice
  for(let tick=0;tick<360;tick++){
    const event=actor.tick(1/60,player,boss,1)
    if(event?.kind==='notice')notice=event.text
    if(!actor.tell)continue
    const tell={...actor.tell}
    const label=actor.label
    const hit=actor.tick(tell.time,player,boss,1)
    assert.equal(hit?.kind,'strike')
    assert.equal(hit.tell.damage,tell.damage)
    return {notice,tell,label}
  }
  assert.fail('No attack')
}

test('same sold adult and trust, different shared memories change the actual strike without skipping combat',()=>{
  for(const slot of [0,1,2]){
    const solo=reunion(12,slot,[slot])
    const pair=reunion(12,slot,[slot,(slot+1)%3])
    assert.deepEqual(solo.being.dna,pair.being.dna)
    assert.equal(solo.being.trust,pair.being.trust)
    assert.equal(stage(pair.being),3)
    assert.equal(bond(solo.being),0)
    assert.equal(bond(pair.being),45)
    const alone=attack(solo)
    const together=attack(pair)
    assert.match(together.notice,/함께였잖아/)
    assert.notEqual(alone.notice,together.notice)
    assert.equal(together.tell.time,alone.tell.time)
    assert.ok(together.tell.damage<alone.tell.damage)
    assert.equal(pair.chains,pair.maxChains)
  }
})

test('duel warnings match inherited element, job, strike geometry and trained reach across seeds',()=>{
  const elements=new Set()
  for(let seed=1;seed<=20;seed++)for(const slot of [0,1,2]){
    const adult=reunion(seed,slot,[slot])
    const {element}=appearance(adult.being.dna)
    elements.add(element)
    const {tell,label}=attack(adult)
    const light=attack(reunion(seed,slot,[])).tell
    const ray=tell.shape==='ray'
    const action=[ray?'섬광 찌르기':'회전 베기','별씨 사격',ray?'결정 관통':'결정 파쇄'][slot]
    assert.equal(label,appearanceNames.element[element]+' · '+action)
    assert.equal(tell.name,label)
    assert.equal(tell.range,light.range+9)
    assert.ok(tell.range<=260)
    assert.equal(tell.parryable,true)
  }
  assert.equal(elements.size,6)
})

test('legacy revenge retains its original skill reach, label and strength',()=>{
  const being=reunion(12,1,[1]).being
  const actor=new SoldCompanion(being,1,'revenge',boss)
  const {tell,label}=attack(actor)
  assert.equal(label,'복수')
  assert.equal(tell.name,'묶인 별씨')
  assert.equal(tell.range,240)
  assert.equal(tell.damage,9+Math.floor(stats(being).attack*.71))
})
