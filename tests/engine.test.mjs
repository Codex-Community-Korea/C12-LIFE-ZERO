import test from 'node:test'
import assert from 'node:assert/strict'
import {World, jobs, genomes, stage, stats, activity, terms, bond, inspect} from '../src/engine.ts'

function birth(seed=12, roles=jobs) {
  const w=new World(seed)
  w.start()
  w.birth('   ','farmer')
  assert.equal(w.beings.length,0)
  roles.forEach(j=>w.birth(j,j))
  return w
}
test('seed replay, independent identities, unique affinities, traits, and temperaments',()=>{
  for(let i=0;i<80;i++){
    const dna=genomes(i)
    assert.deepEqual(genomes(i),dna)
    assert.notDeepEqual(genomes(i+1),dna)
    for(const key of ['id','affinity','personality','trait'])assert.equal(new Set(dna.map(d=>d[key])).size,3)
  }
})
test('growth transitions, worker cap, production, upgrade currency and risk',()=>{
  const w=birth()
  for(const set of [[],[0,1,2],[1,1],[3]])w.work(set)
  assert.equal(w.phase,'field')
  const [a,b,c]=w.beings
  const initial=stats(a)
  const extra=Number(b.dna.personality===3)+Number(b.dna.genes.talent==='farmer')
  w.work([0,1])
  assert.equal(stage(b),1)
  assert.equal(w.food,6+extra)
  assert.equal(w.gold,1)
  assert.ok(stats(a).attack>=initial.attack+3)
  w.advance()
  w.work([1,2])
  assert.equal(w.food,9+2*extra)
  assert.equal(stage(b),2)
  assert.equal(w.ore,2+Number(c.dna.personality===3)+Number(c.dna.genes.talent==='miner'))
  w.advance()
  const power=w.power
  const total=w.funds
  w.forge('blood')
  assert.equal(w.ore,0)
  assert.equal(w.gold,total-4)
  assert.equal(w.power.attack,power.attack+10)
  assert.equal(w.power.life,power.life-9)
  w.forge('mail')
  assert.equal(w.gear.mail,0)
  assert.equal(activity(b).food,3+extra+Number(b.dna.genes.growth>=110)+Number(b.dna.genes.gift))
})
const cycle=[[0,1],[1,2],[2,0]]
function prepare(seed,sell=null,roles=jobs) {
  const w=birth(seed,roles)
  for(let d=0;d<6;d++){
    w.work(d<3||sell===null?cycle[d%3]:[0,3-sell])
    assert.equal(w.day,d+1)
    w.advance()
    if(d===2){
      assert.equal(w.phase,'merchant')
      w.bargain(0)
      assert.equal(w.phase,'merchant')
      w.bargain(sell)
      w.bargain(1)
      assert.equal(w.gold,sell===null?3:3+terms.price)
      assert.equal(w.party.length,sell===null?3:2)
      if(sell!==null){
        w.work([sell])
        assert.equal(w.phase,'field')
      }
    }
  }
  assert.equal(w.phase,'eve')
  assert.equal(w.bonded,sell===null)
  assert.ok(w.party.every(b=>stage(b)===3))
  w.forge('mail')
  while(w.canForge('blade'))w.forge('blade')
  w.enterBattle()
  return w
}
test('servant modifiers, heal cost, guard cooldown, and focus',()=>{
  for(const job of jobs) {
    const w=prepare(12,1,['warrior',job,'miner'])
    assert.equal(w.intent.raw,job==='warrior'?34:28)
    assert.equal(w.strike,w.power.attack-(job==='miner'?6:0))
    w.fight('heal')
    assert.equal(w.round,1)
    w.fight('attack')
    assert.equal(w.last.restored,job==='farmer'?5:0)
    w.fight('defend')
    assert.equal(w.last.lost,0)
    w.fight('defend')
    assert.equal(w.round,3)
    const food=w.food
    w.fight('heal')
    assert.equal(w.food,food-2)
    assert.equal(w.strike,Math.floor(w.power.attack*1.5)-(job==='miner'?6:0))
    w.fight('attack')
    assert.equal(w.focus,false)
  }
})
test('default roles can win after either sale or refusal across 200 seeds',()=>{
  for(const sale of [null,1,2])for(let seed=1;seed<=200;seed++){
    const w=prepare(seed,sale)
    while(w.phase==='battle'&&w.round<50){
      w.fight(w.enemy<=w.strike?'attack':w.intent.damage>30&&w.canDefend?'defend':
        w.hp<=w.power.life-30&&w.canHeal&&w.intent.damage<15?'heal':'attack')
    }
    assert.equal(w.phase,'choice',`seed ${seed} sale ${sale}`)
    w.choose(false)
    assert.equal(w.ending,sale===null?'rescue':'freedom')
    w.signal()
    assert.equal(w.phase,'signal')
  }
})

function sellThird(visits) {
  const w=birth(58)
  for(let day=0;day<3;day++){
    w.work([0,day<visits?2:1])
    w.advance()
  }
  w.bargain(2)
  assert.equal(w.encounter,undefined)
  for(let day=0;day<3;day++){
    w.work([0,1])
    w.advance()
  }
  return w
}

test('seed 58 keeps one identity across revenge, hesitation, and return',()=>{
  for(const [visits,kind] of [[0,'revenge'],[2,'hesitate'],[3,'return']]){
    const initial=sellThird(visits)
    const original=initial.beings[2]
    const fingerprint=inspect(original)
    assert.equal(fingerprint.id,'0000003a-2')
    assert.equal(fingerprint.trust,20+visits*10)
    assert.equal(fingerprint.bond,visits*15)
    assert.equal(fingerprint.history[0].event,'sold')
    const w=World.restore(JSON.parse(JSON.stringify(initial.snapshot())))
    assert.deepEqual(w.beings[2],original)
    const before=w.power
    w.enterBattle()
    assert.equal(w.encounter.kind,kind)
    const hp=w.hp
    w.enterBattle()
    assert.equal(w.hp,hp)
    assert.equal(w.hp,w.power.life-(kind==='revenge'?7:0))
    assert.equal(w.allies.length,kind==='return'?3:2)
    assert.equal(w.party.length,2)
    assert.equal(w.hostile.length,kind==='return'?0:1)
    assert.equal(w.power.life,before.life+(kind==='return'?stats(original).life:0))
    assert.equal(w.strike,w.power.attack-(kind==='return'?0:6))
    if(kind==='return')assert.equal(stage(original),3)
    if(kind==='hesitate')assert.equal(w.hp,w.power.life)
    const restored=World.restore(JSON.parse(JSON.stringify(w.snapshot())))
    restored.enterBattle()
    assert.equal(restored.hp,hp)
    assert.deepEqual(restored.encounter,w.encounter)
  }
})

test('pair memories, growth bonus, and defeat retry preserve one-use battle effects',()=>{
  const w=birth(58)
  for(let day=0;day<3;day++){
    const ore=w.ore
    w.work([0,2])
    if(day===2){
      const b=w.beings[2]
      assert.equal(stage(b),3)
      assert.equal(bond(b,0),45)
      assert.equal(w.results[1].gain.fast,true)
      assert.equal(w.ore-ore,4)
      const reloaded=World.restore(JSON.parse(JSON.stringify(w.snapshot())))
      assert.equal(reloaded.results[1].being,reloaded.beings[2])
      assert.equal(activity(b).fast,false)
    }
    w.advance()
  }
  const duel=prepare(919)
  assert.equal(duel.links.length,3)
  const startingFood=duel.food
  assert.ok(duel.shield)
  duel.hp=1
  duel.fight('attack')
  assert.equal(duel.last.protected,true)
  assert.equal(duel.hp,1)
  assert.equal(duel.shield,false)
  duel.fight('attack')
  assert.equal(duel.last.protected,false)
  assert.equal(duel.ending,'defeat')
  duel.retryBattle()
  assert.equal(duel.phase,'battle')
  assert.equal(duel.round,1)
  assert.equal(duel.enemy,terms.bossHp)
  assert.equal(duel.food,startingFood)
  assert.equal(duel.hp,duel.power.life)
  assert.ok(duel.shield)
})
