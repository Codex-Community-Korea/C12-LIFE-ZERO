import test from 'node:test'
import assert from 'node:assert/strict'
import { World, jobs, bond, terms } from '../src/engine.ts'
import { chapterCard, resolveChapter } from '../src/chapters.ts'
import { growthParty } from '../src/journey.ts'

function create(seed=14){
  const w=new World(seed,true)
  w.start()
  jobs.forEach((job,i)=>w.birth(['루아','아린','노을'][i],job))
  return w
}
const restore=w=>World.restore(structuredClone(w.snapshot()))
function day4(sold=0){
  const w=create()
  for(let day=1;day<=3;day++){w.work(growthParty(w));w.advance()}
  for(let i=0;i<sold;i++)w.bargain(i)
  if(w.phase==='merchant')w.bargain(null)
  return w
}

test('chapter entry is read-only and each reward preview matches the real night across sale routes',()=>{
  for(let sold=0;sold<=3;sold++){
    const w=create()
    for(let day=1;day<=6;day++){
      const before=restore(w)
      const html=chapterCard(w)
      assert.deepEqual(w.snapshot(),before.snapshot())
      if(day===2){
        assert.equal(html,'')
        assert.equal(resolveChapter(w,0),false)
      }else{
        assert.match(html,/data-act="explore"/)
        assert.match(html,/data-act="chapter:0"/)
        if(day===1){
          for(const b of w.party)assert.ok(html.includes(b.name))
          assert.equal(html.match(/echo-face/g).length,3)
        }
        if(day===3)assert.ok(html.includes('생명 에너지 +'+terms.price))
        if(day===5)assert.match(html,/data-act="forge"/)
        assert(!resolveChapter(w,7))
        assert(resolveChapter(w,0))
        assert(!resolveChapter(w,0))
        assert(!resolveChapter(restore(w),1))
      }
      w.work(growthParty(w))
      assert.equal(w.phase,'dusk')
      if(day!==2){
        assert.ok(html.includes('생명 에너지 +'+(w.funds-before.funds)))
        if(w.core!==before.core)assert.ok(html.includes('코어 '+before.core+' → '+w.core+'%'))
      }
      w.advance()
      if(day===3){
        for(let i=0;i<sold;i++)w.bargain(i)
        if(w.phase==='merchant')w.bargain(null)
      }
    }
    assert.equal(w.phase,'eve')
    assert.equal(w.sold.length,sold)
    assert.equal(chapterCard(w),'')
  }
})

test('a shared memory, loss and trust change the same DNA decision and combat charge',()=>{
  const w=day4(), hurt=restore(w), friendly=restore(w), solo=day4(3)
  const speaker=w.beings[0]
  assert.equal(speaker.dna.personality,2)
  const unbonded=restore(w)
  unbonded.beings.forEach(b=>b.memories=[])
  hurt.beings[0].memories.push({day:3,event:'loss',companion:2})
  const reconciled=restore(hurt)
  reconciled.beings[0].trust=70
  const before=bond(speaker)
  for(const branch of [w, hurt, unbonded, reconciled])assert(resolveChapter(branch,0))
  assert.equal(w.resolve,12)
  assert.equal(unbonded.resolve,8)
  assert.equal(hurt.resolve,0)
  assert.equal(reconciled.resolve,12)
  assert.equal(bond(speaker),before+15)
  assert(resolveChapter(friendly,1))
  assert.equal(friendly.resolve,0)
  assert(friendly.beings[0].trust>speaker.trust)
  assert.deepEqual(w.dna,hurt.dna)
  assert.deepEqual(restore(w).beings,w.beings)
  const sold=structuredClone(solo.sold)
  const {funds}=solo
  assert(resolveChapter(solo,1))
  assert.equal(solo.funds,funds+3)
  assert.deepEqual(sold,solo.sold)
})

test('escaped names, exhausted core and revisits cannot corrupt chapter progression',()=>{
  const w=day4(1)
  w.beings[0].name='<script>'
  w.core=0
  assert(!chapterCard(w).includes('<script>'))
  w.discoveries.push(1)
  assert(w.travel(1))
  assert.equal(chapterCard(w),'')
  assert(!resolveChapter(w,0))
  assert(w.travel(4))
  assert(resolveChapter(w,1))
  w.work(growthParty(w))
  assert.equal(w.core,0)
  assert.equal(w.phase,'dusk')
})
