import { CANVAS, Game } from 'phaser'
import { World, jobs, type Gear, type Job, type Move } from './engine.ts'
import { Sound, type Cue } from './audio.ts'
import { Vista } from './scene.ts'
import { view, type ViewState } from './view.ts'
import { animateHelix } from './helix.ts'
import { ActionRun, type Event as ActionEvent, type Skill } from './action.ts'
import { actionHud, actionLive } from './action-hud.ts'
import { type Point } from './expeditions.ts'
import { playCinema } from './cinematics.ts'
import './style.css'

const root=document.querySelector<HTMLElement>('#interface')!
const game=document.querySelector<HTMLElement>('#game')!
const sound=new Sound()
const names=['루아','아린','노을']
function freshWorld(previous?:number){
  const seed=new URLSearchParams(location.search).get('seed')
  if(seed!==null)return new World(Number(seed)>>>0)
  let value=crypto.getRandomValues(new Uint32Array(1))[0]
  while(value===previous)value=crypto.getRandomValues(new Uint32Array(1))[0]
  return new World(value)
}
const params=new URLSearchParams(location.search)
const classic=params.get('mode')==='classic'
params.delete('mode')
const search=params.size?'?'+params.toString():''
const checkpoint=(classic?'life-zero:v1:':'life-zero:action:v1:')+search
function resume(){
  try {
    const saved=sessionStorage.getItem(checkpoint)
    if(saved)return World.restore(JSON.parse(saved))
  }catch{/* Storage can be unavailable or a checkpoint can be malformed. */}
  return freshWorld()
}
let w=resume()
const ui:ViewState={job:jobs[w.beings.length%3],name:names[w.beings.length%3],active:[],offer:0,listener:0,modal:null,sound:true,action:!classic}
let reopening:string|undefined
let actionRun:ActionRun|undefined
let hudClock=0
let currentMode=''
let completed=false
let completeDelay=0
let checkpointRoom=0
let checkpointClock=0
let bufferedAttack=0
let bufferedSkill=0
let closeCinema:(()=>void)|undefined
const held=new Set<string>()
let pointer:Point|undefined
let attacking=false
let guarding=false
let intro=false
let keepInput=false

function hideIntro(){
  if(!intro)return
  intro=false
  root.querySelector('.action-chapter')?.remove()
}
function clearInput(){
  keepInput=false
  held.clear()
  attacking=false
  guarding=false
  bufferedAttack=0
  bufferedSkill=0
}
function actionEvent(event:ActionEvent){
  scene.actionEffect(event)
  const cues={swing:'attack',dash:'dash',hit:'impact',critical:'critical',parry:'critical',guard:'defend',heal:'heal',node:'interact',phase:'phase',defeat:'defeat',victory:'ending'} as const
  sound.play(cues[event.kind])
  if(event.kind==='defeat'||event.kind==='victory'){
    completed=true
    completeDelay=actionRun?.lastBattle&&!matchMedia('(prefers-reduced-motion: reduce)').matches ? .45 : 0
    clearInput()
    if(w.phase==='dusk'&&w.results.some(r=>r.gain.grew))sound.play('evolve')
  }
}
function prepareAction(){
  if(classic||(w.phase!=='field'&&w.phase!=='battle')){
    actionRun=undefined
    ui.training=undefined
    return
  }
  if(!actionRun){
    actionRun=new ActionRun(w,actionEvent)
    intro=actionRun.roomIndex===0
    checkpointRoom=w.expeditionRoom
    checkpointClock=actionRun.clock
  }
  ui.training=ui.modal==='forge'&&!actionRun.lastBattle?[...actionRun.training]:undefined
}
function pointerWorld(){
  return pointer&&scene.actionPoint(pointer.x,pointer.y)
}
const axis=():Point=>({
  x:Number(held.has('KeyD')||held.has('ArrowRight'))-Number(held.has('KeyA')||held.has('ArrowLeft')),
  y:Number(held.has('KeyS')||held.has('ArrowDown'))-Number(held.has('KeyW')||held.has('ArrowUp')),
})
function syncHud(dt:number){
  const run=actionRun
  if(!run)return
  if(completed){
    completeDelay-=dt
    if(completeDelay>0)return
    completed=false
    if(w.phase!=='field'&&w.phase!=='battle'){
      save()
      refresh()
      if(w.phase==='dusk')scene.evolve(w)
      return
    }
  }
  if(ui.modal||document.hidden)return
  const steps=Math.max(1,Math.ceil(dt/.025))
  const direction=axis()
  const aim=keepInput?pointerWorld():undefined
  const step=dt/steps
  for(let i=0;i<steps&&!run.finished;i++){
    const keyboardGuard=held.has('KeyL')
    if(direction.x||direction.y)run.face(direction)
    if((held.has('KeyJ')||bufferedAttack>0)&&!keyboardGuard){
      const cooldown=run.active.cooldown
      run.command('attack')
      if(run.active.cooldown>cooldown)bufferedAttack=0
    }else if(attacking)run.command('attack',aim)
    if(bufferedSkill>0){
      const remaining=run.active.skills.dna
      run.command('dna')
      if(run.active.skills.dna>remaining)bufferedSkill=0
    }
    bufferedAttack-=step
    bufferedSkill-=step
    run.tick(step,direction,keyboardGuard||guarding,guarding?aim:undefined)
  }
  if(intro&&run.clock>6)hideIntro()
  if(checkpointRoom!==w.expeditionRoom){
    checkpointRoom=w.expeditionRoom
    save()
  }
  if(run.lastBattle&&run.clock-checkpointClock>=2){
    checkpointClock=run.clock
    save()
  }
  hudClock-=dt
  if(hudClock<=0){
    hudClock=.075
    const live=root.querySelector<HTMLElement>('#action-live')
    if(live)live.innerHTML=actionLive(run)
    const mode=run.lastBattle?'boss':run.enemies.some(e=>e.hp>0&&e.state!=='순찰')?'combat':'explore'
    if(mode!==currentMode||mode==='boss'){
      sound.setMode(mode,run.lastBattle?run.bossPhase/3:undefined)
      currentMode=mode
    }
  }
}

let resolution=0
function refresh(redraw=true){
  closeCinema?.()
  closeCinema=undefined
  prepareAction()
  if(actionRun){
    scene.showAction(actionRun)
  }else if(redraw){
    currentMode=''
    sound.setMode('idle')
    scene.show(w,ui.active,w.phase==='birth'?{
    dna:w.dna[w.beings.length],job:ui.job,name:ui.name,xp:0,sold:false,trust:40,memories:[],
    }:undefined)
  }
  root.innerHTML=view(w,ui,w.phase,actionRun?actionHud(actionRun,intro):undefined)
  if(w.phase==='dusk'&&!classic&&w.results.some(r=>r.gain.grew)){
    root.querySelector('.dusk-screen')?.classList.add('evolution')
  }
  const helix=root.querySelector<HTMLCanvasElement>('.helix')
  if(helix)animateHelix(helix)
  const portrait=root.querySelector<HTMLCanvasElement>('.gene-portrait')
  if(portrait)scene.portrait(w.beings[ui.listener],portrait)
  if(ui.modal)root.querySelector<HTMLElement>('.modal button')?.focus({preventScroll:true})
  else if(w.phase==='birth'&&!classic)root.querySelector<HTMLInputElement>('#name')?.focus({preventScroll:true})
  if(!classic&&w.phase==='ending'&&w.ending&&w.ending!=='defeat'&&!w.cinemaSeen)startCinema()
}
function startCinema(){
  clearInput()
  closeCinema?.()
  closeCinema=playCinema(root,w,(being,canvas)=>scene.portrait(being,canvas),beat=>{
    if(beat===0)sound.play('ending')
    else if(beat===6)sound.play('signal')
    else if(beat===2||beat===4)sound.play('evolve')
  },()=>{
    closeCinema=undefined
    w.cinemaSeen=true
    save()
    refresh(false)
    root.querySelector<HTMLElement>('[data-act=signal]')?.focus()
  })
}
function save(){
  actionRun?.checkpoint()
  try { sessionStorage.setItem(checkpoint,JSON.stringify(w.snapshot())) } catch {/* Play continues without storage. */}
}
function activate(action:string){
  const [key,arg]=action.split(':')
  let cue:Cue='select'
  let redraw=false
  switch(key){
    case 'start': w.start();cue='birth';redraw=true;break
    case 'sound':sound.toggle();ui.sound=sound.enabled;refresh(false);return
    case 'full':
      void (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{})
      return
    case 'help':case 'forge':case 'pause':ui.modal=key;clearInput();break
    case 'train':actionRun?.setTraining(+arg);break
    case 'switch':
      actionRun?.select(+arg);hideIntro();break
    case 'room-retry':actionRun?.retry();break
    case 'memory':case 'gene':
      if(!ui.modal)reopening=action
      ui.listener=+arg;ui.modal='memory';break
    case 'close':ui.modal=null;break
    case 'job':ui.job=arg as Job;redraw=true;break
    case 'birth':
      if(!ui.name.trim())return
      w.birth(ui.name,ui.job)
      ui.job=jobs[w.beings.length%3]
      ui.name=names[w.beings.length%3]
      cue='birth';redraw=true;break
    case 'pick':
      if(ui.active.includes(+arg))ui.active=ui.active.filter(x=>x!==+arg)
      else if(ui.active.length<2)ui.active.push(+arg)
      redraw=true;break
    case 'work':w.work(ui.active);ui.active=[];cue='work';redraw=true;break
    case 'advance':w.advance();cue=w.phase==='eve'||w.phase==='merchant'?'danger':'select';redraw=true;break
    case 'offer':ui.offer=+arg;ui.modal='sale';break
    case 'refuse':case 'sell':w.bargain(key==='sell'?ui.offer:null);ui.modal=null;cue='deal';redraw=true;break
    case 'gear':
      w.forge(arg as Gear);actionRun?.syncGear();cue='forge';break
    case 'battle':case 'retry':
      if(key==='retry')w.retryBattle()
      else w.enterBattle()
      actionRun=undefined
      cue='danger';redraw=true;break
    case 'fight':
      if(root.classList.contains('resolving'))return
      w.fight(arg as Move)
      cue=w.phase==='ending'?'defeat':w.phase==='choice'?'ending':arg as Move
      if(w.phase!=='battle'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
        save()
        root.innerHTML=view(w,ui,'battle')
        scene.impact(w)
        sound.play(arg as Move)
        root.classList.add('resolving')
        resolution=window.setTimeout(()=>{
          root.classList.remove('resolving')
          sound.play(cue)
          refresh()
        },650)
        return
      }
      redraw=w.phase!=='battle'
      break
    case 'control':case 'free':w.choose(key==='control');cue='ending';redraw=true;break
    case 'cinema':startCinema();return
    case 'signal':w.signal();cue='signal';redraw=true;break
    case 'restart':
      clearTimeout(resolution);root.classList.remove('resolving')
      actionRun=undefined;clearInput();w=freshWorld(w.seed);ui.active=[];ui.offer=0;ui.job=jobs[0];ui.name=names[0];redraw=true;break
  }
  sound.play(cue)
  save()
  refresh(redraw)
  if(key==='gene')root.querySelector<HTMLElement>(`[data-act="gene:${arg}"]`)?.focus({preventScroll:true})
  if(key==='close'&&reopening){
    root.querySelector<HTMLElement>(`[data-act="${reopening}"]`)?.focus({preventScroll:true})
    reopening=undefined
  }
  if(classic&&(key==='battle'||key==='retry'))scene.opening(w)
  if(classic&&(key==='work'||(key==='fight'&&w.phase==='battle')))scene.impact(w)
  if(key==='fight'&&w.phase==='battle'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    root.classList.add('resolving')
    resolution=window.setTimeout(()=>root.classList.remove('resolving'),730)
  }
}
root.addEventListener('click',e=>{
  const action=(e.target as Element).closest('button')?.dataset.act
  if(action)activate(action)
})
root.addEventListener('input',e=>{
  const input=e.target as HTMLInputElement
  if(input.id==='name'){
    ui.name=input.value
    root.querySelector<HTMLButtonElement>('[data-act=birth]')!.disabled=!ui.name.trim()
  }
})
const movementKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight'])
document.addEventListener('keydown',e=>{
  if(e.isComposing||closeCinema)return
  if(actionRun&&!ui.modal&&movementKeys.has(e.code)){
    e.preventDefault()
    held.add(e.code)
    keepInput=false
    hideIntro()
    return
  }
  if(actionRun&&!ui.modal&&(e.code==='KeyJ'||e.code==='KeyK'||e.code==='KeyL')){
    e.preventDefault()
    if(e.repeat)return
    keepInput=false
    held.add(e.code)
    hideIntro()
    if(e.code==='KeyJ')bufferedAttack=.18
    else if(e.code==='KeyK')bufferedSkill=.20
    else actionRun.parry(axis())
    return
  }
  if(e.repeat)return
  if(e.key==='Escape'){
    if(ui.modal)activate('close')
    else if(!classic&&w.phase!=='title')activate('pause')
    return
  }
  if(!classic&&!ui.modal&&(e.target as Element).id!=='name'){
    if(e.code==='Tab'&&actionRun){
      e.preventDefault()
      clearInput()
      activate('memory:'+(actionRun?.active.slot??0))
      return
    }
    if(e.code==='KeyE'||e.code==='KeyF'){
      if(w.phase==='dusk')activate('advance')
      else if(w.phase==='eve')activate('battle')
      else if(actionRun){
        if(actionRun.finished&&actionRun.hp===0)activate('room-retry')
        else if(actionRun.interact()==='forge')activate('forge')
        else save()
      }
      return
    }
    if(w.phase==='merchant'&&/^Digit[123]$/.test(e.code)){
      const slot=Number(e.code.at(-1))-1
      if(w.canSell(slot))activate('offer:'+slot)
      return
    }
    if(actionRun){
      if(/^Digit[123]$/.test(e.code)){
        activate('switch:'+(Number(e.code.at(-1))-1))
        return
      }
      const skills:Record<string,Skill>={Space:'dodge',KeyQ:'q',KeyH:'e',KeyR:'r'}
      const skill=skills[e.code]
      if(skill){
        e.preventDefault()
        hideIntro()
        if(skill==='q'||skill==='e'||skill==='r')sound.play('skill')
        actionRun.command(skill,skill==='dodge'?undefined:pointerWorld(),axis())
      }
    }
  }
  if(e.key==='Tab'&&ui.modal){
    const options=[...root.querySelectorAll<HTMLElement>('.modal button:not(:disabled)')]
    const edge=e.shiftKey?options[0]:options.at(-1)
    if(document.activeElement===edge){
      e.preventDefault()
      ;(e.shiftKey?options.at(-1):options[0])?.focus()
    }
  }
  if(e.key==='Enter'&&(e.target as Element).id==='name')activate('birth')
})
const trackPointer=(event:PointerEvent)=>{
  const rect=game.getBoundingClientRect()
  pointer={x:(event.clientX-rect.left)*1600/rect.width,y:(event.clientY-rect.top)*900/rect.height}
}
game.addEventListener('pointermove',trackPointer)
game.addEventListener('pointerdown',event=>{
  if(!actionRun||ui.modal||(event.target as Element).closest('button'))return
  trackPointer(event)
  hideIntro()
  keepInput=true
  if(event.button===0){
    attacking=true
    actionRun.command('attack',pointerWorld())
  }else if(event.button===2){
    guarding=true
  }
})
game.addEventListener('contextmenu',event=>{if(actionRun&&!ui.modal)event.preventDefault()})
window.addEventListener('pointerup',event=>{
  if(event.button===0)attacking=false
  if(event.button===2)guarding=false
})
window.addEventListener('pointercancel',clearInput)
window.addEventListener('keyup',e=>held.delete(e.code))
window.addEventListener('pagehide',save)
window.addEventListener('blur',clearInput)
document.addEventListener('visibilitychange',clearInput)
function fit(){
  game.style.setProperty('--fit',String(Math.min(innerWidth/1600,innerHeight/900)))
}
fit()
window.addEventListener('resize',fit)
document.addEventListener('fullscreenchange',()=>{if(!closeCinema)refresh(false)})
const scene=new Vista(()=>refresh())
scene.actionTick=syncHud
new Game({type:CANVAS,width:1600,height:900,backgroundColor:'#050819',parent:'world',scene:[scene],
  audio:{noAudio:true},banner:false,input:{keyboard:false,mouse:false,touch:false}})
