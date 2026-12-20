import { expect, test, type Page } from '@playwright/test'

const state = (page:Page) => page.locator('.action-state')
const coordinate = async (page:Page, axis:'x'|'y') => Number(await state(page).getAttribute('data-'+axis))

async function walk(page:Page, key:string, axis:'x'|'y', arrived:(value:number)=>boolean) {
  await page.keyboard.down(key)
  try {
    await expect.poll(async()=>arrived(await coordinate(page,axis)),{intervals:[25,35,50]}).toBe(true)
  } finally {
    await page.keyboard.up(key)
  }
}

test('keyboard combat parries a real attack and opens a passage without clicking',async({page})=>{
  const errors:string[]=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.clock.install()
  await page.goto('/?seed=12&mode=legacy')
  const start=page.locator('[data-act="start"]')
  await start.focus()
  await page.keyboard.press('Enter')
  for(let i=0;i<3;i++){
    await expect(page.locator('.birth-left .kicker')).toContainText(`${i+1} / 3`)
    await page.keyboard.press('Enter')
  }
  await expect(state(page)).toHaveAttribute('data-room','0')

  await page.keyboard.press('e')
  await expect(page.getByRole('dialog').getByRole('heading',{name:'별빛 대장간'})).toBeVisible()
  await page.keyboard.press('Escape')
  await page.keyboard.press('2')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('dialog').getByRole('heading',{name:'아린'})).toBeVisible()
  await page.keyboard.press('Escape')
  await page.keyboard.press('1')
  await expect(state(page)).toHaveAttribute('data-active','0')

  await page.keyboard.down('j')
  try {
    await expect(state(page)).toHaveAttribute('data-combo','1')
    await expect(state(page)).toHaveAttribute('data-combo','2')
  } finally {
    await page.keyboard.up('j')
  }

  await walk(page,'d','x',x=>x>=283)
  await page.keyboard.down('w')
  try {
    // The open path would take the actor above y=450 in this time. The
    // boulder at (300,437) leaves the actor south of its collision radius.
    await expect.poll(()=>coordinate(page,'y')).toBeLessThan(530)
    await page.waitForTimeout(490)
    expect(await coordinate(page,'y')).toBeGreaterThan(479)
  } finally {
    await page.keyboard.up('w')
  }
  await walk(page,'d','x',x=>x>=382)
  const stalker=page.locator('.map-foe').first()
  await expect(stalker).toBeVisible()

  // Wait for the final fraction of an enemy's actual windup. Reading the
  // rendered indicator keeps the press aligned with the simulation clock
  // without replacing the countdown or invoking in-game functions.
  // Advance frame by frame across the parry window. On a busy CI worker
  // the browser can otherwise run an entire windup between two IPC calls.
  await page.clock.pauseAt(new Date(Date.now()+80))
  let remaining=0
  for(let i=0;i<200;i++){
    remaining=Number(await stalker.getAttribute('data-tell'))
    if(remaining>0&&remaining<=.155)break
    await page.clock.runFor(32)
  }
  expect(remaining).toBeGreaterThan(0)
  expect(remaining).toBeLessThanOrEqual(.155)
  await page.keyboard.down('l')
  try {
    await page.clock.runFor(235)
    await expect(state(page)).toHaveAttribute('data-guard','true')
    await expect(state(page)).toHaveAttribute('data-parries','1')
  } finally {
    await page.keyboard.up('l')
  }
  await page.clock.runFor(144)
  await expect(state(page)).toHaveAttribute('data-guard','false')

  const dna=page.locator('.action-skills .skill').filter({has:page.locator('kbd').getByText('K',{exact:true})})
  await page.keyboard.press('k')
  await page.clock.runFor(192)
  await expect(dna).not.toHaveClass(/ready/)
  await expect(dna.locator('small')).toContainText('초')

  await page.keyboard.down('j')
  try{
    // A parry covers a wider arc than a sword swing. Follow the minimap
    // after knockback instead of assuming the foe stays due east.
    for(let i=0;i<40;i++){
      const delta=await state(page).evaluate(el=>{
        const foe=el.querySelector<HTMLElement>('.map-foe')
        return foe?[Number(foe.dataset.x)-Number(el.dataset.x),Number(foe.dataset.y)-Number(el.dataset.y)]:null
      })
      if(!delta)break
      const [dx,dy]=delta
      const key=Math.abs(dx)>Math.abs(dy)?(dx>0?'d':'a'):(dy>0?'s':'w')
      await page.keyboard.down(key)
      await page.clock.runFor(Math.hypot(dx,dy)>105?80:16)
      await page.keyboard.up(key)
      await page.clock.runFor(80)
    }
    await page.clock.resume()
    await expect(page.locator('.action-objective')).toContainText('봉인석 0 / 1')
  } finally {
    await page.keyboard.up('j')
  }

  await walk(page,'w','y',y=>y<=355)
  await page.keyboard.down('d')
  try {
    await page.keyboard.press('Space')
    await expect(state(page)).toHaveAttribute('data-dash','true')
  } finally {
    await page.keyboard.up('d')
  }
  await expect(state(page)).toHaveAttribute('data-dash','false')
  await walk(page,'d','x',x=>x>=732)
  await walk(page,'s','y',y=>y>=506)
  await expect(page.locator('.action-interact')).toContainText('봉인석 밝히기')
  await page.keyboard.press('e')
  await expect(page.locator('.action-message')).toContainText('텅 빈 뜰에 첫 불이 켜졌다.')
  await page.keyboard.down('d')
  try {
    await expect(state(page)).toHaveAttribute('data-room','1')
  } finally {
    await page.keyboard.up('d')
  }
  await page.reload()
  await expect(state(page)).toHaveAttribute('data-room','1')
  expect(errors).toEqual([])
})
