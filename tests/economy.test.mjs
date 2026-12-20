import test from 'node:test'
import assert from 'node:assert/strict'
import { World, jobs, bond, terms } from '../src/engine.ts'
import { view } from '../src/view.ts'
import { night } from '../src/journey-view.ts'
import { workshop } from '../src/workshop.ts'

function party(){
  const w=new World(14,true)
  w.start()
  jobs.forEach((j,i)=>w.birth(['루아','아린','노을'][i],j))
  return w
}
test('v1 legacy balances compose one Life Energy total with no loss or double conversion',()=>{
  for(const ore of [0,1,2,3,4,12]){
    const save=party().snapshot()
    delete save.state.merchantSeal
    save.state.ore=ore
    save.state.gold=13-ore
    const w=World.restore(save)
    assert.equal(w.merchantSeal,false)
    assert.equal(w.funds,13)
    for(let i=1;i<=3;i++){
      w.forge('mail')
      const restored=World.restore(w.snapshot())
      assert.equal(restored.funds,13-i*terms.gearCost)
      assert.equal(restored.core,82-3*i)
      assert.doesNotMatch(workshop(restored),/광석|금화/)
    }
    assert.equal(w.canForge('mail'),false)
  }
})
test('adventure night, merchant sale and forge show the actual Life Energy delta',()=>{
  const w=party()
  for(let day=1;day<=3;day++){
    const before=w.funds
    w.work([0,2])
    assert.ok(night(w).includes('생명 에너지 +'+(w.funds-before)))
    w.advance()
  }
  const ui={offer:0,modal:'sale',sound:true}
  // The toolbar probes this single browser flag when rendering.
  globalThis.document={fullscreenEnabled:false}
  let sale
  try{sale=view(w,ui)}finally{delete globalThis.document}
  assert.doesNotMatch(sale,/광석|금화/)
  const before=w.funds
  w.bargain(0)
  assert.ok(sale.includes(before+' → '+w.funds+' (+'+terms.price+')'))
  w.bargain(null)
  assert.match(workshop(w),/생명 에너지 4 \+ 코어 3%/)
})
test('only shared conversations add a bond and they survive reload',()=>{
  const w=party()
  w.merchantSeal=true
  w.beings[0].memories.push({day:1,event:'talk',companion:1},{day:1,event:'talk',shared:true,companion:2})
  const save=World.restore(w.snapshot())
  assert.equal(save.merchantSeal,true)
  assert.equal(bond(save.beings[0]),15)
  assert.equal(bond(save.beings[0],1),0)
  assert.equal(bond(save.beings[0],2),15)
})
