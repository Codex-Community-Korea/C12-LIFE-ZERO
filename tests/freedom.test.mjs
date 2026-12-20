import assert from 'node:assert/strict'
import test from 'node:test'
import {World,jobs} from '../src/engine.ts'
import {ActionRun} from '../src/action.ts'
import {appearance} from '../src/dna-appearance.ts'
import {canCamp,growthParty,resolveChoice} from '../src/journey.ts'
import {collectEcho,echoSite} from '../src/echoes.ts'
import {findRoute,clearLine} from '../src/navigation.ts'
import {adventureExpeditions} from '../src/expeditions.ts'

function create(day=1,solo=false){
  const w=new World(12,true)
  w.start()
  jobs.forEach((job,i)=>w.birth('별'+i,job))
  while(w.day<day){
    w.discoveries.push(w.day)
    w.work([]);w.advance()
    if(w.phase==='merchant'){
      if(solo)for(let i=0;i<3;i++)w.bargain(i)
      else w.bargain(null)
    }
  }
  return w
}
const field=w=>new ActionRun(w,()=>{})
const tick=(r,n,guard=false)=>{for(let i=0;i<n;i++)r.tick(.02,{x:0,y:0},guard)}
const reload=w=>World.restore(JSON.parse(JSON.stringify(w.snapshot())))

test('each field routes around rocks, handles centre clicks, and reaches every unobstructed grid point',()=>{
  for(const chapter of adventureExpeditions){
    const rocks=chapter.rooms[0].rocks
    let at={x:112,y:518}
    for(const dest of [...rocks,...Array.from({length:180},(_,i)=>({x:44+(i*137)%881,y:281+(i*43)%452}))]){
      const path=findRoute(at,dest,rocks,21,0,960)
      for(const next of path){
        assert.ok(clearLine(at,next,rocks,21))
        assert.ok(next.x>=44&&next.x<=925&&next.y>=281&&next.y<=733)
        at=next
      }
      if(clearLine(dest,dest,rocks,21))assert.deepEqual(at,dest)
    }
  }
})

test('two stars · companion shortcut and independent projection both work at zero core',()=>{
  for(const solo of [false,true]){
    const w=create(4,solo)
    w.core=0
    const r=field(w)
    const scout=r.roster.find(b=>[2,3].includes(b.being.dna.personality))
    if(scout)r.select(scout.slot)
    r.navigate(echoSite(w));tick(r,135)
    assert.equal(r.anchor(),true)
    tick(r,130)
    assert.equal(r.seal.ready,true)
    assert.equal(r.seal.x,scout?344:812)
    r.checkpoint()
    const resumed=field(reload(w))
    assert.deepEqual(resumed.seal.ready,true)
    resumed.navigate(resumed.seal);tick(resumed,220)
    assert.equal(resumed.interactable.label,'두 별 잇기')
    assert.equal(collectEcho(resumed.world,resumed.witness?.being,0),true)
    assert.equal(collectEcho(resumed.world,resumed.witness?.being,0),false)
    assert.equal(resumed.world.core,0)
    assert.equal(resumed.nodes.size,0)
  }
})

test('a guarded pulse grants charge once, unguarded one hurts once, collected stones become safe',()=>{
  const w=create(6,true),r=field(w)
  r.navigate(r.optionalSite);tick(r,160)
  assert.equal(r.hazard.warning,true)
  const hp=r.hp,charge=r.charge
  tick(r,65,true)
  assert.equal(r.hp,hp)
  assert.equal(r.charge,charge+8)
  tick(r,225)
  assert.equal(r.hp,hp-9)
  collectEcho(w,undefined,0)
  assert.equal(r.hazard,undefined)
  tick(r,225)
  assert.equal(r.hp,hp-9)
})

test('travel freezes current encounter, blocks re-farming and returns without skipping objectives',()=>{
  const w=create(5,true),r=field(w)
  r.enemies[0].hp=7
  r.checkpoint()
  assert.equal(w.travel(6),false)
  assert.equal(w.travel(2),true)
  const back=field(w)
  assert.equal(back.enemiesLeft,0)
  assert.equal(canCamp(w,back.nodes),false)
  assert.equal(resolveChoice(w,back.nodes,1,undefined,0),false)
  w.work([]);assert.equal(w.phase,'field')
  back.checkpoint()
  const loaded=reload(w)
  assert.equal(loaded.travel(5),true)
  const next=field(loaded)
  assert.equal(next.enemies[0].hp,7)
  assert.equal(next.nodes.size,0)
  assert.equal(next.region,5)
})

test('all 16 ordered sale paths preserve each contracted life through the final checkpoint',()=>{
  function orders(slots){
    return [[],...slots.flatMap(x=>orders(slots.filter(v=>v!==x)).map(others=>[x,...others]))]
  }
  let returned=0
  const paths=orders([0,1,2])
  assert.equal(paths.length,16)
  for(let seed=0;seed<40;seed++)for(const order of paths){
    const w=new World(seed,true)
    w.start()
    jobs.forEach((job,i)=>w.birth('빛'+i,job))
    const contracts=[]
    for(let day=1;day<=6;day++){
      w.work(growthParty(w))
      w.advance()
      if(day!==3)continue
      for(const id of order){
        w.bargain(id)
        assert.equal(w.beings[id].sold,true)
        contracts.push({id,being:structuredClone(w.beings[id]),look:appearance(w.beings[id].dna)})
      }
      if(w.phase==='merchant')w.bargain(null)
    }
    w.enterBattle()
    const run=field(reload(w))
    assert.equal(run.soldActors.length,order.length)
    for(const {id,being,look} of contracts){
      const actor=run.soldActors.find(s=>s.slot===id)
      assert.deepEqual(actor.being,being)
      assert.deepEqual(appearance(actor.being.dna),look)
      returned++
    }
  }
  assert.equal(returned,1320)
})
