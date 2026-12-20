// Default New Game through the entire film, teaser and final signal.
// No fixture, engine mutation, clock manipulation or artificial reading delay.
import {chromium,expect} from '@playwright/test'
import assert from 'node:assert/strict'
const browser=await chromium.launch()
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'no-preference'})
  const errors=[],report={}
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto('http://127.0.0.1:'+(process.env.LIFE_ZERO_PORT||4182)+'/?seed=12')
  const click=id=>page.locator('[data-act="'+id+'"]').click()
  const press=k=>page.keyboard.press(k)
  const point=({x,y})=>[640+(x-480)*1.04,360+(y-473)*1.04]
  await page.locator('.origin-logo').waitFor()
  console.log(await page.locator('script[type=module][src]').first().getAttribute('src'))
  const start=performance.now()
  const stamp=()=>Math.round((performance.now()-start)/100)/10
  await click('start')
  await click('creator:female')
  await expect(page.locator('.opening video')).toBeVisible()
  await page.locator('.birth-left').waitFor()
  report.opening=stamp()
  for(let i=0;i<3;i++)await click('birth')
  await click('chapter:0')
  await expect(page.locator('.map-foe')).toHaveCount(2)
  report.forest=stamp()
  await page.mouse.click(...point({x:270,y:490}))
  await expect.poll(async()=>Number(await page.locator('.action-state').getAttribute('data-x'))).toBeGreaterThan(195)
  const foe=await page.locator('.map-foe').first().evaluate(el=>({x:+el.dataset.x,y:+el.dataset.y-20}))
  await page.mouse.click(...point(foe))
  await expect(page.locator('.action-objective')).toContainText('자동 연격')
  await page.locator('.night-echo').waitFor({timeout:12000})
  report.tutorial=+(stamp()-report.forest).toFixed(1)
  await click('advance')
  await click('chapter:0')
  await click('refuse')
  await click('chapter:0')
  await click('forge')
  await click('gear:blade')
  await click('gear:mail')
  await press('Escape')
  await click('chapter:0')
  await click('advance')
  await click('chapter:0')
  await click('battle')
  await page.locator('.action-boss').waitFor({state:'attached'})
  report.bossStart=stamp()
  const forms=new Set()
  while(stamp()-report.bossStart<100){
    const state=await page.evaluate(()=>{
      const data=q=>document.querySelector(q)?.dataset
      const a=data('.action-state'),b=data('.action-boss'),e=data('.map-foe'),tell=data('.action-tell')
      if(!b||!e||data('.judgment-beat')?.beat==='victory')return
      return {x:+e.x,y:+e.y-90,distance:Math.hypot(e.x-a.x,e.y-a.y),phase:+b.phase,
        until:+tell?.until||0,parry:tell?.blockable==='true',intro:!!data('.judgment-beat'),
        skill:['W','E',...(Number(b.exposed)>0?['Q']:[])].find(k=>data('.skill.ready[data-key='+k+']'))}
    })
    if(!state)break
    if(!forms.size)await page.mouse.click(...point(state))
    forms.add(state.phase)
    await page.mouse.move(...point(state))
    if(state.until&&state.until<=.18){
      await press(state.parry?'d':'Space')
      await page.waitForTimeout(170)
    }else if(!state.intro&&state.skill&&state.distance<190&&(!state.until||state.until>.25)){
      await press(state.skill.toLowerCase())
    }
    await page.waitForTimeout(50)
  }
  await page.locator('.choice-screen').waitFor({timeout:4000})
  report.bossEnd=stamp()
  assert.deepEqual([...forms],[1,2,3])
  report.bossSeconds=+(report.bossEnd-report.bossStart).toFixed(1)
  console.log(report)
  await click('free')
  await page.locator('.cinema[data-ending=rescue]').waitFor()
  await page.locator('[data-movie=ending]').waitFor({timeout:70000})
  report.teaser=stamp()
  await page.locator('[data-act=signal]').waitFor({timeout:15000})
  await click('signal')
  await page.locator('.harvest').waitFor()
  report.total=stamp()
  console.log(report)
  assert.ok(report.bossSeconds>=30&&report.bossSeconds<=60)
  assert.ok(report.opening>=9&&report.total-report.teaser>=8.9)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
