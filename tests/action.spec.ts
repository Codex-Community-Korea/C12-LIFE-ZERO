import { test, expect, type Page } from '@playwright/test'

const action = (page: Page) => page.locator('.action-state')
const dialog = (page: Page) => page.getByRole('dialog')
type Point = {x:number;y:number}

async function position(page:Page):Promise<Point> {
  return action(page).evaluate(el=>({
    x:Number((el as HTMLElement).dataset.x),
    y:Number((el as HTMLElement).dataset.y),
  }))
}

async function holdUntil(page:Page,key:string,check:()=>Promise<boolean>){
  await page.keyboard.down(key)
  try {
    await expect.poll(check,{intervals:[35,50,70],timeout:4500}).toBe(true)
  }finally{
    await page.keyboard.up(key)
  }
}

async function canvasAim(page:Page,world:Point){
  const box=await page.locator('#world canvas').boundingBox()
  if(!box)throw Error('Phaser canvas is unavailable')
  const focus=Math.max(508,(await position(page)).x+145)
  const x=(world.x-focus)*1.22+800
  const y=(world.y-473)*1.22+450
  return {x:box.x+x*box.width/1600,y:box.y+y*box.height/900}
}

test('action mode accepts real input and opens a sealed passage',async({page})=>{
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto('/?seed=12&mode=legacy')
  await page.locator('[data-act="start"]').click()
  for(let i=0;i<3;i++){
    await expect(page.locator('.birth-left .kicker')).toContainText(`${i+1} / 3`)
    await page.locator('[data-act="birth"]').click()
  }
  expect(errors).toEqual([])
  await expect(page.getByRole('heading',{name:'새벽의 뜰'})).toBeVisible()
  await expect(action(page)).toHaveAttribute('data-room','0')

  await page.keyboard.press('f')
  await expect(dialog(page).getByRole('heading',{name:'별빛 대장간'})).toBeVisible()
  await expect(dialog(page).getByText('오늘의 활동 담당')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)

  await page.keyboard.press('2')
  await expect(action(page)).toHaveAttribute('data-active','1')
  await page.keyboard.press('Tab')
  await expect(dialog(page)).toBeVisible()
  await expect(dialog(page).getByRole('heading',{name:'아린'})).toBeVisible()
  await expect(dialog(page).locator('canvas.helix')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.keyboard.press('1')
  await expect(action(page)).toHaveAttribute('data-active','0')

  const first=await position(page)
  await holdUntil(page,'ArrowRight',async()=>((await position(page)).x-first.x)>52)
  await page.keyboard.press('Escape')
  await expect(dialog(page).getByRole('heading',{name:'일시정지'})).toBeVisible()
  const paused=await position(page)
  await page.keyboard.down('d')
  try {
    await page.waitForTimeout(300)
    expect(await position(page)).toEqual(paused)
  }finally{
    await page.keyboard.up('d')
  }
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)

  const target=await canvasAim(page,{x:490,y:478})
  await page.mouse.move(target.x,target.y)
  await page.mouse.down({button:'right'})
  await expect(action(page)).toHaveAttribute('data-guard','true')
  await page.mouse.up({button:'right'})
  await expect(action(page)).toHaveAttribute('data-guard','false')
  await page.keyboard.press('Space')
  await expect(action(page)).toHaveAttribute('data-dash','true')
  await expect(action(page)).toHaveAttribute('data-dash','false')

  await holdUntil(page,'d',async()=>((await position(page)).x)>=359)
  const scout=await page.locator('.map-foe').first().evaluate(el=>({
    x:Number(el.getAttribute('data-x')),
    y:Number(el.getAttribute('data-y')),
  }))
  const aim=await canvasAim(page,scout)
  await page.mouse.move(aim.x,aim.y)
  await page.keyboard.press('q')
  await expect(page.locator('.action-skills [data-key="Q"]')).not.toHaveClass(/ready/)
  await page.mouse.down()
  try {
    await expect(page.locator('.action-objective')).toContainText('봉인석 0 / 1',{timeout:4500})
  }finally{
    await page.mouse.up()
  }
  await page.screenshot({path:'test-results/screens/action-cleared.png'})

  await holdUntil(page,'d',async()=>((await position(page)).x)>=375)
  await holdUntil(page,'w',async()=>((await position(page)).y)<=355)
  await holdUntil(page,'d',async()=>((await position(page)).x)>=732)
  await holdUntil(page,'s',async()=>((await position(page)).y)>=506)
  await expect(page.locator('.action-interact')).toContainText('봉인석 밝히기')
  await page.keyboard.press('f')
  await expect(page.locator('.action-message')).toContainText('텅 빈 뜰에 첫 불이 켜졌다.')
  await holdUntil(page,'d',async()=>(await action(page).getAttribute('data-room'))==='1')
  await expect(page.locator('.action-objective')).toContainText('바람 목책')
  await page.reload()
  await expect(action(page)).toHaveAttribute('data-room','1')
  await expect(page.locator('.action-objective')).toContainText('바람 목책')
  expect(errors).toEqual([])
})
