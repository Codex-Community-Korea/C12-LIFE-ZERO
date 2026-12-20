// Continue the two actual day-four playthroughs captured by dna-proof.mjs.
// Only the original checkpoints are injected. No actor, stats or enemy edits.
import { chromium,expect } from '@playwright/test'
import assert from 'node:assert/strict'
import { readFile,writeFile,mkdir } from 'node:fs/promises'
import { World,inspect,stage } from '../src/engine.ts'
import { companionInstinct } from '../src/companion.ts'
import { creatorBeing } from '../src/combat-values.ts'
const port=Number(process.env.LIFE_ZERO_PORT)||4182
const out=process.env.COMBAT_OUT||'test-results/combat-proof'
await mkdir(out,{recursive:true})
const browser=await chromium.launch()
const comparison={}
async function play(label){
  const save=JSON.parse(await readFile('test-results/dna-proof/'+label+'.json','utf8'))
  assert.equal(save.state.day,4)
  assert.equal(save.state.adventure,true)
  const seed=save.state.seed
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'})
  page.setDefaultTimeout(8500)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const key='life-zero:first:v1:?seed='+seed
  const read=async()=>World.restore(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key))
  const act=id=>page.locator('[data-act="'+id+'"]')
  await page.clock.install()
  await page.goto('http://127.0.0.1:'+port+'/?seed='+seed)
  await page.evaluate(({key,save})=>localStorage.setItem(key,JSON.stringify(save)),{key,save})
  await page.reload()
  await act('continue').click()
  const move=(x,y)=>page.mouse.click(640+1.04*(x-480),360+1.04*(y-473),{button:'right'})
  await page.locator('.action-state').waitFor()
  assert.deepEqual((await read()).beings,World.restore(save).beings)
  for(const [x,y,title] of [[621,646,'그림자 문'],[805,366,'태양 문']]){
    await move(x,y)
    await expect(page.locator('.action-interact')).toContainText(title)
    await page.keyboard.press('f')
    await page.getByRole('button',{name:/손자국에 기억/}).click()
  }
  await act('rest').click()
  await act('advance').waitFor()
  await page.clock.pauseAt(new Date(Date.now()+150))
  await page.keyboard.press('f')
  await page.clock.runFor(64)
  await expect(page.locator('.action-state')).toHaveAttribute('data-region','5')
  const w=await read()
  const b=w.beings[0],instinct=companionInstinct(b,creatorBeing(w))
  const trace=[]
  await move(320,465)
  for(let n=1;n<=18;n++){
    await page.clock.runFor(144)
    const row=await page.evaluate(()=>{
      const actor=document.querySelector('[data-act="switch:0"]')
      const state=document.querySelector('.action-state')
      return {time:+state.dataset.clock,creator:[+state.dataset.x,+state.dataset.y],companion:[+actor.dataset.x,+actor.dataset.y],
        behavior:actor.querySelector('small').innerText,health:document.querySelector('.action-vitals span').innerText}
    })
    trace.push(row)
    if(n===9||n===16)await page.screenshot({path:out+'/'+label+'-'+n+'.jpg',quality:94})
  }
  await page.keyboard.press('Escape')
  const after=await read()
  const sim=after.fieldSave.simulation
  assert.deepEqual(after.beings[0].dna,b.dna)
  const state=sim.bodies.find(x=>x.slot===0)
  assert.deepEqual(errors,[])
  comparison[label]={seed,name:b.name,dna:b.dna,stage:stage(b),mind:inspect(b),
    tactics:{grief:instinct.grief,protective:instinct.protective,attuned:instinct.attuned,leash:instinct.leash},
    trace,remainingEnemyHP:sim.extras.map(e=>e.hp),attackCooldown:state.cooldown}
  console.log(label,trace.map(r=>[r.time,r.behavior]),comparison[label].remainingEnemyHP)
  await page.close()
}
try{
  for(const name of ['paired','alone'])await play(name)
  const {paired,alone}=comparison
  assert.deepEqual(paired.dna,alone.dna)
  assert(paired.trace.some(f=>f.behavior.includes('엄호')))
  assert(!alone.trace.some(f=>f.behavior.includes('엄호')))
  assert(paired.attackCooldown>0&&alone.attackCooldown>0)
  assert(paired.remainingEnemyHP[0]<alone.remainingEnemyHP[0])
  await writeFile(out+'/combat.json',JSON.stringify({
    method:'Chromium default adventure. Continue unedited day 4 snapshots from dna-proof. Both open shadow and sun by hand, rest without training. Day 5 timed with Playwright clock. One right click at (320,465), no player attacks. Team damage, not isolated damage.',...comparison
  },null,2)+'\n')
}finally{await browser.close()}
