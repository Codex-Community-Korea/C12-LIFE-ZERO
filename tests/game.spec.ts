import {test, expect, type Page} from '@playwright/test'
import {mkdirSync} from 'node:fs'

const press = (page:Page, id:string)=>page.locator(`[data-act="${id}"]`).click({timeout:3500})
async function shot(page:Page,name:string){
  mkdirSync('test-results/screens',{recursive:true})
  await page.screenshot({path:'test-results/screens/'+name+'.jpg',quality:90})
}
test('title, birth, responsive field and help',async({page})=>{
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.goto('/?seed=12&mode=classic')
  await expect(page.locator('h1')).toBeVisible()
  await shot(page,'title')
  await press(page,'help')
  await shot(page,'help')
  expect(await page.locator(".modal").evaluate(el=>el.scrollHeight<=el.clientHeight)).toBe(true)
  await page.keyboard.press('Escape')
  await press(page,'sound')
  await expect(page.getByLabel('소리 켜기')).toBeVisible()
  await press(page,'start')
  await shot(page,'birth')
  const input=page.getByLabel('이름')
  await input.fill('  ')
  await expect(page.locator('[data-act=birth]')).toBeDisabled()
  await input.fill('나의첫번째동료별빛'.slice(0,8))
  await press(page,'job:miner')
  await press(page,'birth')
  await press(page,'birth')
  await press(page,'birth')
  await page.setViewportSize({width:844,height:390})
  await press(page,'pick:0')
  await press(page,'pick:1')
  await expect(page.locator('[data-act="pick:2"]')).toBeDisabled()
  await shot(page,'mobile')
  await press(page,'memory:0')
  await expect(page.locator('.memory')).toBeVisible()
  expect(await page.locator('.dna-modal').evaluate(el=>el.scrollHeight<=el.clientHeight)).toBe(true)
  const helix=page.locator('.helix')
  const image=await helix.evaluate((el:HTMLCanvasElement)=>el.toDataURL())
  await expect.poll(()=>helix.evaluate((el:HTMLCanvasElement)=>el.toDataURL())).not.toBe(image)
  expect(await page.locator('.gene-portrait').evaluate((el:HTMLCanvasElement)=>{
    const pixels=el.getContext('2d')!.getImageData(0,0,el.width,el.height).data
    return pixels.some((v,i)=>i%4===3&&v>0)
  })).toBe(true)
  await shot(page,'dna-mobile')
  await page.setViewportSize({width:1280,height:720})
  await shot(page,'dna')
  await press(page,'gene:2')
  await expect(page.locator('#dna-title')).toHaveText('노을')
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-act="memory:0"]')).toBeFocused()
  await press(page,'work')
  await page.waitForTimeout(650)
  await shot(page,'activity')
  await press(page,'advance')
  await page.setViewportSize({width:1280,height:720})
  for(let i=2;i<=6;i++){
    await press(page,'pick:0')
    await press(page,'pick:1')
    await press(page,'work')
    await press(page,'advance')
    if(i===3)await press(page,'refuse')
  }
  await press(page,'battle')
  for(const move of ['attack','defend','heal']){
    await press(page,'fight:'+move)
    await expect(page.locator('#interface')).toHaveClass('resolving')
    if(move==='attack'){
      await page.waitForTimeout(175)
      await shot(page,'combat-motion')
    }
    await expect(page.locator('#interface')).not.toHaveClass('resolving')
  }
  await expect(page.locator('.round-count')).toHaveText('4턴')
  expect(errors).toEqual([])
})

test('complete games including restart',async({page})=>{
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.goto('/?seed=12&mode=classic')
  for(const route of ['rescue','control','freedom','defeat']){
    const sold=route==='freedom'
    await press(page,'start')
    await page.locator('#name').fill('새벽')
    if(route==='rescue')await shot(page,'birth')
    for(let i=0;i<3;i++)await press(page,'birth')
    for(let i=0;i<6;i++){
      if(route==='rescue'&&(i===0||i===1||i===2))await shot(page,'growth'+i)
      const pair=sold&&i>=3?[0,1]:[[0,1],[1,2],[2,0]][i%3]
      for(const actor of pair)await press(page,'pick:'+actor)
      if(route==='rescue'&&i===4){
        await shot(page,'field')
        await press(page,'memory:0')
        await expect(page.locator('.gene-history')).toContainText('함께 활동')
        await shot(page,'dna-field')
        await page.keyboard.press('Escape')
      }
      await press(page,'work')
      if(route==='rescue'&&i===5)await shot(page,'dusk')
      await press(page,'advance')
      if(i===2){
        if(route==='rescue')await shot(page,'merchant')
        await expect(page.locator('[data-act="offer:0"]')).toBeDisabled()
        if(sold){
          await press(page,'offer:2')
          await press(page,'sell')
          await expect(page.locator('.resources')).toContainText('19')
        }else{
          await press(page,'offer:1')
          await page.getByRole('button',{name:'닫기'}).click()
          await press(page,'refuse')
        }
      }
    }
    if(sold)await shot(page,'eve')
    if(route!=='defeat'){
      await press(page,'forge')
      if(sold)await shot(page,'forge')
      await press(page,'gear:mail')
      while(await page.locator('[data-act="gear:blade"]').isEnabled())await press(page,'gear:blade')
      await page.getByRole('button',{name:'닫기'}).click()
    }
    await press(page,'battle')
    if(sold)await expect(page.locator('.enemy')).toContainText('공격 피해 6 감소')
    if(sold||route==='rescue')await shot(page,sold?'sold':'battle')
    for(let t=0;t<30&&await page.locator('.commands').isVisible();t++){
      const dmg=Number(await page.locator('.intent b').textContent())
      const [hp,max]=((await page.locator('.allies>div').first().innerText()).match(/\d+/g)!).map(Number)
      const heal=dmg<15&&hp<=max-30&&await page.locator('[data-act="fight:heal"]').isEnabled()
      const defend=dmg>30&&await page.locator('[data-act="fight:defend"]').isEnabled()
      const attack=Number((await page.locator('[data-act="fight:attack"] small').innerText()).match(/\d+/)![0])
      const enemy=Number((await page.locator('.enemy>div').first().innerText()).match(/\d+/)![0])
      await press(page,'fight:'+(route==='defeat'||enemy<=attack?'attack':defend?'defend':heal?'heal':'attack'))
    }
    if(route!=='defeat'){
      if(route==='rescue')await shot(page,'choice')
      await press(page,route==='control'?'control':'free')
    }
    await expect(page.locator('h2')).toHaveText(({rescue:'나의 첫 번째 생명',control:'영원한 정원',freedom:'주인 없는 봄',defeat:'빛이 꺼진 자리'})[route]!)
    await shot(page,route)
    if(route!=='defeat'){
      await press(page,'signal')
      await expect(page.locator('h3')).toContainText('라이프 제로 Ⅱ')
      if(route==='rescue')await shot(page,'signal')
    }else{
      await press(page,'retry')
      await expect(page.locator('.round-count')).toHaveText('1턴')
      await expect(page.locator('.enemy')).toContainText('390 / 390')
      await win(page)
      await press(page,'control')
      await expect(page.locator('h2')).toHaveText('영원한 정원')
      await press(page,'signal')
    }
    await press(page,'restart')
    await expect(page.locator('h1')).toBeVisible()
  }
  expect(errors).toEqual([])
})

async function win(page:Page) {
  for(let t=0;t<30&&await page.locator('.commands').isVisible();t++){
    const dmg=Number(await page.locator('.intent b').textContent())
    const [hp,max]=((await page.locator('.allies>div').first().innerText()).match(/\d+/g)!).map(Number)
    const attack=Number((await page.locator('[data-act="fight:attack"] small').innerText()).match(/\d+/)![0])
    const enemy=Number((await page.locator('.enemy>div').first().innerText()).match(/\d+/)![0])
    const defend=dmg>30&&await page.locator('[data-act="fight:defend"]').isEnabled()
    const heal=dmg<15&&hp<=max-30&&await page.locator('[data-act="fight:heal"]').isEnabled()
    await press(page,'fight:'+(enemy<=attack?'attack':defend?'defend':heal?'heal':'attack'))
  }
  await expect(page.getByRole('heading',{name:'마지막 권능'})).toBeVisible()
}

for(const [visits,kind,label] of [[0,'revenge','복수'],[2,'hesitate','망설임'],[3,'return','귀환']] as const){
  test(`seed 58 · ${kind} and checkpoint continuity`,async({page})=>{
    await page.goto('/?seed=58&mode=classic')
    await press(page,'start')
    for(let i=0;i<3;i++)await press(page,'birth')
    await press(page,'memory:2')
    await expect(page.locator('.gene-id code')).toHaveText('0000003a-2')
    await page.keyboard.press('Escape')
    for(let day=0;day<6;day++){
      await press(page,'pick:0')
      await press(page,'pick:'+(day<visits?2:1))
      await press(page,'work')
      if(day===0){
        await page.reload()
        await expect(page.locator('.result')).toHaveCount(2)
        await expect(page.locator('.day')).toContainText('1일차')
      }
      await press(page,'advance')
      if(day===2){
        await press(page,'offer:2')
        await press(page,'sell')
        await press(page,'memory:2')
        await expect(page.locator('.gene-id code')).toHaveText('0000003a-2')
        await expect(page.locator('.gene-history')).toContainText('상인에게 넘겨짐')
        await expect(page.getByRole('meter',{name:'신뢰'})).toHaveAttribute('value',String(20+visits*10))
        await page.keyboard.press('Escape')
      }
    }
    await expect(page.locator('.encounter')).toHaveCount(0)
    await press(page,'forge')
    await press(page,'gear:mail')
    while(await page.locator('[data-act="gear:blade"]').isEnabled())await press(page,'gear:blade')
    await page.keyboard.press('Escape')
    await press(page,'battle')
    await expect(page.locator('.encounter')).toContainText(label)
    const allies=page.locator('.allies>div').first()
    const opening=await allies.innerText()
    const [hp,max]=(opening.match(/\d+/g)!).map(Number)
    expect(max-hp).toBe(kind==='revenge'?7:0)
    if(kind==='return')await expect(page.locator('.enemy')).not.toContainText('노을')
    else await expect(page.locator('.enemy')).toContainText('공격 피해 6 감소')
    await shot(page,kind)
    await page.reload()
    await expect(allies).toHaveText(opening,{useInnerText:true})
    await win(page)
    await press(page,'free')
    await expect(page.getByRole('heading',{name:'주인 없는 봄'})).toBeVisible()
  })
}
