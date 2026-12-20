import assert from 'node:assert/strict'
import {birth,work,merchant,combat,ending,response,inspect} from './engine.ts'
const start=seed=>birth(seed,['warrior','farmer','miner'].map((job,i)=>({name:'별'+i,job})))
const turns=(s,...moves)=>moves.reduce(work,s)
const original=start(12)
assert.deepEqual(original,start(12))
assert.throws(()=>work(original,[0,0]))
assert.throws(()=>work(original,[0,1,2]))
assert.throws(()=>merchant(original,1))
const outcomes=new Set()
let example
for(let seed=0;seed<1000;seed++){
 const r=start(seed)
 const prep=turns(r,[0,1],[1,2],[0,2])
 assert.throws(()=>work(prep,[1]))
 assert.throws(()=>merchant(prep,0))
 const keep=merchant(prep,null)
 const full=turns(keep,[0,1],[1,2],[0,2])
 assert.equal(ending(full,'free'),'rescue')
 assert.equal(ending(full,'control'),'control')
 assert.throws(()=>work(full,[0]))
 assert.equal(ending(turns(keep,[0],[0],[0]),'free'),'free')
 for(const target of [1,2]){
  const other=3-target
  const results=[]
  for(const visits of [0,2,3]){
   const p=turns(r,...[0,1,2].map(i=>[0,i<visits?target:other]))
   const sale=merchant(p,target)
   assert.throws(()=>merchant(sale,null))
   assert.throws(()=>work(sale,[target]))
   const end=turns(sale,[0,other],[0,other],[0,other])
   assert.equal(ending(end,'free'),'free')
   const b=end.team[target], event=combat(end).encounter
   assert.equal(event.kind,response(b).kind)
   assert.deepEqual(b.dna,r.team[target].dna)
   outcomes.add(event.kind)
   results.push([inspect(b).id,b.trust,b.bond,event.kind])
  }
  if(new Set(results.map(x=>x[3])).size===3)example??=results
 }
 assert.equal(r.turn,0)
}
assert.equal(outcomes.size,3)
assert.ok(example)
console.log('PASS: 1000 seeds, 6000 sales, all 3 reactions, ending gates, invalid actions. Same DNA:',example)
