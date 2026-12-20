import test from 'node:test'
import assert from 'node:assert/strict'
import {ActionRun} from '../src/action.ts'
import {World,jobs} from '../src/engine.ts'
import {floor,ceiling,span} from '../src/expeditions.ts'
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function path(run,target){
 const b=run.active
 const candidate=[target,...run.solids.flatMap(s=>[0,1,2,3,4,5,6,7].map(i=>({x:s.x+(s.r+40)*Math.cos(i*Math.PI/4),y:s.y+(s.r+40)*Math.sin(i*Math.PI/4)})))]
 const links=[{x:b.x,y:b.y}, ...candidate.filter(p=>p.x>=run.roomIndex*span+44&&p.x<(run.roomIndex+1)*span+45&&p.y>=ceiling+22&&p.y<=floor-24)]
 const queue=[{index:0,length:0,path:[]}]
 const seen=new Set()
 while(queue.length){
   queue.sort((a,b)=>b.length-a.length)
   const next=queue.pop()
   if(seen.has(next.index))continue
   seen.add(next.index)
   const p=links[next.index]
   if(dist(p,target)<8)return next.path[0]??target
   for(const [index,end] of links.entries()){
     if(seen.has(index))continue
     const length=dist(p,end)
     let clean=true
     for(let i=1;i<=Math.ceil(length/21);i++){
       const t=i/Math.ceil(length/21)
       if(run.solids.some(o=>dist(o,{x:p.x+(end.x-p.x)*t,y:p.y+(end.y-p.y)*t})<o.r+23)){clean=false;break}
     }
     if(clean)queue.push({index,length:next.length+length,path:[...next.path,end]})
   }
 }
 return target
}
function play(run){
 const dt=.035
 for(let i=0;i<(run.lastBattle?12000:4800)&&!run.finished;i++){
   const b=run.active
   const e=run.enemies.filter(e=>e.hp>0).sort((a,c)=>dist(b,a)-dist(b,c))[0]
   if(run.interactable?.kind==='node')run.interact()
   const marker=run.markerPositions.find((p,i)=>!run.nodes.has(i))
   const q=(run.objectiveOpen&&!run.lastBattle&&marker?marker:e)??{x:(run.roomIndex+1)*span+40,y:b.y}
   const near=e&&dist(b,e)<(run.lastBattle&&e.type==='sovereign'?130:120+e.radius)
   const danger=run.enemies.find(t=>t.tell&&t.tell.time<.23&&dist(t.tell,b)<t.tell.range+20)
   let axis
   if(danger&&b.invuln<=0&&danger.tell.time<.14){
      if(run.lastBattle&&danger.tell.parryable!==false&&dist(danger,b)<230){
        run.parry({x:danger.x-b.x,y:danger.y-b.y})
      }else{

      const tell=danger.tell
      const angle=tell.shape==='ray'?tell.angle+Math.PI/2:Math.atan2(b.y-tell.y,b.x-tell.x)
      const dodge={x:Math.cos(angle),y:Math.sin(angle)}
      run.command('dodge',undefined,dodge)
      }
   }
   if(e){
    if(run.hp<run.maxLife*.52&&run.world.food>=2){
      const farmer=run.roster.find(b=>b.being.job==='farmer')
      if(farmer){
        run.select(farmer.slot);run.command('e')
        const active=run.roster[0]
        if(run.active!==active&&run.active.skills.e>0)run.select(active.slot)
      }
    }
    if(dist(run.active,e)<190+e.radius&&(!run.lastBattle||e.type!=='sovereign'||e.exposed>0)){
      run.command('r',e);run.command('q',e);run.command('attack',e)
    }
   }
   if(!near||q!==e){

      const waypoint=path(run,q)
      axis={x:waypoint.x-b.x,y:waypoint.y-b.y}
   }
   run.tick(dt,axis??{x:0,y:0},!!danger&&danger.tell.time<.14,e)
 }
 return run
}

test('six real-time expeditions feed the original merchant, gear, growth and ending rules',()=>{
  for(const [seed,sale,order,ending] of [
    [12,null,[[0,1],[1,2],[2,0]],'rescue'],
    [58,2,[[0,2],[0,2],[0,2]],'freedom'],
  ]){
    const w=new World(seed)
    w.start()
    jobs.forEach(job=>w.birth(job,job))
    for(let day=1;day<=6;day++){
      if(w.canForge('mail'))w.forge('mail')
      const run=new ActionRun(w,()=>{})
      const pair=day<=3?order[day-1]:sale===null?order[(day-1)%3]:[0,1]
      for(const slot of [...run.training])run.setTraining(slot)
      for(const slot of pair)run.setTraining(slot)
      play(run)
      assert.equal(w.phase,'dusk',`seed ${seed} day ${day} room ${run.roomIndex} life ${run.hp}, position ${Math.round(run.active.x)}/${Math.round(run.active.y)}, enemies ${run.enemiesLeft}`)
      assert.equal(run.roomIndex,2)
      assert.equal(w.day,day)
      w.advance()
      if(day===3){
        assert.equal(w.phase,'merchant')
        w.bargain(sale)
      }
    }
    assert.equal(w.phase,'eve')
    while(w.canForge('blade'))w.forge('blade')
    w.enterBattle()
    if(sale!==null)assert.equal(w.encounter.kind,'return')
    const final=play(new ActionRun(w,()=>{}))
    assert.equal(w.phase,'choice',`seed ${seed}, elapsed ${final.clock.toFixed(1)}, boss ${w.enemy}, life ${final.hp}`)
    assert.equal(final.bossPhase,3)
    assert.ok(final.clock>=175&&final.clock<=300,`seed ${seed}: ${final.clock.toFixed(1)}s`)
    assert.ok(final.parries>20)
    w.choose(false)
    assert.equal(w.ending,ending)
    w.signal()
    assert.equal(w.phase,'signal')
  }
})
