import {expect,test,type Page} from '@playwright/test'
import {World,jobs} from '../src/engine.ts'

const url='/?seed=58'
const button=(page:Page,key:string)=>page.locator(`[data-act="${key}"]`)
async function start(page:Page){
  await page.goto(url)
  await button(page,'start').click()
  await button(page,'creator:female').click()
}
async function playback(page:Page,kind:'opening'|'ending',volume:number){
  const movie=page.locator(`[data-movie="${kind}"]`)
  await expect(movie).toContainText('OpenAI AI 생성 내레이션')
  await expect(movie.locator('video')).toHaveAttribute('src',new RegExp('/cinematics/'+(kind==='opening'?'opening':'ending-teaser')+'\\.mp4$'))
  await expect(movie.locator('audio')).toHaveAttribute('src',new RegExp('/cinematics/'+kind+'-narration\\.mp3$'))
  await expect.poll(()=>movie.evaluate(el=>{
    const v=el.querySelector('video')!,a=el.querySelector('audio')!
    return {playing:v.currentTime>.6&&!v.paused&&v.videoWidth===1920,seconds:v.duration,
      voice:a.currentTime>0&&!a.paused&&!a.muted,volume:a.volume,synced:Math.abs(v.currentTime-a.currentTime)<.2}
  })).toEqual({playing:true,seconds:9,voice:true,volume,synced:true})
  return movie
}

test('opening uses master volume, plays in sync and ends at birth without replaying on Continue',async({page},info)=>{
  const errors:string[]=[]
  page.on('pageerror',error=>errors.push(error.message))
  const session=await page.context().newCDPSession(page)
  let music=''
  session.on('WebAudio.contextChanged',({context})=>{music=context.contextState})
  await session.send('WebAudio.enable')
  await page.goto(url)
  await button(page,'settings').click()
  await page.locator('#volume').fill('31')
  await page.keyboard.press('Escape')
  await button(page,'start').click()
  await button(page,'creator:male').click()
  const movie=await playback(page,'opening',.31)
  await expect.poll(()=>music).toBe('suspended')
  const volume=movie.getByRole('slider',{name:'전체 음량'})
  await page.keyboard.press('Tab')
  await expect(volume).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(movie.locator('audio')).toHaveJSProperty('volume',.32)
  await expect(movie.locator('output')).toHaveText('32%')
  const toggle=movie.locator('[data-movie-mute]')
  await toggle.click()
  await expect(movie.locator('audio')).toHaveJSProperty('muted',true)
  await volume.fill('45')
  await expect(movie.locator('audio')).toHaveJSProperty('paused',false)
  await expect(movie.locator('audio')).toHaveJSProperty('muted',true)
  await toggle.click()
  await playback(page,'opening',.45)
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('life-zero:settings')!).volume)).toBe(45)
  await page.screenshot({path:info.outputPath('opening.jpg')})
  const video=await movie.locator('video').elementHandle()
  await expect(button(page,'birth')).toBeVisible({timeout:12000})
  await expect.poll(()=>music).toBe('running')
  expect(await video!.evaluate(element=>(element as HTMLVideoElement).paused&&!element.hasAttribute('src'))).toBe(true)
  await page.reload()
  await button(page,'continue').click()
  await expect(button(page,'birth')).toBeVisible()
  await expect(movie).toHaveCount(0)
  expect(errors).toEqual([])
})

test('zero volume keeps voice silent and visible skip restores birth input',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('life-zero:settings','{"volume":0}'))
  await start(page)
  await expect(page.locator('[data-movie-mute]')).toBeDisabled()
  await expect(page.locator('.movie audio')).toHaveJSProperty('muted',true)
  await expect(page.locator('.movie audio')).toHaveJSProperty('paused',true)
  await page.locator('.movie #volume').fill('20')
  await playback(page,'opening',.2)
  await page.locator('[data-movie-skip]').click()
  await expect(button(page,'birth')).toBeVisible()
  await page.locator('#name').fill('햇살')
  await button(page,'birth').click()
  await expect(page.locator('#name')).not.toHaveValue('햇살')
})

test('a completed ending leads to a synced teaser, then restart and Esc work',async({page},info)=>{
  const world=new World(58,true)
  world.start()
  jobs.forEach((job,i)=>world.birth(['새벽솔','찬이슬','반달'][i],job))
  for(let day=0;day<6;day++){
    world.work([0,1])
    world.advance()
    if(day===2)world.bargain(null)
  }
  world.enterBattle()
  world.finishActionBattle(true)
  world.choose(true)
  expect(world.ending).toBe('control')
  world.cinemaSeen=true
  await page.addInitScript(save=>localStorage.setItem('life-zero:first:v1:?seed=58',save),JSON.stringify(world.snapshot()))
  await page.goto(url)
  await button(page,'continue').click()
  await expect(page.getByRole('heading',{name:'THE GOD'})).toBeVisible()
  await expect(page.locator('[data-movie]')).toHaveCount(0)
  await button(page,'signal').click()
  const movie=await playback(page,'ending',.7)
  await expect.poll(()=>movie.locator('video').evaluate(v=>v.currentTime)).toBeGreaterThan(4.6)
  await page.screenshot({path:info.outputPath('teaser.jpg')})
  await button(page,'restart').click({timeout:12000})
  await button(page,'start').click()
  await button(page,'creator:male').click()
  await expect(page.locator('[data-movie=opening]')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(button(page,'birth')).toBeVisible()
  await expect(page.locator('.movie')).toHaveCount(0)
})

test('missing video or denied play never blocks the next scene',async({page})=>{
  await page.route('**/cinematics/opening.mp4',route=>route.abort())
  await start(page)
  await expect(button(page,'birth')).toBeVisible()
  await page.unroute('**/cinematics/opening.mp4')
  await page.addInitScript(()=>{
    HTMLVideoElement.prototype.play=()=>Promise.reject(new DOMException('blocked','NotAllowedError'))
  })
  await start(page)
  await expect(button(page,'birth')).toBeVisible()
})

test('late unmute and repeated playing events never replay a finished line',async({page})=>{
  await start(page)
  const movie=await playback(page,'opening',.7)
  const voice=movie.locator('audio')
  const video=movie.locator('video')
  const toggle=movie.locator('[data-movie-mute]')
  await voice.evaluate(a=>{
    const original=a.play.bind(a)
    a.dataset.plays='0'
    a.play=()=>{a.dataset.plays=String(Number(a.dataset.plays)+1);return original()}
  })
  await toggle.click()
  await expect.poll(()=>video.evaluate(v=>v.currentTime),{timeout:9000,intervals:[100]}).toBeGreaterThan(7.65)
  await toggle.click()
  await video.evaluate(v=>v.dispatchEvent(new Event('playing')))
  await expect(voice).toHaveAttribute('data-plays','0',{timeout:350})
  await expect(voice).toHaveJSProperty('paused',true)
  await expect(button(page,'birth')).toBeVisible()
})

test('one narration per opening across pause, skip, replay and uninterrupted playback',async({page})=>{
  await page.addInitScript(()=>{
    const play=HTMLAudioElement.prototype.play
    HTMLAudioElement.prototype.play=function(){
      if(this.closest('.movie')){
        this.dataset.calls=String(Number(this.dataset.calls??0)+1)
        if(this.currentTime<.1)this.dataset.starts=String(Number(this.dataset.starts??0)+1)
      }
      return play.call(this)
    }
  })
  await start(page)
  const movie=await playback(page,'opening',.7)
  const voice=movie.locator('audio')
  const video=movie.locator('video')
  const audio=await voice.elementHandle()
  await video.evaluate(v=>v.pause())
  await expect(voice).toHaveJSProperty('paused',true)
  const paused=await voice.evaluate(a=>a.currentTime)
  await page.waitForTimeout(250)
  expect(await voice.evaluate(a=>a.currentTime)).toBeCloseTo(paused,1)
  await video.evaluate(v=>v.play())
  await playback(page,'opening',.7)
  await video.evaluate(v=>{for(let i=0;i<4;i++)v.dispatchEvent(new Event('playing'))})
  await expect(voice).toHaveAttribute('data-starts','1')
  await expect(voice).toHaveAttribute('data-calls','2')
  await page.keyboard.press('Escape')
  await expect(button(page,'birth')).toBeVisible()
  expect(await audio!.evaluate(a=>a.paused&&!a.hasAttribute('src'))).toBe(true)
  await start(page)
  await playback(page,'opening',.7)
  await expect.poll(()=>voice.evaluate(a=>a.ended),{timeout:8500,intervals:[200]}).toBe(true)
  await expect(voice).toHaveAttribute('data-calls','1')
  await expect(voice).toHaveJSProperty('loop',false)
  await expect(button(page,'birth')).toBeVisible()
})
