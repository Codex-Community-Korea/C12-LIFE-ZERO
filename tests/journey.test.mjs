import assert from 'node:assert/strict'
import test from 'node:test'
import {World, jobs, stage} from '../src/engine.ts'
import {conversation, fireside, growthParty, melody, resolveChoice, shareFire} from '../src/journey.ts'
import {appearance} from '../src/dna-appearance.ts'

function create(seed=88){
  const w=new World(seed,true)
  w.start()
  jobs.forEach((job,i)=>w.birth('생명'+i,job))
  return w
}
test('melodies use the world genome, invalid notes and replays cannot collect rewards',()=>{
  const variations=new Set()
  for(let seed=0;seed<64;seed++){
    const w=create(seed)
    w.day=2
    const order=melody(w),nodes=new Set()
    variations.add(order.join())
    const before=w.snapshot()
    assert.equal(resolveChoice(w,nodes,order[1],w.beings[0],0),false)
    assert.deepEqual(w.snapshot(),before)
    assert.equal(resolveChoice(w,nodes,order[0],w.beings[0],1),true)
    assert.equal(resolveChoice(w,nodes,order[0],w.beings[0],1),false)
    assert.equal(w.ore,3)
    assert.equal(w.beings[0].trust,36)
    assert.equal(w.beings[0].memories[0].event,'talk')
    assert.equal(new Set(w.beings.map(b=>appearance(b.dna).species)).size,3)
  }
  assert.equal(variations.size,6)
})

test('growth and forging draw from the same finite planet, meals and vows preserve the genome',()=>{
  const w=create()
  const before=w.dna.map(appearance)
  assert.equal(w.core,82)
  const visitor=fireside(w).who
  shareFire(w,0)
  shareFire(w,0)
  assert.equal(w.food,2)
  assert.equal(visitor.trust,52)
  w.ore=4
  w.forge('blade')
  assert.equal(w.core,79)
  w.work(growthParty(w))
  assert.equal(w.core,71)
  w.advance()
  shareFire(w,2)
  const copy=World.restore(JSON.parse(JSON.stringify(w.snapshot())))
  assert.deepEqual(copy.dna.map(appearance),before)
  assert.equal(copy.resolve,10)
  assert.equal(copy.fireDay,2)
  assert.deepEqual(copy.beings,w.beings)
})

test('every sale subset completes every field choice at zero core without creating energy',()=>{
  for(let mask=0;mask<8;mask++){
    const w=create()
    w.core=0
    w.gold=10
    for(let day=1;day<=6;day++){
      const nodes=new Set()
      const who=w.party[0]
      const count=[3,3,2,3,2,2][day-1]
      while(nodes.size<count){
        const ok=Array.from({length:count},(_,i)=>i).some(i=>{
          if(nodes.has(i))return false
          const choice=conversation(w,nodes,i,who)
          return choice.options.some((_,j)=>resolveChoice(w,nodes,i,who,j))
        })
        assert.ok(ok,'no free solution on day '+day)
      }
      assert.equal(w.canForge('mail'),false)
      if(who)w.work([w.beings.indexOf(who)])
      assert.equal(w.phase,'field')
      w.work([])
      w.advance()
      if(day===3){
        for(let i=0;i<3;i++)if(mask&(1<<i))w.bargain(i)
        w.bargain(null)
      }
      assert.equal(w.core,0)
    }
    w.enterBattle()
    assert.equal(w.phase,'battle')
    assert.ok(w.hp>0)
    assert.ok(w.beings.every(b=>stage(b)===0))
  }
})
test('freedom only needs three unsold adults after victory, even at low trust',()=>{
  const w=create()
  for(let i=0;i<6;i++){
    w.work(growthParty(w))
    w.advance()
    if(i===2)w.bargain(null)
  }
  assert.ok(w.beings.every(b=>stage(b)===3))
  w.beings[0].trust=30
  w.choose(false)
  assert.equal(w.ending,undefined)
  w.enterBattle()
  w.finishActionBattle(true)
  w.choose(false)
  assert.equal(w.ending,'rescue')
})
