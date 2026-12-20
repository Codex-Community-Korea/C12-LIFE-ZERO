import test from 'node:test'
import assert from 'node:assert/strict'
import { World, jobs } from '../src/engine.ts'
import { resonance } from '../src/resonance.ts'
import { dnaSummary } from '../src/dna-panel.ts'
import { appearance } from '../src/dna-appearance.ts'
import { ActionRun } from '../src/action.ts'
import { attackDamage } from '../src/combat-values.ts'

function birth(seed){
  const world=new World(seed,true)
  world.start()
  jobs.forEach((job,i)=>world.birth(['루아','아린','노을'][i],job))
  return world
}

test('four stages retain inherited traits, group bonds and elemental bonuses',()=>{
  const seen=new Set()
  for(const seed of [0,1,2,900,901,902,905,919,922,923,925,928,937]){
    const w=birth(seed)
    for(const b of w.party){
      const trait=b.dna.genes.trait
      const {element}=appearance(b.dna)
      seen.add(trait+'-'+element)
      const start=resonance(b)
      for(let stage=0;stage<=3;stage++){
        const skill=resonance({...b,xp:stage})
        assert.equal(skill.reach,start.reach+stage*7)
        assert.equal(skill.heal,start.heal+(trait==='loyal'?stage*2:0))
        assert.equal(skill.invuln,trait==='protective'?(56+8*stage)/100:0)
        assert.equal(Math.round(skill.mult*100),Math.round(start.mult*100)+(trait==='fierce'?15*stage:0))
        assert.deepEqual(resonance({...b,adventure:false,xp:stage}),start)
      }
    }
  }
  assert.equal(seen.size,18)
  const w=birth(0)
  for(let day=0;day<3;day++){w.work([0,1]);w.advance()}
  assert.equal(resonance(w.beings[1]).heal,22) // base 8, growth 6, bond 2, bloom 6
  assert.equal(resonance(birth(925).beings[2]).poise,46)
  assert.equal(resonance(birth(905).beings[2]).mult,2.55)
})

test('the Creator casts the exact technique shown in the DNA book',()=>{
  for(const [seed,i] of [[0,1],[905,2],[925,2],[937,2]]){
    const w=birth(seed)
    const b=w.beings[i]
    b.xp=3
    const skill=resonance(b)
    const book=dnaSummary(w,i)
    for(const text of [skill.label,'<kbd>E</kbd>','재사용 5초','사거리 '+skill.reach,'피해 ×'+skill.mult])assert.ok(book.includes(text))
    w.wasd=true
    assert.ok(dnaSummary(w,i).includes('<kbd>K</kbd>'))
    const run=new ActionRun(w,()=>{})
    run.select(i)
    const hero=run.active
    hero.poise=10
    run.hp-=35
    const before=run.hp
    const chargeBefore=run.charge
    const foe=run.spawnFoe('stalker',hero.x+70,hero.y)
    foe.hp=200
    run.enemies.push(foe)
    run.command('dna',foe)
    assert.equal(run.hp,before+skill.heal)
    assert.equal(hero.poise,10+skill.poise)
    assert.equal(hero.invuln,skill.invuln)
    assert.equal(hero.skills.dna,5)
    assert.equal(run.charge,chargeBefore+skill.charge+(b.dna.genes.trait==='fierce'?16:9))
    assert.equal(foe.hp,200-attackDamage(hero.being,w.gear,skill.mult))
  }
})
