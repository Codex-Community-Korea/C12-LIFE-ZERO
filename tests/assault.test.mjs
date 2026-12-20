import assert from 'node:assert/strict'
import test from 'node:test'
import { World,jobs } from '../src/engine.ts'
import { ActionRun } from '../src/action.ts'

const still={x:0,y:0}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const runFor=world=>new ActionRun(world,()=>{})
function game(){
  const world=new World(123,true)
  world.story=true
  world.start()
  jobs.forEach((job,i)=>world.birth(['루아','아린','노을'][i],job))
  return world
}
function arena(sales){
  const world=game()
  for(let i=0;i<6;i++){
    world.work([[0,1],[1,2],[2,0]][i%3].filter(slot=>!world.beings[slot].sold))
    world.advance()
    if(world.phase==='merchant'){
      for(let slot=0;slot<sales;slot++)world.bargain(slot)
      if(world.phase==='merchant')world.bargain(null)
    }
  }
  world.forge('blade')
  while(world.canForge('mail'))world.forge('mail')
  world.enterBattle()
  return runFor(world)
}
function advance(run,n=1){
  for(let i=0;i<n;i++)run.tick(1/60,still,false)
}

test('story forest starts safe, follows a sprite click around rocks and remembers defeated targets',()=>{
  const world=game()
  world.work([0,1])
  world.advance()
  let run=runFor(world)
  assert.equal(run.enemiesLeft,2)
  assert.deepEqual(run.markerPositions,[])
  assert.equal(run.optionalSite,undefined)
  assert.equal(run.objectiveOpen,false)
  advance(run,360)
  assert.equal(run.hp,run.maxLife)
  assert.equal(run.enemiesLeft,2)
  const [first,second]=run.enemies
  assert.ok(!run.attackTarget({x:60,y:425}))
  assert.ok(run.attackTarget({x:first.x,y:first.y-50}))
  assert.equal(run.lockedTarget,first)
  run.navigate({x:170,y:580})
  assert.equal(run.lockedTarget,undefined)
  run.attackTarget(first)
  run.stop()
  assert.equal(run.lockedTarget,undefined)
  assert.equal(run.targetPoint,undefined)
  run.attackTarget(first)
  for(let i=0;i<400&&run.lockedTarget!==second;i++){
    advance(run)
    assert.ok(run.solids.every(r=>distance(run.active,r)>=r.r+run.active.radius))
  }
  assert.equal(first.hp,0)
  assert.equal(run.lockedTarget,second)
  run.checkpoint()
  run=runFor(World.restore(JSON.parse(JSON.stringify(run.world.snapshot()))))
  assert.equal(run.enemiesLeft,1)
  run.attackTarget(run.enemies[0])
  advance(run,360)
  assert.equal(run.enemiesLeft,0)
  assert.equal(run.objectiveOpen,true)
  run.checkpoint()
  assert.equal(runFor(World.restore(run.world.snapshot())).enemiesLeft,0)
  run.retry()
  assert.equal(run.enemiesLeft,2)
})

test('clicking the crown or raised wings locks the boss without widening its footprint',()=>{
  const run=arena(0)
  const {x,y}=run.boss
  for(const [dx,dy] of [[0,-220],[-100,-98],[100,-130],[0,0]]){
    assert.ok(run.attackTarget({x:x+dx,y:y+dy}))
    assert.equal(run.lockedTarget,run.boss)
    run.stop()
  }
  assert.equal(run.attackTarget({x:x+100,y}),false)
  assert.equal(run.lockedTarget,undefined)
})

test('manual skills override a locked swing, while partial armor still rewards a counter',()=>{
  const run=arena(0)
  advance(run,75)
  const {active,boss}=run
  active.x=boss.x-128
  active.y=boss.y
  const hp=boss.hp
  run.attackTarget(boss)
  const glancing=hp-boss.hp
  assert.ok(glancing>0)
  run.command('q',still)
  assert.equal(active.skills.q,3)
  assert.ok(boss.hp<hp-glancing)
  advance(run,20)
  run.command('dna',boss)
  assert.equal(active.skills.dna,5)
  run.stop()
  // Step out of range during recovery to avoid a new idle attack.
  active.x=boss.x-260
  advance(run,30)
  active.x=boss.x-110
  boss.exposed=.9
  const before=boss.hp
  run.command('attack',boss)
  assert.ok(before-boss.hp>glancing*3)
})

test('lock follows each contract into three boss forms; parries and skills reward active play',t=>{
  for(const sales of [0,1,2,3]){
    const run=arena(sales)
    const forms=new Set()
    const contracts=new Set()
    const focus=run.soldActors[0]??run.boss
    assert.ok(run.attackTarget(focus))
    let elapsed=0
    for(let frame=0;frame<60*100&&!run.finished;frame++){
      elapsed+=1/60
      const target=run.lockedTarget
      if(run.confronting)contracts.add(target.slot)
      else forms.add(run.bossPhase)
      if(frame%6===0&&run.reveal<=0){
        const tell=target.tell
        const near=distance(run.active,target)<190
        if(tell&&tell.time<.17){
          const axis={x:target.x-run.active.x,y:target.y-run.active.y}
          if(tell.parryable)run.parry(axis)
          else if(tell.shape!=='ring'||distance(run.active,tell)>tell.inner-10)run.command('dodge',target,axis)
        }else if(run.confronting&&run.interactable?.kind==='appeal')run.interact()
        else if(near){
          run.command('q',target)
          run.command('dna',target)
          if(!run.confronting&&run.boss.exposed>0)run.command('attack',target)
        }
      }
      advance(run)
    }
    t.diagnostic(sales+' sold • '+elapsed.toFixed(1)+' s including hit-stop, HP '+run.hp)
    assert.ok(elapsed>=30&&elapsed<=60)
    assert.equal(contracts.size,sales)
    assert.deepEqual([...forms],[1,2,3])
    assert.equal(run.world.phase,'choice')
    assert.equal(run.lockedTarget,undefined)
  }
})

test('leaving lock unattended is not a winning strategy',()=>{
  const run=arena(0)
  run.attackTarget(run.boss)
  advance(run,60*90)
  assert.ok(run.finished)
  assert.equal(run.hp,0)
})

test('idle swings only land in reach, never pursue or override a ground order',()=>{
  const run=runFor(game())
  const hero=run.active
  const origin={x:hero.x,y:hero.y}
  assert.equal(run.attackTarget(run.roster[0]),false)
  assert.equal(run.attackTarget(run.markerPositions[0]),false)
  advance(run,30)
  assert.equal(hero.combo,0)
  const enemy=run.spawnFoe('shade',hero.x+90,hero.y)
  run.enemies.push(enemy)
  const health=enemy.hp
  advance(run)
  assert.ok(enemy.hp<health)
  assert.equal(run.lockedTarget,undefined)
  assert.equal(run.targetPoint,undefined)
  assert.equal(distance(hero,origin),0)
  run.navigate({x:hero.x,y:hero.y+125})
  advance(run,27)
  assert.ok(hero.y>origin.y+65)
  assert.equal(hero.combo,1)
  assert.equal(run.lockedTarget,undefined)
})

test('idle attacks cannot break a contract or complete an armored phase',()=>{
  const sold=arena(3)
  const victim=sold.soldActors[0]
  victim.x=sold.active.x+90
  victim.y=sold.active.y
  victim.vulnerable=1
  advance(sold,30)
  assert.equal(victim.chains,victim.maxChains)
  const run=arena(0)
  advance(run,70)
  const boss=run.boss
  run.active.x=boss.x-115
  run.active.y=boss.y
  const barrier=Math.floor(boss.max*.65)
  boss.hp=run.world.enemy=barrier+2
  advance(run,40)
  assert.equal(boss.hp,barrier+1)
  assert.equal(run.bossPhase,1)
  boss.exposed=1
  advance(run,5)
  assert.equal(boss.hp,barrier)
  assert.equal(run.bossPhase,2)
})

test('stored resonance powers the first connected W or E, not a miss or a basic attack',()=>{
  for(const key of ['q','dna']){
    const run=runFor(game())
    run.charge=100
    run.command(key,{x:400,y:518})
    advance(run,310)
    assert.equal(run.charge,100)
    run.hp-=40
    const foe=run.spawnFoe('shade',run.active.x+105,run.active.y)
    foe.hp=foe.max=500
    run.enemies.push(foe)
    run.command('attack',foe)
    assert.equal(run.charge,100)
    const hp=run.hp
    run.command(key,foe)
    assert.ok(run.charge<100)
    assert.ok(run.hp>=hp+5)
    assert.ok(foe.hp<400)
  }
})
