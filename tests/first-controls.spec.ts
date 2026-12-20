import { test, expect, type Page } from '@playwright/test'
import { createHash } from 'node:crypto'

test.use({ reducedMotion: 'reduce' })
const state=(p:Page)=>p.locator('.action-state')
const act=(p:Page,id:string)=>p.locator(`[data-act="${id}"]`)
const poll={intervals:[25,45,60],timeout:7000}
const position=(p:Page)=>state(p).evaluate(el=>({
  x:Number(el.getAttribute('data-x')), y:Number(el.getAttribute('data-y'))
}))
const clock=async(p:Page)=>Number(await state(p).getAttribute('data-clock'))
async function elapse(p:Page,seconds:number){
  const start=await clock(p)
  await expect.poll(()=>clock(p),poll).toBeGreaterThan(start+seconds)
}
async function start(p:Page){
  await act(p,'start').click()
  await act(p,'creator:male').click()
  await expect(p.locator('.cinema.opening')).toBeVisible()
  await p.keyboard.press('Escape')
  for(let i=1;i<=3;i++){
    await expect(p.locator('.birth-left .kicker')).toContainText(i+' / 3')
    await act(p,'birth').click()
  }
  await expect(p.locator('.chapter-card .echo-face')).toHaveCount(3)
  await act(p,'explore').click()
  await expect(state(p)).toHaveAttribute('data-creator','male')
  await expect(p.locator('.actor-card')).toHaveCount(3)
  await elapse(p,.1)
}
async function target(p:Page,x:number,y:number){
  const box=await p.locator('#world canvas').boundingBox()
  if(!box)throw Error('Missing field')
  await p.mouse.move(box.x+box.width*(.5+(x-480)*1.30/1600),box.y+box.height*(.5+(y-473)*1.30/900))
}
async function right(p:Page,x:number,y:number){
  await target(p,x,y)
  await p.mouse.down({button:'right'})
  await p.mouse.up({button:'right'})
}
async function arrive(p:Page,x:number,y:number){
  await expect.poll(async()=>{
    const hero=await position(p)
    return Math.hypot(hero.x-x,hero.y-y)
  },poll).toBeLessThan(4)
}

test('Creator navigates around a rock, follows a held pointer, stops, recalls and resumes from title',async({page},info)=>{
  await page.goto('/?seed=89')
  await start(page)
  const initial=await position(page)
  // Direct line to the far side crosses the central rock. Observe the actual route.
  await right(page,632,498)
  let detour=0
  await expect.poll(async()=>{
    const {x,y}=await position(page)
    if(x>398&&x<530)detour=Math.max(detour,Math.abs(y-490))
    return x
  },poll).toBeGreaterThan(626)
  await arrive(page,632,498)
  expect(detour).toBeGreaterThan(54)
  await target(page,825,459)
  await page.mouse.down({button:'right'})
  try{
    await expect.poll(async()=>(await position(page)).x,poll).toBeGreaterThan(708)
    await target(page,314,390)
    await expect.poll(async()=>(await position(page)).x,poll).toBeLessThan(644)
    await page.keyboard.press('s')
  }finally{await page.mouse.up({button:'right'})}
  await elapse(page,.12)
  const stopped=await position(page)
  await elapse(page,.3)
  expect(await position(page)).toEqual(stopped)
  expect(stopped.x).toBeGreaterThan(initial.x+300)
  await page.keyboard.press('a')
  await expect(page.locator('.actor-card').filter({hasText:'재집결'})).toHaveCount(3)
  await expect.poll(async()=>page.locator('.actor-card').evaluateAll((cards,hero)=>
    Math.max(...cards.map(card=>Math.hypot(Number(card.getAttribute('data-x'))-hero.x,Number(card.getAttribute('data-y'))-hero.y))),stopped),poll).toBeLessThan(174)
  await page.keyboard.press('3')
  await expect(state(page)).toHaveAttribute('data-active','2')
  expect(await position(page)).toEqual(stopped)
  await right(page,320,400)
  await arrive(page,320,400)
  await page.keyboard.press('f')
  await expect(page.locator('.encounter-dialog')).toBeVisible()
  await act(page,'reply:0').click()
  await expect(page.locator('.action-objective')).toContainText('이름나무')
  await page.screenshot({path:info.outputPath('first-sanctuary.jpg'),quality:90})
  await page.reload()
  await act(page,'continue').click()
  await expect(state(page)).toHaveAttribute('data-active','2')
  await arrive(page,320,400)
  await expect(page.locator('.action-objective')).toContainText('이름나무')
})

test('HUD isolates pointer events, DNA and inventory pause play, Q combo, W E D and Space respond while C and R stay inactive',async({page})=>{
  await page.goto('/?seed=297')
  await start(page)
  const before=await position(page)
  const banner=page.locator('.action-location')
  const label=await banner.boundingBox()
  if(!label)throw Error('Missing location')
  for(const button of ['left','right'] as const){
    await page.mouse.click(label.x+20,label.y+20,{button})
  }
  await elapse(page,.14)
  expect.soft(await position(page)).toEqual(before)
  expect.soft(await state(page).getAttribute('data-combo')).toBe('0')
  await page.keyboard.press('Control+i')
  await page.keyboard.press('Meta+m')
  await expect(page.getByRole('dialog')).toHaveCount(0,{timeout:800})
  const status=await page.locator('.action-vitals').boundingBox()
  if(!status)throw Error('Missing vitals')
  await page.mouse.click(status.x+20,status.y+20,{button:'right'})
  await act(page,'switch:1').click()
  await elapse(page,.22)
  await expect(state(page)).toHaveAttribute('data-active','1')
  await expect(state(page)).toHaveAttribute('data-combo','0')
  expect(await position(page)).toEqual(before)
  for(const [key,selector] of [['Tab','.gene-portrait'],['i','[data-act="gear:mail"]'],['m','.adventure-map']]){
    await page.keyboard.press(key)
    await expect(page.locator(selector)).toBeVisible()
    const paused=await clock(page)
    await page.keyboard.press('q')
    await page.keyboard.press('Space')
    expect(await clock(page)).toBe(paused)
    await page.keyboard.press(key)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(await position(page)).toEqual(before)
  }
  await target(page,360,518)
  await page.keyboard.down('q')
  try{
    // The third swing lasts 350 ms, shorter than Playwright's default 500 ms retry.
    await expect.poll(()=>state(page).getAttribute('data-combo'),poll).toBe('3')
  }finally{await page.keyboard.up('q')}
  await elapse(page,.3)
  await page.keyboard.press('w')
  await expect.poll(async()=>(await position(page)).x,poll).toBeGreaterThan(before.x+42)
  await elapse(page,.28)
  await page.keyboard.press('e')
  await expect.poll(async()=>Number(await state(page).getAttribute('data-dna')),poll).toBeGreaterThan(1)
  await elapse(page,.36)
  await page.keyboard.press('c')
  await page.keyboard.press('r')
  await elapse(page,.24)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeVisible()
  // Skills are only shown in a fight. Verify the saved cooldowns without modifying the game.
  const skills=await page.evaluate(()=>{
    const save=JSON.parse(localStorage.getItem('life-zero:first:v1:?seed=297')!)
    return save.state.fieldSave.simulation.bodies.find((b:{slot:number})=>b.slot===-1).skills
  })
  for(const name of ['q','dna'])expect(skills[name]).toBeGreaterThan(0)
  for(const name of ['e','r'])expect(skills[name]).toBeLessThanOrEqual(0)
  await page.keyboard.press('Escape')
  await page.keyboard.down('d')
  try{await expect(state(page)).toHaveAttribute('data-guard','true')}
  finally{await page.keyboard.up('d')}
  await expect(state(page)).toHaveAttribute('data-guard','false')
  const startDash=await position(page)
  await target(page,320,400)
  await page.keyboard.press('Space')
  await expect.poll(async()=>(await position(page)).y,poll).toBeLessThan(startDash.y-55)
  expect((await position(page)).x).toBeGreaterThan(startDash.x+50)
})

test('WASD preset persists, keeps the Creator outside the rock and remaps resonance to K',async({page})=>{
  await page.goto('/?seed=75')
  await act(page,'settings').click()
  await act(page,'preset:wasd').click()
  await expect(act(page,'preset:wasd')).toHaveAttribute('aria-pressed','true')
  await page.keyboard.press('Escape')
  await page.reload()
  await start(page)
  await expect(page.locator('.action-objective')).toContainText('WASD')
  await page.keyboard.down('d')
  try{
    await expect.poll(async()=>(await position(page)).x,poll).toBeGreaterThan(374)
    await elapse(page,.55)
    const {x,y}=await position(page)
    expect(y).toBe(518)
    expect(x).toBeLessThan(395)
    expect(Math.hypot(x-462,y-490)).toBeGreaterThanOrEqual(75)
  }finally{await page.keyboard.up('d')}
  await page.keyboard.down('a')
  try{await elapse(page,.33)}finally{await page.keyboard.up('a')}
  await page.keyboard.down('w')
  try{await elapse(page,.35)}finally{await page.keyboard.up('w')}
  expect((await position(page)).y).toBeLessThan(465)
  await expect(state(page)).toHaveAttribute('data-dna','0.00')
  await page.keyboard.press('k')
  await expect.poll(async()=>Number(await state(page).getAttribute('data-dna')),poll).toBeGreaterThan(1)
})

async function portraits(page:Page){
  await page.keyboard.press('Tab')
  const faces=[]
  for(let i=0;i<3;i++){
    await act(page,'gene:'+i).click()
    await page.keyboard.press('v')
    await expect(page.locator('.gene-id code')).toBeVisible()
    const id=(await page.locator('.gene-id code').innerText()).trim()
    expect(id).toMatch(/^[0-9a-f]{8}-[012]$/)
    const species=await page.locator('.gene-look').getAttribute('data-species')
    const image=await page.locator('.gene-portrait').evaluate((c:HTMLCanvasElement)=>{
      const pixels=c.getContext('2d')!.getImageData(0,0,c.width,c.height).data
      if(!pixels.some((value,n)=>n%4===3&&value>80))throw Error('Blank birth portrait')
      return c.toDataURL()
    })
    faces.push({id,species,digest:createHash('sha256').update(image).digest('hex')})
  }
  await page.keyboard.press('Escape')
  return faces
}

test('three genuine New Games produce new birth portraits while Continue restores each pixel and identity',async({page})=>{
  const games=[]
  for(let i=0;i<3;i++){
    await page.goto('/')
    await start(page)
    const faces=await portraits(page)
    expect(new Set(faces.map(f=>f.species)).size).toBe(3)
    expect(new Set(faces.map(f=>f.digest)).size).toBe(3)
    games.push(faces)
    await page.reload()
    await act(page,'continue').click()
    await expect(state(page)).toBeVisible()
    expect(await portraits(page)).toEqual(faces)
  }
  expect(new Set(games.map(faces=>faces[0].id)).size).toBe(3)
  expect(new Set(games.map(faces=>faces.map(f=>f.digest).join(','))).size).toBe(3)
  console.log('Distinct rendered birth portraits in 3 worlds:',new Set(games.flat().map(f=>f.digest)).size)
})

test('one ground click allows in-range defense but never pursues the next monster',async({page})=>{
  await page.goto('/?seed=12')
  await act(page,'start').click()
  await act(page,'creator:female').click()
  await page.locator('[data-movie-skip]').click()
  for(let i=0;i<3;i++)await act(page,'birth').click()
  await act(page,'chapter:0').click()
  await expect(page.locator('.map-foe')).toHaveCount(2)
  await page.mouse.click(640+1.04*(320-480),360+1.04*(630-473))
  await arrive(page,320,630)
  await expect.poll(()=>state(page).getAttribute('data-combo'),poll).not.toBe('0')
  await expect.poll(()=>page.locator('.map-foe').count(),poll).toBe(1)
  await elapse(page,.5)
  expect(await position(page)).toEqual({x:320,y:630})
  await expect(page.locator('.action-objective')).not.toContainText('자동 연격 중')
})
