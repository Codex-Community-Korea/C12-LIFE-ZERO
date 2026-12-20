import test from 'node:test'
import assert from 'node:assert/strict'
import { ActionRun } from '../src/action.ts'
import { World, jobs, stage, terms } from '../src/engine.ts'
import { floor, span } from '../src/expeditions.ts'

const neutral = {x:0,y:0}
const right = {x:1,y:0}
function world(seed=58) {
  const game = new World(seed)
  game.start()
  jobs.forEach(job=>game.birth(job,job))
  return game
}
function simulate(run, duration, direction=neutral, guard=false, aim) {
  for(let i=0;i<Math.ceil(duration*60);i++)run.tick(1/60,direction,guard,aim)
}
function scenario(game=world()) {
  const events=[]
  const run=new ActionRun(game,event=>events.push(event))
  return {run,game,events}
}
function position(target, at) {
  target.x=at.x
  target.y=at.y
}
function knownStrike(enemy, at) {
  enemy.tell={x:at.x,y:at.y,angle:0,shape:'circle',range:120,time:.022,damage:22,name:'연습 공격'}
}

test('held movement respects floor, collision radii, and the locked gate',()=>{
  const {run}=scenario()
  run.enemies=[]
  simulate(run,.4,right)
  assert.ok(run.active.x>185)
  const wall=run.solids[0]
  position(run.active,{x:wall.x-120,y:wall.y})
  simulate(run,1,right)
  assert.ok(run.active.x<=wall.x-wall.r-run.active.radius+1e-9)
  position(run.active,{x:840,y:floor-75})
  simulate(run,1,{x:1,y:1})
  assert.ok(run.active.x<span-run.active.radius)
  assert.ok(run.active.y<=floor-run.active.radius)
})

test('aimed attacks respect facing, range, obstacle blocking, and cooldown',()=>{
  const {run,events}=scenario()
  const enemy=run.enemies[0]
  const origin={x:620,y:405}
  position(run.active,origin)
  position(enemy,{x:origin.x+95,y:origin.y})
  const initial=enemy.hp
  run.command('attack',{x:origin.x-95,y:origin.y})
  assert.equal(enemy.hp,initial)
  run.command('attack',enemy)
  assert.equal(enemy.hp,initial)
  simulate(run,.5)
  run.command('attack',enemy)
  assert.ok(enemy.hp<initial)
  assert.ok(events.some(e=>e.kind==='hit'))
  simulate(run,.49)
  position(run.active,origin)
  position(enemy,{x:origin.x+380,y:origin.y})
  const outside=enemy.hp
  run.command('attack',enemy)
  assert.equal(enemy.hp,outside)
  simulate(run,.49)
  const wall=run.solids[0]
  position(run.active,{x:wall.x-69,y:wall.y})
  position(enemy,{x:wall.x+70,y:wall.y})
  const before=enemy.hp
  run.command('attack',enemy)
  assert.equal(enemy.hp,before)
})

test('timed dodge avoids a telegraphed strike; facing guard mitigates it',()=>{
  const dodge=scenario()
  const guard=scenario()
  const bare=scenario()
  for(const {run} of [dodge,guard,bare]){
    const enemy=run.enemies[0]
    position(enemy,{x:run.active.x+95,y:run.active.y})
    knownStrike(enemy,run.active)
    if(run===dodge.run)run.command('dodge',undefined,right)
    simulate(run,.11,neutral,run===guard.run,enemy)
  }
  assert.equal(dodge.run.hp,dodge.run.maxLife)
  assert.ok(dodge.events.some(e=>e.kind==='dash'))
  assert.ok(guard.run.hp>bare.run.hp)
  assert.ok(guard.run.hp<guard.run.maxLife)
  assert.ok(guard.events.some(e=>e.kind==='guard'))
})

test('a trusted farmer heals and a change of active character transfers control',()=>{
  const game=world()
  game.work([0,1])
  game.advance()
  game.work([0,1])
  game.advance()
  const {run,events}=scenario(game)
  const farmer=run.roster[1]
  const food=game.food
  run.hp=Math.floor(run.maxLife*.45)
  const hp=run.hp
  simulate(run,.1)
  assert.ok(run.hp>hp)
  assert.ok(events.some(e=>e.kind==='heal'))
  assert.equal(game.food,food)
  run.select(farmer.slot)
  const start=farmer.x
  simulate(run,.28,right)
  assert.equal(run.active,farmer)
  assert.ok(farmer.x>start)
  assert.equal(run.active.behavior,'조작 중')
})

test('an enemy patrols, pursues, telegraphs an attack, and a ranged enemy retreats',()=>{
  const {run}=scenario()
  const stalker=run.enemies[0]
  position(run.active,{x:48,y:floor-34})
  simulate(run,.3)
  assert.equal(stalker.state,'순찰')
  position(run.active,{x:stalker.x-240,y:stalker.y})
  simulate(run,.25)
  assert.equal(stalker.state,'추격')
  position(run.active,{x:stalker.x-80,y:stalker.y})
  simulate(run,.43)
  assert.equal(stalker.state,'예고')
  assert.ok(stalker.tell.time>0)

  const game=world()
  game.expeditionRoom=1
  const {run:second}=scenario(game)
  const archer=second.enemies.find(enemy=>enemy.type==='archer')
  position(second.active,{x:archer.x-91,y:archer.y})
  simulate(second,.15)
  assert.equal(archer.state,'후퇴')
})

test('exploration checkpoints never double-grant day rewards, including after reload',()=>{
  const {run,game,events}=scenario()
  position(run.active,run.markerPositions[0])
  assert.equal(run.interactable.kind,'locked')
  run.interact()
  assert.equal(game.expeditionRoom,0)
  run.enemies.forEach(enemy=>enemy.hp=0)
  run.interact()
  run.interact()
  assert.equal(game.expeditionRoom,1)
  assert.equal(game.phase,'field')
  assert.equal(game.gold,0)
  assert.equal(events.filter(e=>e.kind==='node').length,1)
  const resumed=World.restore(JSON.parse(JSON.stringify(game.snapshot())))
  const {run:restored}=scenario(resumed)
  assert.equal(restored.roomIndex,1)
  for(const room of [1,2]){
    assert.equal(restored.roomIndex,room)
    restored.enemies.forEach(enemy=>enemy.hp=0)
    for(const marker of restored.markerPositions){
      position(restored.active,marker)
      restored.interact()
      restored.interact()
    }
    if(room===1){
      position(restored.active,{x:2*span+46,y:500})
      simulate(restored,.04)
    }
  }
  assert.equal(resumed.phase,'dusk')
  assert.equal(resumed.gold,1)
  assert.equal(resumed.results.length,2)
  assert.deepEqual(resumed.beings.map(stage),[1,1,0])
  resumed.advance()
  assert.equal(resumed.expeditionRoom,0)
})

function prepared(visits) {
  const game=world()
  for(let day=0;day<6;day++){
    game.work(visits===null?[[0,1],[1,2],[2,0]][day%3]:day<visits?[0,2]:[0,1])
    game.advance()
    if(day===2)game.bargain(visits===null?null:2)
  }
  game.enterBattle()
  return game
}

test('boss reaches two phase thresholds, victory branches through the existing story',()=>{
  for(const [visits,control,ending,encounter] of [
    [null,true,'control',undefined],
    [null,false,'rescue',undefined],
    [0,false,'freedom','revenge'],
    [2,false,'freedom','hesitate'],
    [3,false,'freedom','return'],
  ]){
    const game=prepared(visits)
    const {run,events}=scenario(game)
    assert.equal(game.encounter?.kind,encounter)
    assert.equal(run.roster.length,encounter==='revenge'||encounter==='hesitate'?2:3)
    assert.equal(run.hp,run.maxLife)
    assert.equal(run.soldActor?.being,encounter==='revenge'||encounter==='hesitate'?game.beings[2]:undefined)
    const boss=run.boss
    position(run.active,{x:boss.x-70,y:boss.y})
    for(const max of [.65,.30]){
      boss.hp=Math.ceil(boss.max*max)
      run.command('attack',boss)
      assert.equal(boss.hp,Math.ceil(boss.max*max))
      simulate(run,.55)
      boss.exposed=1
      run.command('attack',boss)
      assert.ok(boss.hp<=boss.max*max)
      simulate(run,.5)
    }
    assert.equal(run.bossPhase,3)
    assert.equal(events.filter(e=>e.kind==='phase').length,2)
    boss.hp=1
    boss.exposed=1
    run.command('attack',boss)
    assert.equal(game.phase,'choice')
    game.choose(control)
    assert.equal(game.ending,ending)
  }
})

test('battle defeat can be retried with the original health, equipment, and provisions',()=>{
  const game=prepared(0)
  const {run}=scenario(game)
  const food=game.food
  const gear={...game.gear}
  run.hp=1
  knownStrike(run.boss,run.active)
  run.shield=false
  simulate(run,.11)
  assert.equal(game.ending,'defeat')
  assert.equal(game.phase,'ending')
  game.food--
  game.retryBattle()
  const {run:retry}=scenario(game)
  assert.equal(game.phase,'battle')
  assert.deepEqual(game.gear,gear)
  assert.equal(game.food,food)
  assert.equal(retry.hp,retry.maxLife)
  assert.equal(retry.soldActor.state,'revenge')
  assert.equal(retry.boss.hp,terms.bossHp)
  assert.equal(retry.bossPhase,1)
})


test('parry is directional and late; guard cannot absorb an unblockable attack',()=>{
  const early=scenario(), timed=scenario(), red=scenario()
  for(const {run} of [early,timed,red]){
    const enemy=run.enemies[0]
    position(enemy,{x:run.active.x+95,y:run.active.y})
    knownStrike(enemy,run.active)
    enemy.tell.time=run===early.run?.31:.11
    enemy.tell.parryable=run!==red.run
    run.parry(right)
    simulate(run,.46,neutral,true,enemy)
  }
  assert.equal(timed.run.parries,1)
  assert.equal(timed.run.hp,timed.run.maxLife)
  assert.equal(early.run.parries,0)
  assert.ok(early.run.hp<early.run.maxLife)
  assert.equal(red.run.parries,0)
  assert.ok(red.run.hp<early.run.hp)
})
