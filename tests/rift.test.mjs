import assert from 'node:assert/strict'
import test from 'node:test'
import { World, jobs, bond } from '../src/engine.ts'
import { ActionRun } from '../src/action.ts'
import { echoSite, echoChoice, collectEcho } from '../src/echoes.ts'
import { riftTitle } from '../src/rift.ts'

function create(pair=[0,1]){
  const w=new World(14,true)
  w.start()
  jobs.forEach((job,i)=>w.birth(['루아','아린','노을'][i],job))
  for(let i=1;i<=2;i++){
    w.work(pair)
    w.advance()
  }
  w.discoveries.push(3)
  return w
}
const load=w=>World.restore(JSON.parse(JSON.stringify(w.snapshot())))

test('life rift remembers the volunteer, links the pair once and preserves inherited DNA',()=>{
  for(const slot of [1,2]){
    const w=create([0,slot])
    const hero=w.beings[0],helper=w.beings[slot],before=load(w)
    const r=new ActionRun(w,()=>{})
    const site=echoSite(w)
    assert.equal(site.label,riftTitle)
    r.navigate(site)
    for(let i=0;i<215;i++)r.tick(.02,{x:0,y:0},true)
    assert.equal(r.interactable.label,riftTitle)
    assert.equal(r.roster[slot].behavior,'빛 잇기')
    assert.ok(r.roster[slot].x>site.x+45)
    assert.ok(r.roster[0].x<site.x-45)
    assert.equal(collectEcho(w,hero,0),true)
    assert.equal(collectEcho(w,hero,1),false)
    assert.equal(r.hazard,undefined)
    for(const b of [hero,helper]){
      assert.equal(b.trust,72)
      assert.equal(b.memories.length,3)
      assert.equal(b.memories.at(-1).shared,true)
    }
    assert.equal(bond(hero,slot),45)
    assert.equal(bond(helper,0),45)
    assert.equal(bond(hero,3-slot),0)
    const restored=load(w)
    assert.deepEqual(restored.beings,w.beings)
    assert.deepEqual(restored.dna,before.dna)
    assert.equal(echoSite(restored).available,false)
  }
})

test('leaving is free, extraction depends on temperament and talent, zero core cannot lock the party',()=>{
  for(const slot of [0,1,2]){
    const w=create([]),who=w.beings[slot]
    const before=JSON.stringify(w.snapshot())
    assert.equal(collectEcho(w,who,2),false)
    assert.equal(JSON.stringify(w.snapshot()),before)
    const {funds,core}=w
    assert.equal(collectEcho(w,who,1),true)
    assert.equal(w.funds,funds+8)
    assert.equal(w.core,core-(slot===0?6:4))
    assert.equal(who.trust,slot===0?35:40)
    assert.equal(who.memories.at(-1).event,'talk')
    assert.equal(collectEcho(w,who,1),false)
    assert.equal(w.funds,funds+8)
  }
  const w=create([])
  w.core=0
  assert(echoChoice(w,w.beings[0]).options[1].blocked)
  assert.equal(collectEcho(w,w.beings[0],1),false)
  assert.equal(collectEcho(w,w.beings[0],0),true)
  assert.equal(w.beings[0].trust,48)
  assert.equal(bond(w.beings[0]),15)
})

test('returning alone can close a rift without touching sold records or bypassing the reunion',()=>{
  const w=create()
  w.work([]);w.advance()
  for(let i=0;i<3;i++)w.bargain(i)
  const sold=structuredClone(w.sold)
  assert(w.travel(3))
  const previous=w.resolve
  assert(collectEcho(w,undefined,0))
  assert.equal(w.resolve,previous+8)
  assert.deepEqual(w.sold,sold)
  assert(w.travel(4))
  for(let i=4;i<=6;i++){w.work([]);w.advance()}
  w.enterBattle()
  const run=new ActionRun(w,()=>{})
  assert.equal(run.confronting,true)
  assert.deepEqual(run.soldActors.map(a=>a.being),sold)
})
