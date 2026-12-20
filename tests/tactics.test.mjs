import test from 'node:test'
import assert from 'node:assert/strict'
import { ActionRun } from '../src/action.ts'
import { World, jobs } from '../src/engine.ts'
import { appearance } from '../src/dna-appearance.ts'
import { formationAround, companionInstinct } from '../src/companion.ts'
import { bossPattern } from '../src/boss-patterns.ts'
import { adventureExpeditions, ceiling, floor, span } from '../src/expeditions.ts'

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const neutral={x:0,y:0}
function born(seed){
  const world=new World(seed,true)
  world.start()
  jobs.forEach((job,i)=>world.birth('별'+i,job))
  return world
}

test('formation reserves three distinct walkable spots at walls, corners and rocks',()=>{
  for(const area of adventureExpeditions){
    const rocks=area.rooms[0].rocks
    for(let x=44;x<=span-35;x+=8)for(let y=ceiling+21;y<=floor-21;y+=8){
      const leader={x,y}
      if(rocks.some(s=>distance(leader,s)<s.r+21))continue
      const chosen=[leader]
      for(const p of formationAround(leader,rocks)){
        assert.ok(p.x>=44&&p.x<=span-35&&p.y>=ceiling+21&&p.y<=floor-21)
        assert.ok(rocks.every(s=>distance(p,s)>=s.r+21))
        assert.ok(chosen.every(other=>distance(other,p)>=53))
        chosen.push(p)
      }
      assert.equal(chosen.length,4)
    }
  }
})

test('species traits influence tactics, shared memories unlock a counter mark without modifying DNA',()=>{
  const speciesFound=new Set()
  for(let seed=0;seed<12;seed++){
    const w=born(seed)
    const run=new ActionRun(w,()=>{})
    for(const being of w.party){
      const dna=being.dna
      const {species}=appearance(dna)
      speciesFound.add(species)
      being.trust=68
      const instinct=()=>companionInstinct(being,run.active.being)
      assert.equal(instinct().attuned,false)
      for(const day of [1,2])being.memories.push({event:'work',day,companion:(w.beings.indexOf(being)+1)%3})
      const ai=instinct()
      assert.equal(ai.attuned,true)
      if(species==='dragon')assert.equal(ai.powerBonus,5)
      if(species==='manta'||species==='celestial')assert.ok(ai.reachBonus>0)
      if(species==='fox')assert.ok(ai.scoutRange>350)
      if(species==='spirit')assert.ok(ai.healing)
      if(species==='stag')assert.ok(ai.protective)
      being.memories.push({event:'loss',day:3})
      assert.equal(instinct().attuned,false)
      assert.equal(instinct().scoutRange,0)
      assert.equal(being.dna,dna)
    }
  }
  assert.equal(speciesFound.size,6)
})

test('all three sold combatants take turns telegraphing even after a mid-strike reload',()=>{
  const w=born(12)
  for(let day=1;day<=6;day++){
    w.work(day<=3?[0,1]:[])
    w.advance()
    if(day===3)for(const slot of [0,1,2])w.bargain(slot)
  }
  w.enterBattle()
  let run=new ActionRun(w,()=>{})
  const seen=new Set()
  let restored=false
  for(let frame=0;frame<60*12&&!run.finished;frame++){
    run.tick(1/60,neutral,false)
    const attackers=run.soldActors.filter(s=>s.tell)
    assert.ok(attackers.length<=1)
    if(!attackers.length)continue
    const actor=attackers[0]
    seen.add(actor.slot)
    if(!restored){
      run.checkpoint()
      run=new ActionRun(World.restore(JSON.parse(JSON.stringify(w.snapshot()))),()=>{})
      assert.deepEqual(run.soldActors.find(s=>s.slot===actor.slot).tell,actor.tell)
      restored=true
    }
  }
  assert.equal(seen.size,3)
})

test('boss reprise alternates attack order and trades ring safety for beam width by contract count',()=>{
  const full=bossPattern(2,6,121,0)
  const solo=bossPattern(2,6,121,3)
  assert.equal(full.shape,'ring')
  assert.ok(full.inner>solo.inner)
  assert.ok(bossPattern(2,8,121,0).width>bossPattern(2,8,121,3).width)
  assert.deepEqual(bossPattern(2,18,121,3),solo)
  assert.equal(bossPattern(2,6,121).shape,'circle')
  for(const phase of [1,2,3])for(let beat=0;beat<12;beat++){
    const p=bossPattern(phase,beat,121,3)
    assert.ok(p.opening>=.55&&p.opening<=p.recovery)
    assert.ok(p.windup>=.8)
  }
})
