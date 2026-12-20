import assert from 'node:assert/strict'
import test from 'node:test'
import { World,jobs } from '../src/engine.ts'
import { ActionRun } from '../src/action.ts'
import { combatValues } from '../src/combat-values.ts'
import { subject,withName } from '../src/korean.ts'

test('displayed creator attack is an actual first hit before and after each paid upgrade',()=>{
  for(const seed of [14,58,297,0xffffffff]){
    const w=new World(seed,true)
    w.start()
    jobs.forEach((j,i)=>w.birth(['루아','아린','노을'][i],j))
    for(let day=1;day<5;day++){
      w.work(day===4?[0,1]:[1,2])
      w.advance()
      if(day===3){w.bargain(2);w.bargain(null)}
    }
    for(const upgrade of [null,'blade','mail','blood','blade']){
      const before=combatValues(w)
      if(upgrade){
        const next=combatValues(w,upgrade)
        assert.deepEqual(combatValues(w),before)
        const cost=w.forgeCost,core=w.core,ore=w.ore,gold=w.gold
        assert.equal(cost.ore+cost.gold,4)
        assert(w.canForge(upgrade))
        w.forge(upgrade)
        assert.deepEqual(combatValues(w),next)
        assert.deepEqual([core-w.core,ore-w.ore,gold-w.gold],[3,cost.ore,cost.gold])
      }
      const r=new ActionRun(w,()=>{})
      const foe=r.enemies[0], hp=foe.hp
      r.active.x=foe.x-76
      r.active.y=foe.y
      r.command('attack',foe)
      const values=combatValues(w)
      assert.equal(hp-foe.hp,values.attack)
      assert.equal(r.maxLife,values.life)
      assert.equal(w.power.defense,values.defense)
    }
  }
})

test('Korean name endings reflect the final consonant',()=>{
  assert.equal(subject('루아'),'루아가')
  assert.equal(subject('노을'),'노을이')
  assert.equal(withName('아린'),'아린과')
  assert.equal(withName('나비'),'나비와')
})
