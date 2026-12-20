import { expect, test, type Page } from '@playwright/test'
import { World } from '../src/engine.ts'
import { melody } from '../src/journey.ts'
import { adventureExpeditions } from '../src/expeditions.ts'
const press=(p:Page,key:string)=>p.keyboard.press(key)
const click=(p:Page,id:string)=>p.locator(`[data-act="${id}"]`).click()
const position=(p:Page)=>p.locator('.action-state').evaluate(el=>({x:Number(el.getAttribute('data-x')),y:Number(el.getAttribute('data-y'))}))
const read=(p:Page)=>p.evaluate(()=>JSON.parse(localStorage.getItem('life-zero:first:v1:?seed=12')!))
const shot=(p:Page,id:string)=>p.screenshot({path:test.info().outputPath(id+'.jpg'),quality:92})
async function start(p:Page){
  await p.goto('/?seed=12')
  await click(p,'start')
  await click(p,'creator:female')
  await press(p,'Escape')
  await expect(p.locator('.birth-left')).toBeVisible()
  await shot(p,'first-light')
  for(let i=0;i<3;i++)await click(p,'birth')
  await expect(p.locator('.chapter-card')).toBeVisible()
  await shot(p,'birth-summary')
  await click(p,'explore')
  await expect(p.locator('.action-state')).toBeVisible()
}
async function travel(p:Page,region:number){
  await press(p,'m')
  await click(p,'travel:'+region)
  await expect(p.locator('.action-state')).toHaveAttribute('data-region',String(region))
}
async function investigate(p:Page,x:number,y:number,reply=0){
  await p.mouse.click(640+1.04*(x-480),360+1.04*(y-473),{button:'right'})
  await expect.poll(async()=>{
    const me=await position(p)
    return Math.hypot(me.x-x,me.y-y)
  },{timeout:6500}).toBeLessThan(60)
  await press(p,'f')
  await expect(p.locator('.encounter-dialog')).toBeVisible()
  if(await p.locator('.action-state').getAttribute('data-region')==='3'){
    const before=await p.locator('.action-state').getAttribute('data-clock')
    await press(p,'q')
    await press(p,'w')
    await press(p,'e')
    await p.mouse.click(85,370)
    await expect(p.locator('.encounter-dialog')).toBeVisible()
    await expect(p.locator('.action-state')).toHaveAttribute('data-clock',before!)
  }
  await click(p,'reply:'+reply)
}
async function visit(p:Page,day:number,node:number,reply=0){
  const room=adventureExpeditions[day-1].rooms[0],point=room.nodes[node]
  await investigate(p,point.x,point.y+room.y,reply)
}
async function rest(p:Page){
  if(!await p.locator('.firelight').count())await press(p,'t')
  await click(p,'work')
  await expect(p.locator('.night-echo')).toBeVisible()
  await press(p,'f')
}

test('open routes · tree first, travel back after reload, alternate song, solo ruins and escape',async({page:p})=>{
  test.setTimeout(115000)
  const errors:string[]=[]
  p.on('pageerror',e=>errors.push(e.message))
  await start(p)
  await visit(p,1,1)
  await visit(p,1,2)
  await expect(p.locator('.camp-now')).toBeVisible()
  await click(p,'camp')
  await click(p,'close')
  await expect(p.locator('.map-node')).toHaveCount(1)
  await rest(p)
  await expect(p.locator('.action-state')).toHaveAttribute('data-region','2')
  const order=melody(World.restore(await read(p)))
  await visit(p,2,order[0])
  const firstPos=await position(p)
  await travel(p,1)
  await expect(p.locator('.map-node')).toHaveCount(0)
  await investigate(p,515,319)
  expect((await read(p)).state.echoes).toEqual([1])
  await p.reload()
  await click(p,'continue')
  await expect(p.locator('.action-state')).toHaveAttribute('data-region','1')
  await press(p,'m')
  await expect(p.locator('[data-act^="travel:"]')).toHaveCount(2)
  await shot(p,'return')
  await click(p,'travel:2')
  await expect(p.locator('.map-node')).toHaveCount(2)
  expect(await position(p)).toEqual(firstPos)
  await visit(p,2,order[2],1)
  await rest(p)
  await visit(p,3,1)
  await rest(p)
  for(let i=0;i<3;i++){await click(p,'offer:'+i);await click(p,'sell')}
  await expect(p.locator('.actor-card')).toHaveCount(0)
  await visit(p,4,2)
  await visit(p,4,1)
  await rest(p)
  await visit(p,5,1)
  await rest(p)
  await visit(p,6,1)
  await press(p,'m')
  await shot(p,'all-regions')
  await click(p,'travel:5')
  await expect(p.locator('.map-foe')).toHaveCount(0)
  await travel(p,6)
  await rest(p)
  expect((await read(p)).state.awakened).toBe(false)
  await press(p,'f')
  await expect(p.locator('.map-sold')).toHaveCount(3)
  expect(errors).toEqual([])
})

test('mouse preset · animated camera and scaling, no direction keys, held path with skills',async({page:p})=>{
  await p.emulateMedia({reducedMotion:'no-preference'})
  await p.setViewportSize({width:1440,height:900})
  await start(p)
  await p.keyboard.down('ArrowRight')
  await p.waitForTimeout(480)
  await p.keyboard.up('ArrowRight')
  expect(await position(p)).toEqual({x:112,y:518})
  // Invert the settled camera projection independently of Phaser.
  for(const [width,height,x,y] of [[1440,900,832,424],[1080,720,320,400],[1536,760,603,605]]){
    await p.setViewportSize({width,height})
    await p.waitForTimeout(1100)
    const at=await position(p)
    const cx=480+Math.max(-20,Math.min(20,(at.x-480)*.055))
    const cy=473+Math.max(-12,Math.min(12,(at.y-485)*.056))
    const scale=Math.min(width/1600,height/900)
    await p.mouse.click(width/2+(x-cx)*scale*1.3,height/2+(y-cy)*scale*1.3)
    await expect.poll(async()=>{
      const me=await position(p)
      return Math.hypot(me.x-x,me.y-y)
    },{timeout:5800}).toBeLessThan(3)
  }
  await press(p,'n')
  await expect(p.locator('.action-map')).toBeVisible()
  await p.mouse.move(440,423)
  await p.mouse.down({button:'right'})
  try{
    await press(p,'e')
    await expect.poll(async()=>Number(await p.locator('.action-state').getAttribute('data-dna'))).toBeGreaterThan(1)
    await shot(p,'resonance')
    await expect.poll(async()=>(await position(p)).x).toBeLessThan(325)
  }finally{await p.mouse.up({button:'right'})}
  await press(p,'s')
  await shot(p,'survey')
})

test('two stars · summon holds first plate after reload, recall releases it, optional reward persists',async({page:p})=>{
  const w=new World(12,true)
  w.start()
  for(const name of ['루아','아린','노을'])w.birth(name,'farmer')
  for(let i=0;i<3;i++){w.work([]);w.advance()}
  w.bargain(null)
  await p.goto('/?seed=12')
  await p.evaluate(save=>localStorage.setItem('life-zero:first:v1:?seed=12',JSON.stringify(save)),w.snapshot())
  await p.reload()
  await click(p,'continue')
  const prompt=p.locator('.action-interact')
  const seal=p.locator('.action-objective')
  await p.mouse.click(640+1.04*(236-480),360+1.04*(687-473),{button:'right'})
  await expect(prompt).toContainText('잠긴 별자리')
  await press(p,'f')
  await expect(seal).toContainText('두 번째 별')
  await press(p,'a')
  await expect(seal).not.toContainText('두 번째 별')
  const scout=w.beings.findIndex(b=>[2,3].includes(b.dna.personality))
  const slot=Math.max(0,scout)
  await press(p,String(slot+1))
  await press(p,'f')
  await expect(seal).toContainText(w.beings[slot].name)
  await p.reload()
  await click(p,'continue')
  await expect(seal).toContainText('두 번째 별')
  await expect(p.locator('.actor-card').filter({hasText:'별 지키기'})).toHaveCount(1)
  await shot(p,'seal')
  const [x,y]=scout>=0?[344,372]:[812,648]
  await p.mouse.click(640+1.04*(x-480),360+1.04*(y-473),{button:'right'})
  await expect(prompt).toContainText('두 별 잇기')
  await press(p,'f')
  await click(p,'reply:0')
  expect((await read(p)).state.echoes).toEqual([4])
  await expect(p.locator('.map-node')).toHaveCount(3)
})

test('repeating an unavailable skill cannot starve a held basic combo',async({page:p})=>{
  await start(p)
  await p.mouse.move(530,408)
  await press(p,'e')
  const hud=p.locator('.action-state')
  await expect.poll(async()=>Number(await hud.getAttribute('data-dna'))).toBeGreaterThan(2)
  await p.keyboard.down('q')
  let chain=false
  try{
    for(let i=0;i<22&&!chain;i++){
      await press(p,'e')
      await p.waitForTimeout(72)
      chain=await hud.getAttribute('data-combo')==='3'
    }
  }finally{await p.keyboard.up('q')}
  expect(chain).toBe(true)
})
