// Stopwatch from New Game through unskipped credits. No storage injection,
// clock controls or arbitrary reading delays. This is a lower bound, not a human time.
import { chromium, expect } from '@playwright/test'
import assert from 'node:assert/strict'
const browser=await chromium.launch()
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'no-preference'})
  const before=!!process.env.LIFE_ZERO_BEFORE
  const report={},errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto('http://127.0.0.1:'+(process.env.LIFE_ZERO_PORT||4182)+'/?seed=12')
  const click=id=>page.locator('[data-act="'+id+'"]').click()
  const press=k=>page.keyboard.press(k)
  const move=(x,y)=>page.mouse.click(640+1.04*(x-480),360+1.04*(y-473),{button:'right'})
  const visit=async(x,y,label,reply=0)=>{
    await move(x,y)
    await expect(page.locator('.action-interact')).toContainText(label,{timeout:7500})
    await press('f')
    await click('reply:'+reply)
  }
  const state=page.locator('.action-state')
  const stamp=()=>Math.round((performance.now()-start)/100)/10
  await page.locator('.origin-logo').waitFor()
  console.log(await page.locator('script[type=module][src]').first().getAttribute('src'))
  const start=performance.now()
  await click('start')
  await click('creator:female')
  await page.locator('.birth-left').waitFor({timeout:45000})
  for(let i=0;i<3;i++)await click('birth')
  await state.waitFor()
  report.startField=stamp()
  for(let day=1;day<=6;day++){
    await expect(state).toHaveAttribute('data-region',String(day))
    if(day===1){
      await visit(320,400,'첫 샘')
      if(before)await visit(603,605,'이름나무')
    }
    if(day===2){
      const first=(await page.locator('.action-objective').innerText()).includes('잎맥  ›')||(await page.locator('.action-objective').innerText()).startsWith('숲의 노래　잎맥')
      if(before&&first)await visit(498,627,'빗방울',1)
      else if(before)await visit(225,355,'풀잎',1)
      else{
        await move(225,355)
        await expect(page.locator('.action-interact')).toContainText('풀잎')
        await press('f')
        await page.getByRole('button',{name:/화음으로|새들에게|합주/}).first().click()
      }
    }
    if(day===3)await visit(758,433,'여행 상인')
    if(day===4){
      if(before){
        await visit(621,646,'그림자 문')
        await visit(805,366,'태양 문')
      }else await visit(260,500,'기억의 비문',1)
    }
    if(day===5)await visit(815,595,'벼랑길')
    if(day===6)await visit(802,402,'심판의 문')
    if(!await page.locator('.firelight').count())await press('t')
    await click('work')
    await page.locator('.night-echo').waitFor()
    await press('f')
    if(day===3)await click('refuse')
    report['day'+day]=stamp()
    console.log(day,stamp())
  }
  await click('forge')
  await click('gear:blade')
  const mail=page.locator('[data-act="gear:mail"]')
  while(await mail.isEnabled())await mail.click()
  await press('Escape')
  await click('battle')
  await page.locator('.action-boss').waitFor({state:'attached'})
  report.bossStart=stamp()
  const forms=new Set()
  while(stamp()-report.bossStart<360){
    const b=await page.evaluate(()=>{
      const data=q=>document.querySelector(q)?.dataset
      const actor=data('.action-state'),enemy=data('.map-foe'),boss=data('.action-boss'),tell=data('.action-tell')
      if(!boss||!enemy)return
      const point=q=>[640+1.04*(q.x-480),360+1.04*(q.y-473)]
      return {xy:point(enemy),distance:Math.hypot(enemy.x-actor.x,enemy.y-actor.y),form:+boss.phase,open:+boss.exposed,
        tell:+tell?.until||0,parry:tell?.blockable==='true',ultimate:!!data('.skill.ready[data-key=R]'),
        extra:data('.map-foe+.map-foe')&&point(data('.map-foe+.map-foe'))}
    })
    if(!b)break
    forms.add(b.form)
    if(b.distance>125)await page.mouse.click(...b.xy,{button:'right'})
    else await page.mouse.move(...b.xy)
    if(b.tell&&b.tell<=.19){
      await press(b.parry?'d':'Space')
      await page.waitForTimeout(170)
    }else if(b.open>0){
      if(b.ultimate)await press('r')
      else await page.mouse.click(...b.xy)
    }else if(!b.tell&&b.extra)await page.mouse.click(...b.extra)
    await page.waitForTimeout(50)
  }
  await page.locator('.choice-screen').waitFor({timeout:4000})
  report.bossEnd=stamp()
  assert.deepEqual([...forms],[1,2,3])
  const bossSeconds=Number((report.bossEnd-report.bossStart).toFixed(1))
  if(!before)assert.ok(bossSeconds>=45&&bossSeconds<=75,'boss time '+bossSeconds)
  await click('free')
  await page.locator('.cinema[data-ending=rescue]').waitFor()
  await page.locator('[data-act=signal]').waitFor({timeout:72000})
  report.end=stamp()
  await click('signal')
  await page.locator('.harvest').waitFor()
  assert.deepEqual(errors,[])
  console.log({...report,bossSeconds})
}finally{await browser.close()}
