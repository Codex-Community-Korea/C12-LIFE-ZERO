import { Lesson } from './tutorial.ts'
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
import { titleScreen, settingsScreen } from './prologue.ts'
import { canCamp, conversation, resolveChoice, growthParty, fireside, shareFire } from './journey.ts'
import { dialogue, firelight } from './journey-view.ts'
import './journey.css'
import './rituals.css'
import './chapters.css'
import { chapterCard, resolveChapter } from './chapters.ts'
import { playMovie } from './movie.ts'
import './dna-panel.css'
import { receipt } from './workshop.ts'
import { echoChoice, collectEcho } from './echoes.ts'

const root=document.querySelector<HTMLElement>('#interface')!
const game=document.querySelector<HTMLElement>('#game')!
const sound=new Sound()
const names=['루아','아린','노을']
function freshWorld(previous?:number){
  const seed=new URLSearchParams(location.search).get('seed')
  if(seed!==null)return new World(Number(seed)>>>0,adventure)
  let value=crypto.getRandomValues(new Uint32Array(1))[0]
  while(value===previous)value=crypto.getRandomValues(new Uint32Array(1))[0]
  return new World(value,adventure)
}
const params=new URLSearchParams(location.search)
const classic=params.get('mode')==='classic'
const adventure=!classic&&params.get('mode')!=='legacy'
params.delete('mode')
const search=params.size?'?'+params.toString():''
const checkpoint=(adventure?'life-zero:first:v1:':classic?'life-zero:v1:':'life-zero:action:v1:')+search
function resume(){
  try {
    const saved=(adventure?localStorage:sessionStorage).getItem(checkpoint)
    if(saved)return World.restore(JSON.parse(saved))
  }catch{/* Storage can be unavailable or a checkpoint can be malformed. */}
  return freshWorld()
}
let w=adventure?freshWorld():resume()
let choosing=false
let talking=0
let footstep=0
let tracking=false
let queued:Skill='dna'
let volume=70
let music=100
let sealTimeout=0
const optionsKey='life-zero:settings'
function readOptions(){
  if(!adventure)return
  try{
    const opts=JSON.parse(localStorage.getItem(optionsKey)??'{}')
    volume=Number.isFinite(opts.volume)?opts.volume:70
    music=Number.isFinite(opts.music)?opts.music:100
    w.wasd=opts.wasd===true
    w.shake=opts.shake!==false
  }catch{/* Use defaults when the browser restricts storage. */}
  sound.setVolume(volume)
  sound.setMusicVolume(music)
}
function writeOptions(){
  try{localStorage.setItem(optionsKey,JSON.stringify({volume,music,wasd:w.wasd,shake:w.shake}))}catch{/* Session settings remain active. */}
}
function hasSave(){
  try{return !!localStorage.getItem(checkpoint)}catch{return false}
}
readOptions()
const ui:ViewState={job:jobs[w.beings.length%3],name:names[w.beings.length%3],active:[],offer:0,listener:0,modal:null,sound:true,action:!classic}
let reopening:string|undefined
let actionRun:ActionRun|undefined
let lesson:Lesson|undefined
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
  tracking=false
  actionRun?.stop()
  held.clear()
  attacking=false
  guarding=false
  bufferedAttack=0
  bufferedSkill=0
}
function actionEvent(event:ActionEvent){
  scene.actionEffect(event)
  const cues={wave:'attack',swing:'attack',dash:'dash',hit:'impact',critical:'critical',parry:'parry',guard:'defend',heal:'heal',node:'interact',phase:'phase',defeat:'defeat',victory:'ending'} as const
  const victory=adventure&&actionRun?.lastBattle&&event.kind==='victory'
  if(victory)sound.setMode('ending')
  sound.play(victory?'ascend':event.kind==='phase'&&adventure&&actionRun?.bossPhase===1?'entrance':cues[event.kind])
  if(lesson)return
  if(event.kind==='defeat'||event.kind==='victory'){
    completed=true
    completeDelay=(actionRun?.lastBattle||w.adventure)&&!matchMedia('(prefers-reduced-motion: reduce)').matches ? .45 : 0
    if(victory){
      if(completeDelay)completeDelay=1.9
      const live=root.querySelector<HTMLElement>('#action-live')
      if(live&&actionRun)live.innerHTML=actionLive(actionRun)
    }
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
    intro=!adventure&&actionRun.roomIndex===0
    footstep=0
    if(actionRun.confronting)sound.play('chains')
    else if(actionRun.reveal&&!w.actionProgress)sound.play('entrance')
    if(adventure&&!actionRun.lastBattle&&!w.visiting&&!w.roaming&&actionRun.nodes.size===actionRun.room.nodes.length){
      ui.active=growthParty(w)
      ui.modal='camp'
    }
    if(w.story&&w.phase==='field'&&!w.visiting){
      if(!w.discoveries.includes(w.day))w.discoveries.push(w.day)
      if(w.day!==2&&!w.roaming&&!ui.modal)ui.modal='chapter'
    }
    checkpointRoom=w.expeditionRoom
    checkpointClock=actionRun.clock
  }
  ui.training=!adventure&&ui.modal==='forge'&&!actionRun.lastBattle?[...actionRun.training]:undefined
}
function pointerWorld(){
  if(!pointer)return
  // Keep the pointer in client space until use. Camera follow, CSS letterboxing
  // and fullscreen can all change with a stationary cursor.
  const rect=game.getBoundingClientRect()
  return scene.actionPoint((pointer.x-rect.left)*1600/rect.width,(pointer.y-rect.top)*900/rect.height)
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
  const aim=keepInput||adventure&&!w.wasd?pointerWorld():undefined
  if(adventure&&tracking&&aim&&run.active.dash<=0)run.navigate(aim)
  if(adventure&&run.clock>=footstep&&(direction.x||direction.y||run.targetPoint)){
    sound.play('step')
    footstep=run.clock+.31
  }
  const step=dt/steps
  for(let i=0;i<steps&&!run.finished;i++){
    const keyboardGuard=held.has('KeyL')||held.has('Guard')
    if(direction.x||direction.y)run.face(direction)
    // A queued cast takes priority only if it can actually fire. Repeating
    // an unavailable skill must never suppress the normal attack chain.
    const castFirst=adventure&&bufferedSkill>0&&queued!=='attack'&&queued!=='dodge'&&
      run.active.skills[queued]<=0&&(queued!=='r'||run.charge>=100)
    if(!castFirst&&(held.has('KeyJ')||adventure&&!w.wasd&&held.has('KeyQ')||bufferedAttack>0)&&!keyboardGuard){
      const cooldown=run.active.cooldown
      run.command('attack',adventure?aim:undefined)
      if(run.active.cooldown>cooldown)bufferedAttack=0
    }else if(attacking&&!castFirst&&!keyboardGuard)run.command('attack',aim)
    if(bufferedSkill>0){
      const skill=adventure?queued:'dna'
      if(skill!=='attack'&&skill!=='dodge'){
        const remaining=run.active.skills[skill]
        run.command(skill,adventure?aim:undefined)
        if(run.active.skills[skill]>remaining){
          bufferedSkill=0
          if(adventure)sound.play(skill,run.selected?.being.dna)
        }
      }
    }
    bufferedAttack-=step
    bufferedSkill-=step
    run.tick(step,direction,keyboardGuard||guarding,guarding||keyboardGuard&&adventure?aim:undefined)
  }
  // Day two is the actual field simulation. Resolve it once, even if the
  // last blow came from a summon or the last checkpoint was mid-fight.
  if(w.story&&w.phase==='field'&&w.day===2&&!w.visiting&&!run.finished&&!run.enemiesLeft){
    finishChapter()
    return
  }
  lesson?.update()
  if(lesson&&run.finished){activate('lesson-end');return}
  if(completed)return
  if(intro&&run.clock>6)hideIntro()
  if(checkpointRoom!==w.expeditionRoom){
    checkpointRoom=w.expeditionRoom
    save()
  }
  const discovered=run.region
  if(!lesson&&adventure&&run.active.x>170&&!w.discoveries.includes(discovered)){
    w.discoveries.push(discovered)
    save()
  }
  if((adventure||run.lastBattle)&&run.clock-checkpointClock>=2){
    checkpointClock=run.clock
    save()
  }
  hudClock-=dt
  if(hudClock<=0){
    hudClock=.075
    const live=root.querySelector<HTMLElement>('#action-live')
    if(live&&!live.matches(':has([data-act]:active)'))live.innerHTML=actionLive(run,lesson)
    if(run.lastBattle&&adventure){
      const location=root.querySelector('.action-location span')
      const reading='DAY 07　·　LIFE CORE '+w.core+'%'
      if(location&&location.textContent!==reading)location.textContent=reading
    }
    const mode=run.lastBattle?'boss':run.enemies.some(e=>e.hp>0&&e.state!=='순찰')?'combat':'explore'
    if(mode!==currentMode||mode==='boss'){
      sound.setMode(mode,run.confronting?0:run.lastBattle?run.bossPhase/3:undefined)
      currentMode=mode
    }
  }
}

let resolution=0
function refresh(redraw=true){
  closeCinema?.()
  closeCinema=undefined
  prepareAction()
  ui.energy=actionRun?.charge
  if(actionRun){
    scene.showAction(actionRun)
  }else if(redraw){
    currentMode=''
    footstep=0
    sound.setMode(!adventure?'idle':w.phase==='title'?'title':w.phase==='merchant'?'merchant':
      w.phase==='birth'?'birth':w.phase==='dusk'||w.phase==='eve'?'camp':'ending')
    scene.show(w,ui.active,w.phase==='birth'?{
    adventure,dna:w.dna[w.beings.length],job:ui.job,name:ui.name,xp:0,sold:false,trust:40,memories:[],
    }:undefined)
  }
  root.classList.toggle('adventure',adventure)
  root.classList.toggle('field-pointer',!!actionRun&&adventure&&!ui.modal)
  const custom=['chapter','settings','talk','camp','listen'].includes(ui.modal??'')
  root.innerHTML=adventure&&w.phase==='title'?titleScreen(hasSave(),choosing):
    view(w,custom?{...ui,modal:null}:ui,w.phase,actionRun?actionHud(actionRun,intro,lesson):undefined)
  if(custom){
    root.firstElementChild?.setAttribute('inert','')
    root.insertAdjacentHTML('beforeend',ui.modal==='chapter'?chapterCard(w):ui.modal==='settings'?settingsScreen(volume,w.wasd,w.shake,music):
      ui.modal==='listen'?dialogue(w,fireside(w)):ui.modal==='camp'?firelight(w,ui):dialogue(w,talking===-1?echoChoice(w,actionRun!.witness?.being):conversation(w,actionRun!.nodes,talking,actionRun!.selected?.being)))
    root.querySelectorAll<HTMLCanvasElement>('.echo-face').forEach(el=>scene.portrait(w.beings[Number(el.dataset.slot)],el))
  }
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
  let lastBeat=0
  closeCinema=playCinema(root,w,(being,canvas)=>scene.portrait(being,canvas),beat=>{
    lastBeat=beat
    if(beat===0)sound.play('ending')
    else if(beat===(adventure?7:6))sound.play('signal')
    else if(beat===2||beat===4)sound.play('evolve')
  },()=>{
    closeCinema=undefined
    w.cinemaSeen=true
    save()
    const credits=()=>{
      refresh(false)
      root.querySelector<HTMLElement>('[data-act=signal]')?.focus()
    }
    if(adventure&&lastBeat===9&&!w.teaserSeen){
      closeCinema=playMovie('ending',sound,()=>{
        closeCinema=undefined
        w.teaserSeen=true
        save()
        credits()
      })
    }else credits()
  })
}
function save(){
  if(lesson)return
  if(adventure&&w.phase==='title')return
  actionRun?.checkpoint()
  try { (adventure?localStorage:sessionStorage).setItem(checkpoint,JSON.stringify(w.snapshot())) } catch {/* Play continues without storage. */}
}
function fieldInteract(run:ActionRun){
  if(run.finished){if(!run.hp&&!run.lastBattle)activate('room-retry');return}
  if(w.story&&w.day===2&&!w.visiting&&!run.lastBattle)return
  const target=run.interactable
  if(!target)return
  clearInput()
  if(target.kind==='appeal'){run.interact();save();return}
  if(target.kind!=='node'&&target.kind!=='echo')return
  if(!run.objectiveOpen&&target.kind==='node'&&target.index!==1){
    run.roomMessage='둥지 곁의 그림자들을 먼저 막아야 합니다.'
    run.messageTime=2
    return
  }
  if(target.kind==='echo'&&run.region===4){
    if(run.anchor()){save();return}
    if(!run.seal?.ready)return
  }
  talking=target.kind==='echo'?-1:target.index
  run.active.action=.38
  run.active.casting='interact'
  ui.modal='talk'
  actionEvent({...(talking===-1?run.optionalSite!:run.markerPositions[talking]),kind:'node'})
  refresh(false)
}
function finishChapter(){
  clearInput()
  if(!w.discoveries.includes(w.day))w.discoveries.push(w.day)
  w.work(growthParty(w))
  if(w.phase!=='dusk')return
  // Keep the tutorial and equipment reward summaries. Other chapters show
  // their exact preview on the choice itself, so no second confirmation.
  const showGrowth=w.day===2||w.day===5
  if(!showGrowth)w.advance()
  actionRun=undefined
  ui.modal=null
  ui.active=[]
  sound.play(w.results.some(r=>r.gain.grew)?'evolve':'work')
  save()
  refresh()
  if(showGrowth)scene.evolve(w)
}
function activate(action:string){
  if(completed&&adventure)return
  const [key,arg]=action.split(':')
  if(lesson&&!['lesson-end','switch','sound','full'].includes(key))return
  ui.receipt=undefined
  let cue:Cue='select'
  let redraw=false
  switch(key){
    case 'chapter':
      if(ui.modal!=='chapter'||!w.story||!resolveChapter(w,+arg))return
      finishChapter()
      return
    case 'explore':
      if(ui.modal!=='chapter')return
      if(w.day===1)w.story=false
      w.roaming=true
      ui.modal=null
      break
    case 'story':
      if(!actionRun||w.visiting||w.phase!=='field'||lesson||w.day===2)return
      clearInput()
      w.story=true
      w.roaming=false
      ui.modal='chapter'
      break
    case 'tutorial':
      if(!adventure||w.day!==1||!actionRun||w.visiting||w.phase!=='field')return
      clearInput()
      save()
      ui.modal=null
      lesson=new Lesson(actionRun,actionEvent)
      actionRun=lesson.run
      checkpointClock=hudClock=footstep=0
      break
    case 'lesson-end':
      if(!lesson)return
      clearInput()
      actionRun=lesson.field
      actionRun.roomMessage=lesson.done?'연습 완료 · 동료와 함께 성소를 탐색하세요':'성소로 돌아왔습니다'
      actionRun.messageTime=2
      cue=lesson.done?'heal':'select'
      lesson=undefined
      checkpointClock=footstep=actionRun.clock
      hudClock=0
      break
    case 'start':
      if(adventure)choosing=true
      else {w.start();cue='birth';redraw=true}
      break
    case 'title-back':choosing=false;break
    case 'continue':
      w=resume();readOptions();redraw=true
      ui.job=jobs[w.beings.length%3];ui.name=names[w.beings.length%3]
      break
    case 'creator':
      w=freshWorld(resume().seed)
      readOptions()
      choosing=false
      w.story=true
      w.creator=arg==='male'?'male':'female'
      w.start()
      ui.job=jobs[0];ui.name=names[0];ui.listener=0
      sound.setMode('birth')
      save()
      closeCinema=playMovie('opening',sound,()=>{closeCinema=undefined;refresh();sound.play('birth')})
      return
    case 'home':
      save()
      activate('restart')
      return
    case 'settings':clearInput();ui.modal='settings';break
    case 'preset':w.wasd=arg==='wasd';writeOptions();break
    case 'shake':w.shake=!w.shake;writeOptions();break
    case 'interact':if(actionRun)fieldInteract(actionRun);return
    case 'travel':{
      if(ui.modal!=='map'||!actionRun||actionRun.finished||!w.canTravel(+arg))return
      clearInput()
      actionRun.checkpoint()
      if(!w.travel(+arg))return
      actionRun=undefined
      ui.modal=null
      cue='interact'
      break
    }
    case 'camp':
      if(!actionRun||actionRun.finished||!canCamp(w,actionRun.nodes))return
      clearInput()
      ui.active=growthParty(w)
      ui.modal='camp'
      w.roaming=false
      sound.setMode('camp')
      currentMode='camp'
      break
    case 'listen':ui.modal='listen';break
    case 'reply':{
      if(ui.modal==='listen'){
        shareFire(w,+arg)
        ui.modal='camp'
        cue='heal'
        break
      }
      const run=actionRun!
      const changed=talking===-1?collectEcho(w,run.witness?.being,+arg):resolveChoice(w,run.nodes,talking,run.selected?.being,+arg)
      ui.modal=null
      if(changed){
        cue=talking===-1?'heal':w.day===2?(['interact','heal','birth'] as const)[talking]:'work'
        if(talking===-1){
          run.releaseSeal()
          run.roomMessage=w.journal.at(-1)??''
          run.messageTime=3.3
          actionEvent({...run.active,kind:'heal',text:run.region===3?(+arg===1?'생명 에너지 +8':run.witness?'유대 +15':'결전 충전 +8%'):'기억 획득'})
        }else if(canCamp(w,run.nodes)&&(run.nodes.size===run.room.nodes.length||w.day===4)){
          w.roaming=false
          currentMode='camp'
          ui.active=growthParty(w)
          ui.modal='camp'
          sound.setMode('camp')
        }
      }
      break
    }
    case 'rest':ui.active=[];activate('work');return
    case 'sound':sound.toggle();ui.sound=sound.enabled;refresh(false);return
    case 'full':
      void (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{})
      return
    case 'help':case 'forge':case 'pause':case 'map':ui.modal=key;clearInput();break
    case 'train':actionRun?.setTraining(+arg);break
    case 'switch':
      actionRun?.select(+arg);hideIntro();break
    case 'room-retry':actionRun?.retry();break
    case 'memory':case 'gene':
      if(!ui.modal)reopening=action
      ui.listener=+arg;ui.modal='memory';break
    case 'close':
      if(ui.modal==='chapter'){activate('explore');return}
      if(ui.modal==='forge'&&w.story&&w.phase==='field'&&w.day!==2&&!w.visiting&&!w.roaming){
        ui.modal='chapter'
        break
      }
      if(ui.modal==='camp')w.roaming=true
      ui.modal=ui.modal==='listen'?'camp':null
      break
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
      redraw=!adventure;break
    case 'work':
      w.work(ui.active)
      if(w.phase!=='dusk')return
      ui.active=[];ui.modal=null;cue=adventure&&w.results.some(r=>r.gain.grew)?'evolve':'work';redraw=true;break
    case 'advance':w.advance();cue=w.phase==='eve'||w.phase==='merchant'?'danger':'select';redraw=true;break
    case 'offer':ui.offer=+arg;ui.modal='sale';break
    case 'refuse':case 'sell':w.bargain(key==='sell'?ui.offer:null);ui.modal=null;cue=key==='sell'?'deal':'work';redraw=true;break
    case 'gear':
      if(!w.canForge(arg as Gear))return
      if(adventure)ui.receipt=receipt(w,arg as Gear)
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
    case 'signal':
      if(adventure&&w.phase==='ending'&&w.cinemaSeen&&!w.teaserSeen){
        clearInput()
        closeCinema=playMovie('ending',sound,()=>{
          closeCinema=undefined
          w.teaserSeen=true
          w.signal()
          save()
          refresh()
          sound.play('signal')
        })
        return
      }
      w.signal();cue='signal';redraw=true;break
    case 'restart':
      clearTimeout(resolution);root.classList.remove('resolving')
      actionRun=undefined;clearInput();ui.modal=null;w=freshWorld(w.seed);readOptions();ui.active=[];ui.offer=0;ui.job=jobs[0];ui.name=names[0];redraw=true;break
  }
  sound.play(cue)
  save()
  refresh(redraw)
  if(adventure&&key==='sell'){
    clearTimeout(sealTimeout)
    root.classList.add('contract-seal')
    sealTimeout=window.setTimeout(()=>root.classList.remove('contract-seal'),1300)
  }
  if(adventure&&key==='work')scene.evolve(w)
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
  const action=(e.target as Element).closest<HTMLElement>('button,[data-act=interact]')?.dataset.act
  if(action)activate(action)
})
root.addEventListener('input',e=>{
  const input=e.target as HTMLInputElement
  if(input.id==='music'){
    music=Number(input.value)
    sound.setMusicVolume(music)
    root.querySelector('#music-value')!.textContent=music+'%'
    writeOptions()
  }
  if(input.id==='volume'){
    volume=Number(input.value)
    sound.setVolume(volume)
    root.querySelector('#volume-value')!.textContent=volume+'%'
    writeOptions()
  }
  if(input.id==='name'){
    ui.name=input.value
    root.querySelector<HTMLButtonElement>('[data-act=birth]')!.disabled=!ui.name.trim()
  }
})
const movementKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight'])
document.addEventListener('keydown',e=>{
  if(completed&&adventure)return
  if(e.isComposing||closeCinema||e.ctrlKey||e.metaKey||e.altKey)return
  if(adventure&&ui.modal&&e.code==='Space'&&actionRun){
    e.preventDefault()
    return
  }
  if(adventure&&ui.modal&&!e.repeat){
    if(ui.modal==='chapter'&&['KeyF','Digit1','Digit2'].includes(e.code)){
      e.preventDefault()
      root.querySelector<HTMLButtonElement>(e.code==='Digit2'?'[data-act="chapter:1"]':'[data-act="chapter:0"]')?.click()
      return
    }
    if(e.code==='KeyF'&&(ui.modal==='talk'||ui.modal==='camp')){
      const buttons=root.querySelectorAll<HTMLButtonElement>(ui.modal==='talk'?'[data-act^="reply:"]':'[data-act=work]')
      if(buttons.length===1){e.preventDefault();buttons[0].click()}
      return
    }
    if(ui.modal==='memory'){
      if(e.code==='KeyV'){
        e.preventDefault()
        root.querySelector<HTMLElement>('[data-dna-detail]')?.click()
        return
      }
      if(/^Digit[123]$/.test(e.code)){
        e.preventDefault()
        activate('gene:'+(Number(e.code.at(-1))-1))
        return
      }
    }
    if((ui.modal==='map'&&e.code==='KeyM')||(ui.modal==='forge'&&e.code==='KeyI')||(ui.modal==='memory'&&e.code==='Tab')){
      e.preventDefault();activate('close');return
    }
    if((ui.modal==='talk'||ui.modal==='listen')&&/^Digit[123]$/.test(e.code)){
      root.querySelector<HTMLButtonElement>('[data-act="reply:'+(Number(e.code.at(-1))-1)+'"]')?.click()
      return
    }
  }
  if(adventure&&actionRun&&!ui.modal){
    const run=actionRun
    if(e.code==='KeyH'||(lesson&&(e.code==='Escape'||e.code==='KeyF'&&lesson.done))){
      e.preventDefault()
      if(!e.repeat)activate(lesson?'lesson-end':'tutorial')
      return
    }
    if(lesson&&['KeyF','KeyT','KeyM','Tab','KeyI'].includes(e.code)){e.preventDefault();return}
    if(e.code!=='Escape'){
      const code=e.code
      const moving=w.wasd&&movementKeys.has(code)
      if(!w.wasd&&code.startsWith('Arrow')){e.preventDefault();return}
      if(!moving&&e.repeat)return
      e.preventDefault()
      if(moving){held.add(code);keepInput=false;tracking=false;return}
      if(code==='KeyF'){fieldInteract(run);return}
      if(code==='KeyT'&&canCamp(w,run.nodes)){activate('camp');return}
      if(code==='KeyN'){root.classList.toggle('minimap');return}
      if(run.finished)return
      if(code==='Tab'||code==='KeyI'||code==='KeyM'){
        clearInput()
        activate(code==='Tab'?'memory:'+(run.selected?.slot??0):code==='KeyI'?'forge':'map')
        return
      }
      if(/^Digit[123]$/.test(code)){activate('switch:'+(Number(code.at(-1))-1));return}
      if(code===(w.wasd?'KeyC':'KeyA')){run.recall();return}
      if(code===(w.wasd?'KeyX':'KeyS')){clearInput();return}
      if(code==='KeyJ'||(!w.wasd&&code==='KeyQ')){
        held.add(code)
        if(code==='KeyJ')keepInput=false
        bufferedAttack=.18
        return
      }
      const aim=keepInput||!w.wasd?pointerWorld():undefined
      if(code==='KeyL'||(!w.wasd&&code==='KeyD')){
        held.add('Guard')
        run.parry(aim?{x:aim.x-run.active.x,y:aim.y-run.active.y}:axis())
        return
      }
      if(code==='Space'){
        run.command('dodge',aim,aim?undefined:axis())
        return
      }
      const mapping:Record<string,Skill>=w.wasd
        ?{KeyQ:'q',KeyK:'dna',KeyE:'e',KeyR:'r'}
        :{KeyW:'q',KeyK:'dna',KeyE:'dna',KeyC:'e',KeyR:'r'}
      const skill=mapping[code]
      if(skill){queued=skill;bufferedSkill=.21}
      return
    }
  }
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
  if(adventure&&w.phase==='eve'&&!ui.modal&&e.code==='KeyI'){activate('forge');return}
  if(!classic&&!ui.modal&&(e.target as Element).id!=='name'){
    if(e.code==='Tab'&&actionRun){
      e.preventDefault()
      clearInput()
      activate('memory:'+(actionRun?.active.slot??0))
      return
    }
    if((!adventure&&e.code==='KeyE')||e.code==='KeyF'){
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
  pointer={x:event.clientX,y:event.clientY}
}
const overHud=(event:PointerEvent)=>(event.target as Element).closest(
  'button,.tools,.action-location,.action-party,.action-vitals,.action-skills,.action-objective,.action-keys,.action-sold,.action-interact,.action-map'
)
game.addEventListener('pointermove',event=>{
  if(adventure){
    if(!actionRun||ui.modal||overHud(event))return
    keepInput=true
  }
  trackPointer(event)
})
game.addEventListener('pointerdown',event=>{
  if(!actionRun||ui.modal||actionRun.finished||overHud(event))return
  if(adventure)event.preventDefault()
  trackPointer(event)
  hideIntro()
  keepInput=true
  if(event.button===0){
    const aim=pointerWorld()
    if(adventure){
      tracking=false
      bufferedAttack=0
      if(aim&&!actionRun.attackTarget(aim))actionRun.navigate(aim)
    }else{
      attacking=true
      actionRun.command('attack',aim)
    }
  }else if(event.button===2){
    if(adventure){
      attacking=false
      bufferedAttack=0
      tracking=true
      const aim=pointerWorld()
      if(aim)actionRun.navigate(aim)
    }else guarding=true
  }
})
game.addEventListener('contextmenu',event=>{if(actionRun&&!ui.modal)event.preventDefault()})
window.addEventListener('pointerup',event=>{
  if(event.button===0)attacking=false
  if(event.button===2){guarding=false;tracking=false}
})
window.addEventListener('pointercancel',clearInput)
window.addEventListener('keyup',e=>{
  held.delete(e.code)
  if(e.code==='KeyL'||e.code==='KeyD')held.delete('Guard')
})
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
