import assert from 'node:assert/strict'
import test from 'node:test'
import { World, jobs, terms } from '../src/engine.ts'
import { ActionRun } from '../src/action.ts'

function arena(core,sales=0){
  const w=new World(58,true)
  w.start()
  jobs.forEach((job,i)=>w.birth(['루아','아린','노을'][i],job))
  for(let day=1;day<=6;day++){
    w.work([])
    w.advance()
    if(day===3){
      for(let i=0;i<sales;i++)w.bargain(i)
      if(w.phase==='merchant')w.bargain(null)
    }
  }
  w.core=core
  w.enterBattle()
  return new ActionRun(w,()=>{})
}
const copy=w=>new ActionRun(World.restore(JSON.parse(JSON.stringify(w.snapshot()))),()=>{})
const tick=(run,count)=>{for(let i=0;i<count;i++)run.tick(1/60,{x:0,y:0},false)}
function cross(run,threshold){
  // Arrange one hit before the barrier, then use the ordinary strike.
  const boss=run.boss
  boss.hp=run.world.enemy=Math.floor(terms.bossHp*threshold)+1
  run.active.x=boss.x-110
  run.active.y=boss.y
  boss.exposed=1
  run.active.cooldown=run.active.action=0
  run.command('attack',boss)
  assert.equal(boss.hp,Math.floor(terms.bossHp*threshold))
}

test('each transformation draws from the remaining planet once, including across saves and defeat',()=>{
  for(const core of [0,1,2,17,34,82]){
    let run=arena(core)
    assert.equal(run.reveal,1.1)
    let remaining=core
    for(const [threshold,cost,phase] of [[.65,4,2],[.3,2,3]]){
      tick(run,111)
      cross(run,threshold)
      remaining-=Math.ceil(remaining/cost)
      assert.equal(run.world.core,remaining)
      assert.equal(run.bossPhase,phase)
      assert.equal(run.reveal,.9)
      tick(run,25)
      assert.ok(run.reveal>0)
      assert.ok(run.enemies.every(e=>!e.tell))
      run.checkpoint()
      const previous=run
      run=copy(run.world)
      assert.equal(run.world.core,remaining)
      assert.equal(run.bossPhase,phase)
      assert.equal(run.reveal,previous.reveal)
      assert.equal(run.drain,previous.drain)
      assert.deepEqual(run.enemies.map(e=>e.hp),previous.enemies.filter(e=>e.hp>0).map(e=>e.hp))
    }
    run.world.finishActionBattle(false)
    const retry=World.restore(run.world.snapshot())
    retry.retryBattle()
    assert.equal(retry.core,core)
    assert.equal(retry.enemy,terms.bossHp)
  }
})

test('the entrance cannot play over a pending contract or a restored active attack',()=>{
  for(const n of [1,2,3]){
    const run=arena(37,n)
    assert.equal(run.soldActors.length,n)
    tick(run,120)
    run.checkpoint()
    const r=copy(run.world)
    assert.equal(r.reveal,0)
    assert.equal(r.boss.pattern,0)
    assert.equal(r.world.core,37)
    assert.equal(r.roster.length,3-n)
  }
  const run=arena(37)
  tick(run,130)
  assert.ok(run.boss.tell)
  run.checkpoint()
  const old=run.world.snapshot()
  delete old.state.battleCore
  delete old.state.actionProgress.simulation.reveal
  const w=World.restore(old)
  const restored=new ActionRun(w,()=>{})
  assert.equal(restored.reveal,0)
  assert.deepEqual(restored.boss.tell,run.boss.tell)
  assert.equal(w.battleCore,37)
})
