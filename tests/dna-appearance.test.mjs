import test from 'node:test'
import assert from 'node:assert/strict'
import { appearance, appearanceNames } from '../src/dna-appearance.ts'
import { World, jobs, stage } from '../src/engine.ts'

test('visual DNA variants are distinct across a fixed seed sample and stable after saves',()=>{
  const variants=new Set()
  const categories=Object.fromEntries(Object.keys(appearanceNames).map(key=>[key,new Set()]))
  for(let seed=0;seed<64;seed++){
    const w=new World(seed)
    w.start()
    jobs.forEach((job,i)=>w.birth('빛'+i,job))
    const initial=w.beings.map(b=>appearance(b.dna))
    for(const look of initial){
      variants.add(JSON.stringify(look))
      for(const key of Object.keys(categories))categories[key].add(look[key])
    }
    for(let day=0;day<3;day++){
      w.work([0,2])
      w.advance()
    }
    assert.equal(stage(w.beings[2]),3)
    w.bargain(2)
    const reload=World.restore(JSON.parse(JSON.stringify(w.snapshot())))
    assert.equal(reload.beings[2].sold,true)
    assert.deepEqual(reload.beings.map(b=>appearance(b.dna)),initial)
  }
  assert.equal(variants.size,192)
  for(const [key,choices] of Object.entries(categories))assert.equal(choices.size,Object.keys(appearanceNames[key]).length,key)
})
