import test from 'node:test'
import assert from 'node:assert/strict'
import { ActionRun } from '../src/action.ts'
import { World, jobs, terms } from '../src/engine.ts'
import { span, ceiling, floor } from '../src/expeditions.ts'
import { appearance } from '../src/dna-appearance.ts'

const neutral={x:0,y:0}
const delta=(a,b)=>({x:b.x-a.x,y:b.y-a.y})
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const runFor=(world)=>new ActionRun(world,()=>{})
const reload=(run)=>runFor(World.restore(JSON.parse(JSON.stringify(run.world.snapshot()))))
const advance=(run,frames=1,aim)=>{for(let i=0;i<frames;i++)run.tick(1/60,neutral,false,aim)}
function birth(seed=123){
  const world=new World(seed,true)
  world.start()
  jobs.forEach((job,i)=>world.birth(['루아','아린','노을'][i],job))
  return world
}
function prepare(mask,seed=123){
  const world=birth(seed)
  for(let i=0;i<6;i++){
    const focus=[[0,1],[1,2],[2,0]][i%3]
    world.work(focus.filter(slot=>!world.beings[slot].sold))
    world.advance()
    if(world.phase==='merchant'){
      for(let slot=0;slot<3;slot++)if(mask&(1<<slot))world.bargain(slot)
      if(world.phase==='merchant')world.bargain(null)
    }
  }
  world.forge('blade')
  while(world.canForge('mail'))world.forge('mail')
  world.enterBattle()
  return world
}

test('Creator moves around actual rocks to every landmark and restores field state and selected resonance',()=>{
  for(let day=1;day<=6;day++){
    const world=birth()
    world.day=day
    const run=runFor(world)
    run.enemies=[] // check geometry independently from the day-five combat
    const hero=run.active
    run.select(2)
    assert.equal(run.selected,run.roster[2])
    assert.equal(run.active,hero)
    assert.equal(hero.slot,-1)
    assert.equal(run.roster.length,3)
    const destinations=[...run.markerPositions,...run.markerPositions.slice().reverse(),{x:9999,y:-9999}]
    for(const point of destinations){
      run.navigate(point)
      for(let step=0;step<420&&run.targetPoint;step++){
        advance(run)
        for(const actor of [hero,...run.roster]){
          assert.ok(run.solids.every(rock=>distance(rock,actor)>=rock.r+actor.radius))
          assert.ok(actor.x>=44&&actor.x<=span-35&&actor.y>=ceiling+21&&actor.y<=floor-21)
        }
      }
      assert.equal(run.targetPoint,undefined)
      if(point.x<span){
        assert.ok(distance(point,hero)<3)
        assert.equal(run.interactable?.kind,'node')
      }
    }
    run.recall()
    advance(run,149)
    assert.ok(run.roster.every(c=>distance(c,hero)<175))
    run.nodes.add(0)
    run.checkpoint()
    const restored=reload(run)
    assert.equal(restored.selected.slot,2)
    assert.equal(distance(restored.active,hero),0)
    assert.deepEqual([...restored.nodes],[0])
    assert.equal(restored.enemiesLeft,0)
  }
})

test('stop cancels route; discovery and cooldowns stay on the Creator after resonance changes',()=>{
  const run=runFor(birth(30))
  run.navigate(run.markerPositions[0])
  advance(run,30)
  run.stop()
  const spot={...run.active}
  advance(run,180)
  assert.equal(distance(spot,run.active),0)
  assert.ok(run.charge>25)
  run.command('dna')
  const cooldown=run.active.skills.dna
  run.select(2)
  assert.ok(cooldown>0)
  assert.equal(run.active.skills.dna,cooldown)
  run.command('dodge',run.markerPositions[0])
  assert.ok(run.active.invuln>0)
})

test('all-sold run enters three-way confrontation, parry and recognition free one, defeat restores all',()=>{
  const world=prepare(7)
  const run=runFor(world)
  assert.equal(run.roster.length,0)
  assert.equal(run.selected,undefined)
  assert.ok(run.confronting)
  run.command('dna')
  assert.ok(run.active.skills.dna>0)
  const first=run.soldActors[0]
  for(let i=0;i<650;i++){
    if(first.tell&&first.tell.time<.16){
      run.parry(delta(run.active,first))
      advance(run,15,first)
      break
    }
    advance(run,1,first)
  }
  assert.equal(run.parries,1)
  assert.equal(run.interactable?.kind,'appeal')
  run.interact()
  assert.equal(first.state,'rescued')
  assert.ok(run.confronting)
  assert.equal(run.boss.pattern,0)
  assert.equal(run.boss.hp,terms.bossHp)
  const restored=reload(run)
  assert.equal(restored.soldActors[0].state,'rescued')
  assert.equal(restored.soldActors.length,3)
  assert.ok(restored.confronting)
  advance(restored,60*110)
  assert.equal(restored.world.ending,'defeat')
  restored.world.retryBattle()
  const retry=runFor(restored.world)
  assert.equal(retry.hp,retry.maxLife)
  assert.ok(retry.soldActors.every(s=>!s.resolved))
})

function confront(run){
  for(let frame=0;frame<60*65&&run.confronting&&!run.finished;frame++){
    const actor=run.soldActors.find(s=>!s.resolved)
    if(frame%6===0){
      if(distance(run.active,actor)>106)run.navigate(actor)
      else run.stop()
      run.command('attack',actor)
    }
    advance(run,1,actor)
    assert.equal(run.boss.hp,terms.bossHp)
    assert.equal(run.boss.pattern,0)
  }
  assert.ok(!run.finished&&!run.confronting,'must overcome the entire group before the boss')
  assert.ok(run.soldActors.every(s=>s.state==='resisted'))
  run.stop()
}

function duel(run){
  const forms=new Set()
  for(let frame=0;frame<60*330&&!run.finished;frame++){
    const boss=run.boss
    forms.add(run.bossPhase)
    if(frame%6===0){
      const d=distance(run.active,boss)
      if(d>128)run.navigate(boss)
      else run.stop()
      if(boss.tell&&boss.tell.time<.17){
        const direction=delta(run.active,boss)
        if(boss.tell.parryable)run.parry(direction)
        else if(boss.tell.shape!=='ring'||distance(run.active,boss.tell)>boss.tell.inner-10)
          run.command('dodge',boss,direction)
      }else if(boss.exposed>0){
        if(run.active.skills.q<=0)run.command('q',boss)
        else if(run.active.skills.dna<=0)run.command('dna',boss)
        run.command('attack',boss)
      }else if(run.hp<run.maxLife*.7)run.command('dna',boss)
      else if(!boss.tell&&d<166)run.command('attack',boss)
      const mob=run.enemies.find(e=>e.hp>0&&e!==boss&&distance(e,run.active)<173)
      if(mob&&!boss.tell)run.command('attack',mob)
    }
    advance(run,1,boss)
  }
  assert.deepEqual([...forms],[1,2,3])
  assert.equal(run.world.phase,'choice')
}

test('each of eight sale subsets preserves all appearances, cannot bypass chains and wins three phases',t=>{
  for(let mask=0;mask<8;mask++){
    const run=runFor(prepare(mask))
    assert.equal(run.roster.length+run.soldActors.length,3)
    assert.deepEqual(run.soldActors.map(s=>s.being),run.world.sold)
    for(const sold of run.soldActors){
      assert.equal(sold.being,run.world.beings[sold.slot])
      assert.ok(sold.being.memories.some(m=>m.event==='sold'))
    }
    confront(run)
    run.checkpoint()
    const resumed=reload(run)
    for(const [i,sold] of resumed.soldActors.entries()){
      assert.deepEqual(sold.being,run.soldActors[i].being)
      assert.deepEqual(appearance(sold.being.dna),appearance(run.soldActors[i].being.dna))
      assert.ok(sold.resolved)
    }
    const start=resumed.clock
    duel(resumed)
    const seconds=resumed.clock-start
    t.diagnostic('sale mask '+mask+' • chains '+start.toFixed(1)+' s • boss '+seconds.toFixed(1)+' s')
    assert.ok(start+seconds>=30&&start+seconds<=60,'the duel and all three forms take 30–60 seconds together')
    resumed.world.choose(false)
    assert.equal(resumed.world.ending,mask?'freedom':'rescue')
  }
})

test('field checkpoint preserves ongoing attacks, cooldowns, resonance and defeated enemies',()=>{
  const world=birth(15)
  world.day=5
  const run=runFor(world)
  run.select(2)
  run.navigate(run.enemies[0])
  for(let step=0;step<300&&!run.enemies.some(e=>e.tell);step++)advance(run)
  assert.ok(run.enemies.some(e=>e.tell))
  run.command('dna',run.enemies[0])
  run.checkpoint()
  const save=structuredClone(world.snapshot())
  const copy=reload(run)
  assert.equal(copy.selected.slot,2)
  assert.ok(copy.active.skills.dna>0)
  assert.deepEqual(copy.active.skills,run.active.skills)
  assert.deepEqual(copy.enemies.map(e=>e.tell??null),JSON.parse(JSON.stringify(run.enemies.map(e=>e.tell))))
  assert.deepEqual(copy.roster.map(c=>c.being),copy.world.party)
  advance(run,60)
  assert.deepEqual(World.restore(save).fieldSave,world.fieldSave)
  world.work([0,1])
  world.advance()
  run.checkpoint()
  assert.equal(world.fieldSave,undefined)
})

test('day five remains winnable without life energy, summons, or equipment',()=>{
  const world=birth(15)
  for(let day=1;day<=4;day++){
    world.work([])
    world.advance()
    if(day===3)for(const slot of [1,2,0])world.bargain(slot)
  }
  world.core=0
  const run=runFor(world)
  assert.equal(run.roster.length,0)
  assert.equal(run.enemiesLeft,2)
  for(let frame=0;frame<60*45&&run.enemiesLeft&&!run.finished;frame++){
    const foe=run.enemies.find(e=>e.hp>0)
    if(frame%6===0){
      if(distance(run.active,foe)>110)run.navigate(foe)
      else run.stop()
      if(distance(run.active,foe)<166)run.command('attack',foe)
      if(run.hp<run.maxLife*.7)run.command('dna',foe)
    }
    advance(run,1,foe)
  }
  assert.ok(run.objectiveOpen)
  assert.ok(run.hp>0)
  run.checkpoint()
  assert.equal(reload(run).enemiesLeft,0)
})

test('an active dodge grants charge and a saved bond mark boosts exactly one opening',()=>{
  const run=runFor(prepare(0,14))
  advance(run,68)
  const boss=run.boss
  run.active.x=boss.x-105
  run.active.y=boss.y
  boss.tell={x:boss.x,y:boss.y,angle:Math.PI,shape:'circle',range:169,damage:26,time:.01,parryable:true}
  const original=run.charge
  run.command('dodge',boss)
  advance(run,1)
  assert.equal(run.charge,original+8)
  assert.equal(boss.exposed,1.35)
  advance(run,19)
  boss.marked=1
  run.checkpoint()
  const marked=reload(run),plain=reload(run)
  assert.equal(marked.boss.marked,1)
  plain.boss.marked=0
  for(const r of [marked,plain]){
    r.command('attack',r.boss)
    assert.equal(r.boss.exposed,0)
    const after=r.boss.hp
    advance(r,29)
    r.command('attack',r.boss)
    assert.ok(r.boss.hp<after&&r.boss.hp>=after-3)
  }
  assert.equal(plain.boss.hp-marked.boss.hp,4)
})
