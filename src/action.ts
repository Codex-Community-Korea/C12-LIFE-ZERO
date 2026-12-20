import { resonance } from './resonance.ts'
import { subject } from './korean.ts'
import { attackDamage, creatorBeing, openingEnergy } from './combat-values.ts'
import { bond, stage, stats, terms, type Being, type World } from './engine.ts'
import { appearance } from './dna-appearance.ts'
import { bossNames, bossPattern, bossTitles } from './boss-patterns.ts'
import { createConfrontation, createSoldCompanion, type SoldCompanion } from './sold-companion.ts'
import { companionInstinct, formationAround } from './companion.ts'
import { echoSite } from './echoes.ts'
import { riftGoal } from './rift.ts'
import { clearLine, findRoute } from './navigation.ts'
import { adventureExpeditions, camp, ceiling, expeditions, floor, obstacles, span, throne, type Foe, type Point } from './expeditions.ts'

export type Skill = 'attack' | 'dodge' | 'dna' | 'q' | 'e' | 'r'
export type Event = Point & { kind: 'wave'|'swing'|'dash'|'hit'|'critical'|'parry'|'guard'|'heal'|'node'|'phase'|'defeat'|'victory'; text?: string; angle?: number; hue?: number; strike?:Strike }
export type Strike = { shape: 'circle'|'ray'|'ring'; x: number; y: number; angle: number; range: number; time: number; damage: number; name: string; parryable?: boolean; width?:number; inner?:number; opening?:number; recovery?:number; lunge?:number }
type Body = Point & { vx: number; vy: number; angle: number; radius: number; flash: number }
export type Companion = Body & { casting?:Skill|'interact'; being: Being; slot: number; cooldown: number; dash: number; invuln: number; action: number; guarding: boolean;
  comboTime:number; counter:boolean; parry:number; parryLock:number; dodgeLock:number; poise:number; guardBreak:number; skills: Record<'q'|'e'|'r'|'dna',number>; combo: number; behavior: string }
export type Enemy = Body & { id: number; type: Foe; hp: number; max: number; home: Point; cooldown: number;
  tell?: Strike; retreat: number; state: '순찰'|'추격'|'예고'|'후퇴'; pattern: number; exposed: number; marked: number }
const speed = {warrior:246,farmer:229,miner:218}
const ranges = {warrior:140,farmer:204,miner:127}
const foes = {
  stalker:{hp:48,speed:132,range:105,damage:12,windup:.64,rest:1.23,radius:23,name:'사슬 정찰병'},
  archer:{hp:42,speed:104,range:355,damage:11,windup:.86,rest:1.65,radius:19,name:'별빛 궁수'},
  warden:{hp:88,speed:87,range:124,damage:19,windup:.91,rest:1.76,radius:34,name:'잿빛 수호령'},
  shade:{hp:57,speed:168,range:94,damage:14,windup:.52,rest:1.18,radius:22,name:'그림자 추격자'},
  sovereign:{hp:terms.bossHp,speed:104,range:190,damage:32,windup:.9,rest:1.53,radius:55,name:'질서의 지배자'},
}
export const foeName = (foe: Foe) => foes[foe].name
const distance = (a: Point, b: Point) => Math.hypot(a.x-b.x,a.y-b.y)
const heading = (a: Point, b: Point) => Math.atan2(b.y-a.y,b.x-a.x)
const clamp = (x:number, low:number, high:number) => Math.max(low,Math.min(x,high))
const angularDistance = (a:number,b:number) => Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))
const body = (x:number,y:number,radius:number):Body => ({x,y,radius,vx:0,vy:0,angle:0,flash:0})

// Save volatile combat timing separately from inherited DNA and memories.
// Characters are reattached by slot. No copied Being can enter a roster.
function combatState(c:Companion){
  const {being:_being,...state}=c
  return {...state,skills:{...state.skills}}
}
export type SimulationSnapshot={
  counterHold?:number
  reveal?:number
  drain?:number
  bossMark?:number
  bodies:ReturnType<typeof combatState>[]
  extras:Enemy[]
  charge:number
  parries:number
  support:number
  intercept:number
  recall:number
  discoveries:number[]
  shield:boolean
  sealSlot?:number
  fieldTime?:number
  lastPulse?:number
}

function member(being:Being,slot:number):Companion {
  return {
    ...body(0,0,21),being,slot,cooldown:0,dash:0,invuln:0,action:0,guarding:false,
    skills:{q:0,e:0,r:0,dna:0},parry:0,parryLock:0,dodgeLock:0,poise:100,guardBreak:0,
    combo:0,comboTime:0,counter:false,behavior:'동행',
  }
}

function creator(world:World) {
  const hero=member(creatorBeing(world),-1)
  hero.behavior='조작 중'
  return hero
}

export class ActionRun {
  readonly world: World
  readonly lastBattle: boolean
  readonly chapter: typeof throne
  readonly event: (event: Event) => void
  readonly roster: Companion[]
  readonly solids: ReturnType<typeof obstacles>
  maxLife: number
  enemies: Enemy[] = []
  roomIndex: number
  nodes = new Set<number>()
  active: Companion
  hp: number
  charge = 25
  clock = 0
  hitstop = 0
  shield: boolean
  bossPhase = 1
  reveal = 0
  drain = 0
  cracks = 0
  soldActor?:SoldCompanion
  soldActors:SoldCompanion[]=[]
  private chosen?: Companion
  private route:Point[]=[]
  private requested?: Point
  private counterHold=0
  private focus?: Enemy|SoldCompanion
  get lockedTarget(){return this.focus}
  private recallTime=0
  private scoutMarks=new Set<number>()
  private followRoutes=new Map<Companion,Point[]>()
  private bodies:Companion[]
  parries = 0
  finished = false
  roomMessage = ''
  messageTime=0
  private nextId = 0
  private lastPulse=-1
  // The paired seal is optional. Solo Creators leave a projection on the
  // first plate. A summoned partner has to physically walk there and stay.
  private sealSlot?:number
  get seal(){
    if(this.region!==4||this.lastBattle||this.sealSlot===undefined||!this.optionalSite?.available)return
    const keeper=this.roster.find(b=>b.slot===this.sealSlot)
    const scout=keeper&&(keeper.being.dna.personality===2||keeper.being.dna.personality===3)
    const ready=!keeper||distance(keeper,this.optionalSite)<45
    const destination=scout?{x:344,y:372}:{x:812,y:648}
    return {...destination,keeper,ready,scout}
  }
  anchor(){
    if(this.region!==4||this.interactable?.kind!=='echo'||this.seal)return false
    this.sealSlot=this.selected?.slot??-1
    this.recallTime=0
    this.followRoutes.clear()
    this.event({...this.active,kind:'node',text:this.selected?'첫 번째 별':'빛의 분신'})
    return true
  }
  get witness(){return this.seal?.keeper??this.selected}
  releaseSeal(){this.sealSlot=undefined}
  get region(){return this.lastBattle?7:this.world.region}
  private get forestBattle(){return this.world.adventure&&this.world.story&&this.region===2&&!this.world.visiting}
  get optionalSite(){
    if(this.rehearsal||this.forestBattle||!this.world.adventure||this.lastBattle)return
    return echoSite(this.world)
  }
  get hazard(){
    const site=this.optionalSite
    if(!site?.available||this.region===1)return
    const pulse=this.seal??site
    const phase=this.clock%4.5
    return {x:pulse.x,y:pulse.y,r:64,warning:phase>=2.87&&phase<4.02,danger:phase>=4.02}
  }
  private supportCooldown = 0
  private roomFood: number
  private roomLife: number
  private roomShield: boolean
  private selectedForWork: number[]
  private completedRoom = false
  private interceptTime = 0

  readonly rehearsal:boolean
  constructor(world: World, notify: (event: Event) => void, rehearsal=false) {
    this.rehearsal=rehearsal
    this.world = world
    this.lastBattle = world.phase==='battle'
    this.chapter = this.lastBattle ? throne : (world.adventure?adventureExpeditions[world.region-1]:expeditions[world.day-1])
    this.event = notify
    this.roomIndex = this.lastBattle ? 0 : Math.min(world.expeditionRoom,this.chapter.rooms.length-1)
    this.maxLife = world.power.life
    if(this.lastBattle)world.beginActionBattle()
    if(this.lastBattle&&world.adventure)this.charge=openingEnergy(world)
    this.hp = this.lastBattle ? world.hp : world.expeditionLife ?? this.maxLife
    if(this.lastBattle)this.bossPhase=this.form(world.enemy)
    this.shield = this.lastBattle ? world.shield : world.allies.some(b=>b.dna.genes.trait==='protective'&&bond(b)>=30)
    this.roomFood = world.food
    this.roomLife = this.hp
    this.roomShield = this.shield
    this.solids = this.chapter.rooms.flatMap((room,index)=>obstacles(index,room))
    this.roster = (this.lastBattle?world.allies:world.party).map(being=>member(being,world.beings.indexOf(being)))
    this.active = world.adventure?creator(world):this.roster[0]
    this.active.behavior='조작 중'
    this.bodies=world.adventure?[this.active,...this.roster]:this.roster
    this.chosen=this.roster[0]
    const dayOrder=world.expeditionTraining??[[0,1],[1,2],[2,0]][(world.day-1)%3]
    this.selectedForWork = dayOrder.filter(slot=>this.roster.some(a=>a.slot===slot))
    if(this.selectedForWork.length<2)this.selectedForWork=this.roster.slice(0,2).map(a=>a.slot)
    this.spawn(true)
    const field=world.fieldSave
    if(world.adventure&&!this.lastBattle&&field){
      const x=clamp(field.x,44,this.edge-35),y=clamp(field.y,ceiling+21,floor-21)
      if(Number.isFinite(x)&&Number.isFinite(y)&&!this.blocked(x,y,21)){
        this.active.x=x
        this.active.y=y
        this.roster.forEach((c,i)=>{
          const spot=this.path(this.active,{x:x-75,y:y+(i-1)*78}).at(-1)??this.active
          c.x=spot.x
          c.y=spot.y
        })
      }
      this.nodes=new Set(field.nodes.filter(index=>!!this.room.nodes[index]))
      if(field.cleared)this.enemies=[]
      if(field.selected!==undefined)this.select(field.selected)
    }
    if(world.visiting&&!this.lastBattle){
      this.nodes=new Set(this.room.nodes.map((_,i)=>i))
      this.enemies=[]
    }
    const boss=this.boss
    if(boss){
      const restore=world.actionProgress
      if(restore){
        const numbers=[restore.elapsed,restore.charge,restore.pattern,restore.bossX,restore.bossY,restore.slot,restore.x,restore.y]
        if(numbers.every(Number.isFinite)){
          this.clock=clamp(restore.elapsed,0,36000)
          this.charge=clamp(restore.charge,0,100)
          boss.pattern=Math.max(0,Math.floor(restore.pattern))
          this.cracks=restore.cracks===1&&this.bossPhase>1?1:0
          boss.x=clamp(restore.bossX,80,span-80)
          boss.y=clamp(restore.bossY,ceiling+55,floor-55)
          if(typeof restore.bossCooldown==='number'&&Number.isFinite(restore.bossCooldown))
            boss.cooldown=clamp(restore.bossCooldown,0,3)
          if(typeof restore.bossExposed==='number'&&Number.isFinite(restore.bossExposed))
            boss.exposed=clamp(restore.bossExposed,0,1.75)
          const tell=restore.bossTell
          if(tell&&['circle','ring','ray'].includes(tell.shape)&&[tell.x,tell.y,tell.angle,tell.range,tell.time,tell.damage].every(Number.isFinite)
             &&tell.time>0&&tell.time<=2&&tell.range>0&&tell.range<=700&&tell.damage>=0&&tell.damage<=60){
            boss.tell={...tell}
            boss.angle=tell.angle
          }
          this.select(restore.slot)
          this.active.x=clamp(restore.x,44,span-44)
          this.active.y=clamp(restore.y,ceiling+21,floor-21)
        }
      }
      if(world.adventure){
        this.soldActors=createConfrontation(world,boss)
        if(!this.confronting&&!restore){
          this.reveal=1.1
          boss.cooldown=this.reveal
        }
        if(this.confronting&&!restore){
          const first=this.soldActors[0]
          this.roomMessage=first.being.name+(first.state==='revenge'?'  “내 값은 얼마였어?”':'  “그 목소리… 기억나요.”')
          this.messageTime=3.6
        }
      }else{
        this.soldActor=createSoldCompanion(world,boss,world.actionSold)
        this.soldActors=this.soldActor?[this.soldActor]:[]
      }
      const returned=this.roster.find(a=>a.being.sold)
      if(returned){returned.x=boss.x-108;returned.y=boss.y-86}
    }
    const simulation=this.lastBattle?world.actionProgress?.simulation:field?.simulation
    if(world.adventure&&simulation)this.restoreSimulation(simulation)
  }
  private simulation():SimulationSnapshot{
    return {
      bossMark:this.boss?.marked,counterHold:this.counterHold,reveal:this.reveal,drain:this.drain,
      bodies:this.bodies.map(combatState),
      extras:this.enemies.filter(e=>e.type!=='sovereign'&&e.hp>0)
        .map(e=>({...e,tell:e.tell?{...e.tell}:undefined})),
      sealSlot:this.sealSlot,fieldTime:this.clock,lastPulse:this.lastPulse,
      charge:this.charge,parries:this.parries,support:this.supportCooldown,
      intercept:this.interceptTime,recall:this.recallTime,discoveries:[...this.scoutMarks],shield:this.shield,
    }
  }
  private restoreSimulation(data:SimulationSnapshot){
    if(!Array.isArray(data.bodies)||!Array.isArray(data.extras)||
      ![data.charge,data.parries,data.support,data.intercept,data.recall].every(Number.isFinite))return
    for(const b of this.bodies){
      const entry=data.bodies.find(c=>c?.slot===b.slot)
      if(!entry?.skills||![entry.x,entry.y,entry.action,entry.cooldown,entry.dash,
        entry.skills.q,entry.skills.e,entry.skills.dna,entry.skills.r].every(Number.isFinite)||
        this.blocked(entry.x,entry.y,b.radius))continue
      Object.assign(b,entry,{being:b.being,skills:{...entry.skills},guarding:false})
    }
    if(data.extras.length<=3&&data.extras.every(e=>e&&e.type!=='sovereign'&&Object.hasOwn(foes,e.type)&&
        [e.id,e.x,e.y,e.hp,e.home?.x,e.home?.y].every(Number.isFinite))){
      this.enemies=this.enemies.filter(e=>e.type==='sovereign')
      for(const e of data.extras){
        this.enemies.push({...e,tell:e.tell?{...e.tell}:undefined})
        this.nextId=Math.max(this.nextId,e.id+1)
      }
    }
    if(!this.lastBattle){
      if(Number.isFinite(data.fieldTime))this.clock=Math.max(0,data.fieldTime!)
      if(Number.isInteger(data.lastPulse))this.lastPulse=data.lastPulse!
      if(data.sealSlot===-1||this.roster.some(b=>b.slot===data.sealSlot))this.sealSlot=data.sealSlot
    }
    this.charge=data.charge
    this.parries=data.parries
    this.supportCooldown=data.support
    this.interceptTime=data.intercept
    this.recallTime=data.recall
    if(Array.isArray(data.discoveries))this.scoutMarks=new Set(data.discoveries)
    this.shield=data.shield
    if(this.boss&&!this.confronting){
      if(Number.isFinite(data.counterHold))this.counterHold=clamp(data.counterHold!,0,.32)
      if(Number.isFinite(data.reveal))this.reveal=clamp(data.reveal!,0,this.bossPhase===1?1.1:.9)
      if(Number.isFinite(data.drain))this.drain=clamp(data.drain!,0,100)
    }
    if(this.boss&&Number.isFinite(data.bossMark))this.boss.marked=clamp(data.bossMark!,0,3.1)
  }
  get selected(){return this.world.adventure?this.chosen:this.active}
  get confronting(){return this.world.adventure&&this.soldActors.some(actor=>!actor.resolved)}
  get targetPoint(){return this.route.at(-1)}
  private path(start:Point,end:Point){
    return findRoute(start,end,this.solids,21,this.roomIndex*span,(this.roomIndex+1)*span)
  }
  navigate(goal:Point){
    if(this.finished||!this.world.adventure)return
    this.cancelTarget()
    // Retain a planned detour while dragging across the same projected wall.
    // Replan when an impulse displaces the Creator, even for a stationary aim.
    if(this.requested&&distance(this.requested,goal)<1.5&&
       (this.route.length||distance(this.active,this.requested)<1.5))return
    this.requested={...goal}
    this.route=this.path(this.active,goal)
    if(this.route.length===1&&distance(this.active,this.route[0])<.1)this.route=[]
  }
  stop(){this.focus=undefined;this.route=[];this.requested=undefined}
  cancelTarget(){if(this.focus)this.stop()}
  private targets(): (Enemy|SoldCompanion)[]{
    return this.confronting?this.soldActors.filter(s=>!s.resolved):this.enemies.filter(e=>e.hp>0)
  }
  attackTarget(aim:Point){
    if(!this.world.adventure||this.finished)return false
    // Aim at the sprite's body or its feet. Keep different-sized foes
    // individually selectable even when the silhouettes overlap.
    const score=(target:Enemy|SoldCompanion)=>{
      const dx=aim.x-target.x,dy=aim.y-target.y
      const body=Math.hypot(dx,dy-clamp(dy,-target.radius*2.8,0))
      if('type' in target&&target.type==='sovereign'){
        // The crown and the raised wings are wide above a narrow footprint.
        const wings=Math.hypot(dx/116,(dy+120)/116)
        if(wings<=1)return Math.min(body,wings*target.radius)
      }
      return body
    }
    const target=this.targets().filter(t=>score(t)<=t.radius+17)
      .sort((a,b)=>score(a)-score(b)||distance(a,aim)-distance(b,aim))[0]
    if(!target)return false
    this.stop()
    this.focus=target
    this.pursue()
    return true
  }
  // A ground command owns locomotion. Only clicking an opponent grants
  // permission to chase. An unselected melee target never changes the path.
  private defendInPlace(){
    const b=this.active
    // Sold lives require an explicit decision to strike the chain or call their name.
    if(!this.world.adventure||this.confronting||this.route.length||b.action>0||b.cooldown>0||b.guarding||this.reveal>0)return
    const target=this.enemies.filter(t=>t.hp>0&&distance(b,t)<=ranges[b.being.job]+t.radius&&clearLine(b,t,this.solids,1))
      .sort((a,c)=>distance(a,b)-distance(c,b))[0]
    if(target)this.autoStrike(target)
  }
  private autoStrike(target:Enemy|SoldCompanion){
    if('type' in target&&target.type==='sovereign'){
      // Leave the first moment of a parry opening for a deliberate skill.
      if(this.counterHold>0||this.needsOpening)return
    }
    this.command('attack',target)
  }
  private barrier(e:Enemy){
    return this.bossPhase===1?Math.floor(e.max*.65):this.bossPhase===2?Math.floor(e.max*.30):0
  }
  private pursue(){
    const b=this.active
    const targets=this.targets()
    if(!this.focus||!targets.includes(this.focus)){
      this.stop()
      this.focus=targets.sort((a,c)=>distance(b,a)-distance(b,c))[0]
    }
    const target=this.focus
    if(!target||b.guarding||b.dash>0)return
    const chain='chains' in target
    const range=chain?108:ranges[b.being.job]+target.radius-8
    if(distance(b,target)>range||!clearLine(b,target,this.solids,1)){
      const end=this.targetPoint
      if(!end||distance(end,target)>20)this.route=this.path(b,target)
      return
    }
    this.route=[]
    if(b.action<=0)b.angle=heading(b,target)
    if(b.cooldown<=0&&this.reveal<=0&&(!chain||target.vulnerable>0))this.autoStrike(target)
  }
  recall(){
    this.releaseSeal()
    if(this.finished||!this.world.adventure||!this.roster.length)return
    this.recallTime=2.8
    this.followRoutes.clear()
    this.event({...this.active,kind:'node',text:'재집결'})
  }
  get bossTitle(){return bossTitles[this.bossPhase-1]}
  get bossName(){return bossNames[this.bossPhase-1]}
  checkpoint(){
    if(this.world.adventure&&this.world.phase==='field'&&!this.finished&&this.chapter===adventureExpeditions[this.region-1]){
      this.world.fieldSave={x:this.active.x,y:this.active.y,nodes:[...this.nodes],cleared:!this.enemiesLeft,selected:this.selected?.slot,simulation:this.simulation()}
      this.world.expeditionLife=this.hp
      return
    }
    const boss=this.boss
    if(!boss||this.world.phase!=='battle')return
    this.world.hp=this.hp
    this.world.actionSold=this.soldActor?.snapshot()
    if(this.world.adventure)this.world.actionSoldGroup=this.soldActors.map(actor=>actor.snapshot())
    this.world.actionProgress={elapsed:this.clock,charge:this.charge,pattern:boss.pattern,bossX:boss.x,bossY:boss.y,cracks:this.cracks,
      bossCooldown:Math.max(0,boss.cooldown),bossExposed:Math.max(0,boss.exposed),bossTell:boss.tell?{...boss.tell}:undefined,
      slot:this.selected?.slot??-1,x:this.active.x,y:this.active.y,simulation:this.world.adventure?this.simulation():undefined}
  }
  get room(){return this.chapter.rooms[this.roomIndex]}
  get edge(){return this.chapter.rooms.length*span}
  get enemiesLeft(){return this.enemies.filter(enemy=>enemy.hp>0).length}
  get objectiveOpen(){
    if(this.forestBattle)return this.enemiesLeft===0
    if(this.room.objective==='relay')return true
    if(this.room.objective==='captain')return !this.enemies.some(e=>e.type==='warden'&&e.hp>0)
    return this.enemiesLeft===0
  }
  get boss(){return this.enemies.find(a=>a.type==='sovereign')}
  get needsOpening(){
    const boss=this.boss
    return !!boss&&this.world.adventure&&boss.exposed<=0&&boss.hp<=this.barrier(boss)+1
  }
  get training(){return this.selectedForWork}
  get markerPositions(){return this.rehearsal||this.forestBattle?[]:this.room.nodes.map(n=>({x:n.x+this.roomIndex*span,y:n.y+this.room.y}))}
  private get appealTarget(){
    return this.soldActors.filter(actor=>actor.canAppeal(this.active,this.bossPhase))
      .sort((a,b)=>distance(this.active,a)-distance(this.active,b))[0]
  }
  get interactable(){
    if(this.finished)return null
    if(this.lastBattle){
      const sold=this.appealTarget
      return sold
        ? {kind:'appeal',label:sold.state==='resisted'?sold.being.name+'의 사슬 끊기':sold.being.name+' 부르기'} as const : null
    }
    if(this.world.adventure){
      const site=this.optionalSite
      const seal=this.seal
      if(seal&&distance(this.active,seal)<65)return {kind:'echo',label:seal.ready?'두 별 잇기':'동료가 이동 중입니다'} as const
      if(!seal&&site?.available&&distance(this.active,site)<77)return {kind:'echo',label:site.label} as const
      const index=this.markerPositions.findIndex((p,i)=>!this.nodes.has(i)&&distance(this.active,p)<88)
      return index<0?null:{kind:'node',index,label:this.room.labels![index]} as const
    }
    if(this.roomIndex===0&&distance(this.active,camp)<90&&!this.enemies.some(e=>e.state!=='순찰'&&e.hp>0))
      return {kind:'camp',label:'별빛 대장간'} as const
    const index = this.markerPositions.findIndex((p,i)=>!this.nodes.has(i)&&distance(this.active,p)<80)
    if(index===-1)return null
    return !this.objectiveOpen ? {kind:'locked',label:'수호령들을 먼저 물리치세요'} as const :
      {kind:'node',index,label:this.room.nodes.length===1?'봉인석 밝히기':'봉인 매듭 풀기'} as const
  }
  setTraining(slot:number){
    if(!this.roster.some(a=>a.slot===slot))return
    if(this.training.includes(slot))this.selectedForWork=this.training.filter(n=>n!==slot)
    else if(this.training.length<2)this.selectedForWork=[...this.training,slot]
    else this.selectedForWork=[this.training[1],slot]
    this.world.expeditionTraining=[...this.training]
  }
  select(slot:number){
    const chosen=this.roster.find(a=>a.slot===slot)
    if(!chosen)return
    if(this.world.adventure){
      this.chosen=chosen
      return
    }
    if(chosen===this.active||this.active.dash>0)return
    this.active.guarding=false
    this.active.behavior='동행'
    this.active=chosen
    this.active.behavior='조작 중'
  }
  interact(){
    const target=this.interactable
    if(target?.kind==='camp')return 'forge'
    if(target?.kind==='appeal'){
      const sold=this.appealTarget
      const change=sold?.appeal(this.active,this.bossPhase)
      if(change&&sold){
        if(this.world.adventure){
          this.active.action=.35
          this.active.casting='interact'
          this.release(sold)
          return
        }
        this.roomMessage=change==='rescued'?subject(sold.being.name)+' 자신의 뜻으로 곁에 섭니다.':subject(sold.being.name)+' 지배자의 명령에 저항합니다.'
        this.messageTime=3.5
        this.event({...sold,kind:change==='rescued'?'heal':'node',text:sold.label})
        this.checkpoint()
      }
      return
    }
    if(this.world.adventure||target?.kind!=='node')return
    this.nodes.add(target.index)
    this.event({...this.markerPositions[target.index],kind:'node',text:'봉인 해제'})
    if(this.nodes.size!==this.room.nodes.length)return
    this.completedRoom=true
    this.roomMessage=this.room.clear
    this.messageTime=4
    if(this.roomIndex===this.chapter.rooms.length-1){
      const slots=this.training.length ? this.training : [this.active.slot]
      this.world.work(slots)
      this.finish(true)
    }else{
      this.world.expeditionRoom=this.roomIndex+1
      this.world.expeditionLife=Math.min(this.maxLife,this.hp+20)
    }
  }
  retry(){
    // A resumed expedition may have been saved at one HP. Retry from a fresh
    // encounter without respending any irreversible decisions.
    this.hp=this.world.adventure?this.maxLife:this.roomLife
    this.world.food=this.roomFood
    this.finished=false
    this.charge=25
    this.shield=this.roomShield
    this.supportCooldown=0
    this.interceptTime=0
    this.spawn(true)
  }
  syncGear(){
    const previous=this.maxLife
    this.maxLife=this.world.power.life
    this.hp=clamp(this.hp+this.maxLife-previous,1,this.maxLife)
    this.roomLife=clamp(this.roomLife+this.maxLife-previous,1,this.maxLife)
  }
  private spawn(reposition:boolean){
    const offset=this.roomIndex*span
    this.stop()
    this.followRoutes.clear()
    this.scoutMarks.clear()
    if(reposition)this.bodies.forEach((b,i)=>{
      const y=this.world.adventure&&i?(i-2)*79:i*42
      Object.assign(b,body(offset+112-i*20,clamp(this.room.y+y,ceiling+21,floor-21),21),{
        cooldown:0,dash:0,invuln:0,action:0,combo:0,comboTime:0,counter:false,guarding:false,
        parry:0,parryLock:0,dodgeLock:0,poise:100,guardBreak:0,skills:{q:0,e:0,r:0,dna:0},
      })
    })
    if(!this.world.adventure)this.nodes.clear()
    this.completedRoom=false
    this.enemies=this.room.enemies.map((kind,i)=>{
      if(kind==='sovereign')return this.spawnFoe(kind,644,545)
      const pattern=[{x:500,y:-107},{x:672,y:90},{x:762,y:-128},{x:765,y:92}]
      const pos=pattern[i]
      return this.spawnFoe(kind,offset+pos.x,clamp(this.room.y+pos.y,ceiling+34,floor-34))
    })
    if(this.forestBattle&&!this.rehearsal){
      for(const [x,y] of [[585,502],[776,418]]){
        const foe=this.spawnFoe('shade',x,y)
        foe.hp=foe.max=35
        this.enemies.push(foe)
      }
    }
    this.roomFood=this.world.food
    this.roomLife=this.hp
    this.roomShield=this.shield
  }
  spawnPractice(){
    if(!this.rehearsal||this.enemiesLeft)return
    const a=this.active
    const next=this.enemies.length>0
    const foe=this.spawnFoe('stalker',next?a.x+(a.x<700?155:-155):425,next?a.y:422)
    foe.max=foe.hp=25
    this.enemies=[foe]
    this.event({...foe,kind:'node'})
    return foe
  }
  spawnFoe(type:Foe,x:number,y:number):Enemy{
    const spec=foes[type]
    const hp=type==='sovereign'?this.world.enemy:spec.hp+4*(this.world.day-1)
    const candidates=[0,-42,42,-84,84,-126,126].flatMap(dy=>[0,-48,48,-96,96].map(dx=>({
      x:clamp(x+dx,this.roomIndex*span+spec.radius+25,(this.roomIndex+1)*span-spec.radius-22),
      y:clamp(y+dy,ceiling+spec.radius,floor-spec.radius),
    })))
    const home=candidates.find(p=>!this.blocked(p.x,p.y,spec.radius+6))??{x,y}
    return {...body(home.x,home.y,spec.radius),id:this.nextId++,type,hp,max:type==='sovereign'?spec.hp:hp,home,
      cooldown:.7,retreat:0,state:'순찰',pattern:0,exposed:0,marked:0}
  }
  private blocked(x:number,y:number,radius:number){
    return this.solids.some(s=>Math.hypot(x-s.x,y-s.y)<s.r+radius)
  }
  private move(b:Body, dx:number, dy:number){
    const minX=this.roomIndex*span+b.radius+23
    const maxX=this.completedRoom?this.edge-b.radius-15:(this.roomIndex+1)*span-b.radius-14
    const x=clamp(b.x+dx,minX,maxX)
    const y=clamp(b.y+dy,ceiling+b.radius,floor-b.radius)
    if(this.world.adventure&&!this.blocked(x,y,b.radius)){
      b.x=x
      b.y=y
      return
    }
    if(!this.blocked(x,b.y,b.radius))b.x=x
    if(!this.blocked(b.x,y,b.radius))b.y=y
  }
  private steer(b:Body, angle:number, rate:number, dt:number){
    let turn=angle
    const ahead={x:b.x+Math.cos(angle)*70,y:b.y+Math.sin(angle)*70}
    const solid=this.solids.find(s=>distance(ahead,s)<s.r+b.radius)
    if(solid)turn=angle+(angularDistance(angle+.9,heading(b,solid))>angularDistance(angle-.9,heading(b,solid))?1:-1)*1.12
    const before={x:b.x,y:b.y}
    this.move(b,Math.cos(turn)*rate*dt,Math.sin(turn)*rate*dt)
    if(distance(b,before)<rate*dt*.15){
      const side=turn===angle?1:Math.sign(turn-angle)
      for(const next of [angle+side*1.58,angle-side*1.58]){
        this.move(b,Math.cos(next)*rate*dt,Math.sin(next)*rate*dt)
        if(distance(b,before)>rate*dt*.15)break
      }
    }
  }
  face(axis:Point){
    if(this.active.dash<=0&&Math.hypot(axis.x,axis.y)>.1)this.active.angle=Math.atan2(axis.y,axis.x)
  }
  parry(axis?:Point){
    const b=this.active
    if(this.finished||b.dash>0||b.parryLock>0||b.guardBreak>0)return
    if(axis)this.face(axis)
    b.action=Math.min(b.action,.13)
    b.parry=.20
    b.parryLock=.63
    b.guarding=true
  }
  command(skill: Skill, aim?: Point, axis?: Point){
    // The old expedition skill slots remain serializable for v1 saves.
    if(this.finished||this.world.adventure&&(skill==='e'||skill==='r'))return
    const b=this.active
    if(b.dash>0)return
    if(skill==='dodge'){
      if(b.dodgeLock>0)return
      // Dodge interrupts the approach, then resumes the selected duel.
      this.route=[]
      this.requested=undefined
      b.casting='dodge'
      if(this.world.adventure&&aim)b.angle=heading(b,aim)
      if(axis&&Math.hypot(axis.x,axis.y)>.1)b.angle=Math.atan2(axis.y,axis.x)
      b.dash=.24
      b.dodgeLock=.76
      b.invuln=Math.max(b.invuln,.24)
      b.action=.18
      b.guarding=false
      this.event({...b,kind:'dash',angle:b.angle})
      return
    }
    if(this.reveal>0&&this.world.adventure)return
    if(b.guarding||(b.action>.13&&!(this.world.adventure&&b.casting==='attack'&&skill!=='attack')))return
    if(this.world.adventure){
      const targets=this.targets()
      if(this.focus&&targets.includes(this.focus))aim=this.focus
      else{
        const near=targets.filter(e=>distance(b,e)<265)
          .sort((a,c)=>distance(a,aim??b)-distance(c,aim??b))[0]
        if(near&&(!aim||distance(aim,near)<near.radius+76))aim=near
      }
    }
    if(aim&&(aim===this.focus||distance(aim,b)>12))b.angle=heading(b,aim)
    if(skill==='attack'){
      if(b.cooldown>0)return
      b.cooldown=this.world.adventure?.35:.42
      b.casting=skill
      b.action=.22
      b.combo=(b.comboTime>0?b.combo+1:1)%3
      b.comboTime=1.15
      const critical=b.counter||b.combo===0
      b.counter=false
      this.sweep(b,ranges[b.being.job],critical?1.32:1,.92,critical)
      return
    }
    if(b.skills[skill]>0||(skill==='r'&&this.charge<100))return
    b.casting=skill
    const job=b.being.job
    if(skill==='dna'){
      const refuses=this.world.adventure&&this.selected&&this.hp<this.maxLife*.35&&this.selected.being.trust<50&&
        companionInstinct(this.selected.being,b.being).grief
      if(!this.selected||refuses){
        if(refuses){
          this.roomMessage=this.selected?.being.name+'  “싫어요. 또 누군가를 잃고 싶진 않아요.”'
          this.messageTime=2.8
        }
        b.skills.dna=this.world.adventure?5:7.4
        b.action=.31
        this.heal(9)
        this.sweep(b,210,1.8,Math.PI,false,true)
        return
      }
      const partner=this.selected.being
      const {trait}=partner.dna.genes
      const effect=resonance(partner)
      if(effect.heal)this.heal(effect.heal)
      b.poise=Math.min(100,b.poise+effect.poise)
      this.charge=Math.min(100,this.charge+effect.charge)
      b.skills.dna=this.world.adventure?5:trait==='fierce'?5.5:7.4
      b.action=.31
      if(effect.invuln){
        b.invuln=Math.max(b.invuln,effect.invuln)
        b.counter=true
        this.event({...b,kind:'guard',text:'보호 본능'})
      }
      const arc=trait==='protective'?Math.PI:trait==='fierce'?1.27:.9
      this.sweep(b,effect.reach,effect.mult,arc,trait==='fierce',trait!=='protective')
      return
    }
    if(skill==='q'){
      b.skills.q=this.world.adventure?3:4.2
      b.action=.27
      const reach={warrior:226,farmer:325,miner:173}[job]
      this.sweep(b,reach,this.world.adventure?2.4:1.9,job==='farmer'?.52:1.23,false,true)
      if(job==='warrior'){
        const steps=this.world.adventure?8:1
        for(let i=0;i<steps;i++)this.move(b,Math.cos(b.angle)*56/steps,Math.sin(b.angle)*56/steps)
      }
      return
    }
    if(skill==='e'){
      if(job==='farmer'){
        if(this.world.food<2||this.hp>=this.maxLife)return
        this.world.food-=2
        this.heal(24+stats(b.being).recovery)
      }else if(job==='miner'){
        b.invuln=.76
        this.event({...b,kind:'guard',text:'암석 방벽'})
        this.sweep(b,146,1.4,Math.PI,false)
      }else{
        const guard=b.invuln
        b.invuln=Math.max(.44,guard)
        b.counter=true
        this.sweep(b,145,1.28,Math.PI,false)
      }
      b.skills.e=8
      b.action=.22
      return
    }
    this.charge=0
    b.skills.r=10
    b.action=.36
    b.invuln=.56
    this.sweep(b,276,2.7+this.world.links.length*.3,Math.PI,true)
    this.heal(13+this.world.links.length*5+(this.world.awakened?12:0))
  }
  private sweep(b: Companion, reach:number, mult:number, arc:number, critical:boolean, mark=false){
    const source=b.casting==='dna'&&this.selected?this.selected:b
    this.event({...b,kind:'swing',angle:b.angle,hue:parseInt(appearance(source.being.dna).auraColor.slice(1),16)})
    if(this.confronting){
      for(const sold of this.soldActors){
        if(sold.resolved||distance(sold,b)>reach+sold.radius||angularDistance(b.angle,heading(b,sold))>arc)continue
        if(sold.vulnerable<=0){
          this.event({...sold,kind:'guard',text:'사슬 잠김'})
          continue
        }
        sold.breakChain(critical||mark)
        this.hitstop=.045
        this.charge=Math.min(100,this.charge+10)
        this.event({...sold,kind:'hit',text:'사슬 '+sold.chains})
        if(sold.resolved)this.release(sold)
      }
      return
    }
    // Resonance replaces a fourth action. A miss, a locked chain or a
    // transforming boss never consumes the stored charge.
    const charged=this.world.adventure&&this.charge>=100&&(b.casting==='q'||b.casting==='dna')
    let spent=false
    for(const e of this.enemies){
      if(e.hp<=0||distance(e,b)>reach+e.radius||angularDistance(b.angle,heading(b,e))>arc)continue
      if(this.solids.some(s=>this.rayHit(s,b,heading(b,e),distance(b,e),s.r*.71)))continue
      if(e.type==='sovereign'&&(this.reveal>0||this.needsOpening))continue
      if(charged&&!spent){
        spent=true
        this.charge=0
        this.heal(5+this.world.links.length*2+(this.world.awakened?5:0))
        this.event({...b,kind:'node',text:'생명 공명'})
      }
      const amount=attackDamage(b.being,this.world.gear,mult*(charged?1.5:1),this.soldActor?.warding)
      if(mark)e.marked=3.1
      this.damage(e,amount,b,critical||charged)
      if(this.finished)break
    }
  }
  private damage(e:Enemy,amount:number,from:Point,critical=false,earn=true){
    const glancing=e.type==='sovereign'&&e.exposed<=0
    if(e.type==='sovereign'){
      if(this.confronting)return
      if(this.reveal>0)return
      if(glancing&&(!this.world.adventure||!earn)){
        if(earn)this.event({...e,kind:'guard',text:'갑주'})
        return
      }
      if(!earn){e.marked=Math.max(e.marked,.35);return}
      const reinforcement=e.marked>0?1:0
      // Only the Creator can spend this opening. Reward a timely riposte,
      // a spell or an ally's mark without bypassing a phase with stacked gear.
      amount=glancing?Math.max(1,Math.round(amount/32))+Number(critical)
        :this.world.adventure
        ?Math.round(14+Math.sqrt(amount)*2)+Number(critical)*3+reinforcement*4
        :Math.max(3,Math.round(2+Math.sqrt(amount)*.48)+Number(critical)+reinforcement-Number(!!this.soldActor?.warding)*2)
      e.exposed=0
      // Chip damage cannot finish a phase without a real opening.
      const barrier=this.barrier(e)+Number(glancing)
      amount=Math.min(amount,Math.max(0,e.hp-barrier))
    }
    e.hp=Math.max(0,e.hp-amount)
    e.flash=.18
    const angle=heading(from,e)
    if(e.type!=='sovereign'){
      e.vx=Math.cos(angle)*(critical?320:176)
      e.vy=Math.sin(angle)*(critical?320:176)
    }
    if(earn)this.charge=Math.min(100,this.charge+(critical?16:9)+(this.world.awakened?7:0))
    this.event({...e,kind:critical?'critical':'hit',text:String(amount),angle})
    this.hitstop=glancing?.015:e.type==='sovereign'&&this.world.adventure?(critical?.098:.058):critical?.070:.033
    if(e.type!=='sovereign')return
    this.world.enemy=e.hp
    if(e.hp===0){
      this.world.finishActionBattle(true)
      this.finish(true)
      return
    }
    const phase=this.form(e.hp)
    if(phase===this.bossPhase)return
    this.bossPhase=phase
    if(this.world.adventure){
      // The HP barrier can only be crossed once per phase. Persist both the
      // drained planet and remaining reveal so a reload can't repeat the cost.
      this.drain=Math.ceil(this.world.core/(phase===2?4:2))
      this.world.core-=this.drain
      this.reveal=.9
    }
    e.tell=undefined
    e.cooldown=this.reveal||1.36
    e.exposed=0
    e.pattern=0
    this.cracks=0
    this.roomMessage=this.bossTitle+' · '+(phase===2?'큰 고리 안쪽이나 바깥쪽으로 피하세요.':'붉은 폭발은 피하고 푸른 판결을 패리하세요.')
    this.messageTime=this.world.adventure?0:4.3
    this.enemies.push(this.spawnFoe(phase===2?'stalker':'shade',e.x-123,clamp(e.y+95,ceiling+25,floor-25)))
    if(this.world.adventure){
      // No hidden attacks from an old summon during the transformation.
      for(const extra of this.enemies)if(extra!==e){
        extra.tell=undefined
        extra.cooldown=this.reveal+.56
      }
      this.checkpoint()
    }
    this.event({...e,kind:'phase',text:this.bossTitle})
  }
  private form(hp:number){return hp<=Math.floor(terms.bossHp*.3)?3:hp<=Math.floor(terms.bossHp*.65)?2:1}
  private heal(amount:number){
    const gained=Math.min(amount,this.maxLife-this.hp)
    if(gained<=0)return
    this.hp+=gained
    this.event({...this.active,kind:'heal',text:'+'+gained})
  }
  private finish(win:boolean){
    this.cancelTarget()
    this.finished=true
    this.event({...this.active,kind:win?'victory':'defeat'})
  }
  private rayHit(point:Point,start:Point,angle:number,length:number,width:number){
    const dx=point.x-start.x,dy=point.y-start.y
    const along=dx*Math.cos(angle)+dy*Math.sin(angle)
    const across=dx*Math.sin(angle)-dy*Math.cos(angle)
    return along>=0&&along<=length&&Math.abs(across)<=width
  }
  private strike(tell:Strike,source:Point):'miss'|'parry'|'guard'|'hit'{
    const a=this.active
    const d=distance(a,tell)
    const hit=tell.shape==='ray'?this.rayHit(a,tell,tell.angle,tell.range,tell.width??43):
      d<=tell.range&&(tell.shape!=='ring'||d>=(tell.inner??tell.range*.58))
    if(!hit||a.invuln>0)return 'miss'
    if(tell.shape==='ray'&&this.solids.some(s=>this.rayHit(s,tell,tell.angle,d,s.r*.76)))return 'miss'
    const blockable=tell.parryable!==false
    const facing=angularDistance(a.angle,heading(a,source))<1.5
    const guard=blockable&&a.guarding&&facing&&a.guardBreak<=0
    if(guard&&a.parry>0){
      a.counter=true
      a.parry=0
      a.invuln=.25
      a.poise=Math.min(100,a.poise+18)
      this.charge=Math.min(100,this.charge+(this.world.awakened?26:19))
      this.parries++
      this.hitstop=.066
      this.event({...a,kind:'parry',text:'완벽한 패리'})
      return 'parry'
    }
    const protector=this.roster.find(b=>b!==a&&b.behavior==='엄호'&&distance(a,b)<128)
    const block=blockable&&!!protector&&this.interceptTime<=0
    if(block)this.interceptTime=9
    let dealt=Math.max(3,Math.round(tell.damage-this.world.power.defense*.40))
    if(guard||block){
      if(guard){
        a.counter=true
        a.poise=Math.max(0,a.poise-(this.lastBattle?30:19))
        if(a.poise===0){a.guardBreak=1.1;a.guarding=false}
      }
      dealt=Math.round(dealt*(guard?.30:.50))
      this.charge=Math.min(100,this.charge+10)
      this.event({...a,kind:'guard',text:a.guardBreak>0?'자세 붕괴':guard?'방어':'동료 엄호'})
    }
    if(dealt>=this.hp&&this.shield){
      this.shield=false
      this.world.shield=false
      this.event({...a,kind:'guard',text:'생명의 방벽'})
      a.invuln=.65
      return 'hit'
    }
    this.hp=Math.max(0,this.hp-dealt)
    a.flash=.25
    a.invuln=.35
    const angle=heading(source,a)
    a.vx=Math.cos(angle)*(guard?64:242)
    a.vy=Math.sin(angle)*(guard?64:242)
    this.event({...a,kind:'hit',text:'−'+dealt,angle})
    if(!this.hp){
      if(this.lastBattle)this.world.finishActionBattle(false)
      this.finish(false)
    }
    return guard?'guard':'hit'
  }
  private release(sold:SoldCompanion){
    const rescue=sold.state==='rescued'
    this.roomMessage=sold.being.name+(rescue?'  “제 이름을 잊지 않았군요.”':'  “이젠 누구의 것도 아니야.”')
    this.messageTime=2.4
    this.event({...sold,kind:rescue?'heal':'node',text:sold.label})
    if(rescue)this.heal(12)
    if(!this.confronting&&this.boss){
      this.reveal=1.1
      this.boss.cooldown=this.reveal
      this.event({...this.boss,kind:'phase',text:this.bossTitle})
    }
    this.checkpoint()
  }
  private soldTurn(dt:number,sold:SoldCompanion){
    const boss=this.boss
    if(!boss)return
    const event=sold.tick(dt,this.active,boss,this.bossPhase)
    if(!event)return
    if(event.kind==='strike'){
      const result=this.strike(event.tell,sold)
      if(this.world.adventure)this.event({...sold,kind:'wave',strike:event.tell,hue:parseInt(appearance(sold.being.dna).auraColor.slice(1),16)})
      if(this.world.adventure&&result!=='parry')this.event({...sold,kind:'node',text:'사슬 노출'})
      if(result==='parry'){
        sold.interrupt()
        if(this.world.adventure){
          this.roomMessage=sold.being.name+'  “그때처럼… 내 이름을 불러 줘.”'
          this.messageTime=2.45
        }
      }
    }else if(event.kind==='player-heal'){
      this.heal(event.amount)
    }else if(event.kind==='boss-heal'){
      const ceiling=this.bossPhase===1?boss.max:this.bossPhase===2?Math.floor(boss.max*.65):Math.floor(boss.max*.30)
      boss.hp=Math.min(ceiling,boss.hp+event.amount)
      this.world.enemy=boss.hp
      this.event({...boss,kind:'heal',text:'+'+event.amount})
    }else if(event.kind==='boss-hit'){
      boss.marked=1.6
      if(boss.exposed<=0)boss.exposed=.48
      this.event({...sold,kind:'swing',angle:sold.angle})
    }else if(event.kind==='notice'){
      this.roomMessage=event.text
      this.messageTime=2.6
    }
  }
  private enemyTurn(e: Enemy,dt:number){
    const target=this.active
    const spec=foes[e.type]
    const d=distance(e,target)
    const desperate=this.world.adventure&&this.world.core<38&&e.type!=='sovereign'
    if(this.reveal>0&&!e.tell){
      e.cooldown=Math.max(0,e.cooldown-dt)
      return
    }
    e.cooldown-=dt*(desperate?1.22:1)
    e.exposed-=dt
    e.marked-=dt
    const tell=e.tell
    if(tell){
      if((tell.time-=dt)>0)return
      e.tell=undefined
      const outcome=this.strike(tell,e)
      if(e.type==='sovereign'){
        if(this.world.adventure)this.event({...e,kind:'wave',strike:tell,hue:outcome==='parry'?0xffefaa:undefined})
        if(outcome==='parry'||(outcome==='miss'&&distance(this.active,e)<310)){
          const precise=this.world.adventure&&outcome==='miss'&&target.dash>0
          if(precise){
            this.charge=Math.min(100,this.charge+8)
            this.event({...target,kind:'node',text:'회피 +8'})
          }
          const needed=this.bossPhase===1?1:2
          this.cracks++
          if(this.cracks>=needed){
            this.cracks=0
            this.counterHold=.32
            e.exposed=outcome==='parry'?1.75:precise?1.35:tell.opening??.8
            this.event({...e,kind:'node',text:'갑주 개방'})
          }else{
            this.event({...e,kind:'guard',text:'갑주 균열'})
          }
        }else if(outcome==='hit'){
          this.cracks=0
        }
        if(tell.lunge&&outcome!=='parry'){
          const stride=Math.min(tell.lunge,Math.max(0,distance(this.active,e)-94))
          this.move(e,Math.cos(tell.angle)*stride,Math.sin(tell.angle)*stride)
        }
      }
      e.cooldown=tell.recovery??spec.rest
      e.retreat=e.type==='shade'?.7:e.type==='archer'?.55:0
      return
    }
    if(d>(desperate?450:365)&&e.type!=='sovereign'&&(e.state==='순찰'||d>680)){
      e.state='순찰'
      const point={x:e.home.x+Math.sin(this.clock*.85+e.id)*62,y:e.home.y+Math.cos(this.clock*.72+e.id)*40}
      if(distance(e,point)>9)this.steer(e,heading(e,point),spec.speed*.48,dt)
      return
    }
    e.angle=heading(e,target)
    if(e.retreat>0||(e.type==='archer'&&d<146&&e.cooldown>.4)){
      e.state='후퇴'
      e.retreat-=dt
      this.steer(e,e.angle+Math.PI,spec.speed*1.12,dt)
      return
    }
    if(e.cooldown<=0&&(d<spec.range||e.type==='sovereign')){
      const boss=e.type==='sovereign'
      const pattern=boss?bossPattern(this.bossPhase,e.pattern++,d,this.world.adventure?this.world.sold.length:undefined):undefined
      const source=pattern?.origin==='target'?target:e
      const ray=e.type==='archer'
      e.state='예고'
      e.tell={x:source.x,y:source.y,angle:e.angle,shape:pattern?.shape??(ray?'ray':'circle'),
        range:pattern?.range??(ray?448:spec.range+20),
        time:pattern?.windup??spec.windup,damage:pattern?.damage??spec.damage,
        parryable:pattern?.parryable??true,width:pattern?.width,inner:pattern?.inner,
        opening:pattern?.opening,recovery:pattern?.recovery,lunge:pattern?.lunge,
        name:pattern?.name??(ray?'별빛 조준':spec.name)}
      return
    }
    e.state='추격'
    if(d>spec.range*.70)this.steer(e,e.angle,spec.speed+(e.type==='sovereign'?(this.bossPhase-1)*24:0),dt)
  }
  private follow(b:Companion,goal:Point,rate:number,dt:number){
    let path=this.followRoutes.get(b)
    if(!path?.length||distance(path.at(-1)!,goal)>22||!clearLine(b,path[0],this.solids,b.radius)){
      path=this.path(b,goal)
      this.followRoutes.set(b,path)
    }
    if(path.length===1&&clearLine(b,goal,this.solids,b.radius))path[0]=goal
    this.walkPath(b,path,rate*dt)
  }
  private walkPath(b:Companion,path:Point[],step:number){
    const next=path[0]
    if(!next)return
    const d=distance(b,next)
    const angle=heading(b,next)
    if(b.action<=0&&!b.guarding)b.angle=angle
    if(d<=step){
      this.move(b,next.x-b.x,next.y-b.y)
      path.shift()
    }else this.move(b,Math.cos(angle)*step,Math.sin(angle)*step)
  }
  private formation?:{center:Point;seats:Point[]}
  private placeInParty(slot:number){
    if(!this.formation||distance(this.active,this.formation.center)>7){
      const {x,y}=this.active
      this.formation={center:{x,y},seats:formationAround(this.active,this.solids)}
    }
    return this.formation.seats[slot]
  }
  private allyTurn(b: Companion,dt:number){
    const a=this.active
    const trust=b.being.trust
    const {bold,protective,protectiveRange,leash,grief,healing,followSpeed,assistInterval,curious,
      scoutRange,reachBonus,powerBonus,attuned}=companionInstinct(b.being,a.being)
    if(this.world.adventure){
      // The player always has right-of-way. A companion yields in small steps
      // through the ordinary collision resolver, even at a narrow passage.
      for(const other of this.bodies){
        if(other===b)continue
        const overlap=53-distance(b,other)
        if(overlap<=0)continue
        const angle=overlap>52?heading(b,this.placeInParty(b.slot)):heading(other,b)
        const step=Math.min(overlap,dt*(other===a?220:116))
        this.move(b,Math.cos(angle)*step,Math.sin(angle)*step)
      }
    }
    if(this.sealSlot===b.slot&&this.seal){
      const origin=this.optionalSite!
      b.behavior='별 지키기'
      if(distance(b,origin)>16)this.follow(b,origin,followSpeed+78,dt)
      else b.angle=heading(b,a)
      return
    }
    if(this.recallTime>0){
      const formation=this.placeInParty(b.slot)
      b.behavior='재집결'
      if(distance(b,formation)>6)this.follow(b,formation,397,dt)
      return
    }
    if(this.world.adventure&&b.action>0&&b.behavior==='치유')return
    if(this.region===3&&this.optionalSite?.available){
      const goal=riftGoal(this.world,b.being,this.selected?.being,a,this.optionalSite)
      if(goal){
        b.behavior=goal.behavior
        if(distance(b,goal)>12)this.follow(b,goal,followSpeed+26,dt)
        else b.angle=heading(b,this.optionalSite)
        return
      }
    }
    if(healing&&this.hp<this.maxLife*(attuned?.67:.58)&&this.supportCooldown<=0){
      this.heal(9+Math.floor(stats(b.being).recovery*.43))
      this.supportCooldown=16
      b.behavior='치유'
      if(this.world.adventure){
        b.action=.64
        this.event({...b,kind:'heal',text:'치유'})
      }
      return
    }
    if(this.world.adventure&&!this.lastBattle&&this.enemiesLeft===0){
      const nodes=this.markerPositions
      // One scout per discovery. A curious companion takes the lead, freeing
      // the others to cover the Creator rather than piling onto one object.
      const site=this.optionalSite
      const optional=nodes.length
      if(site?.available)nodes.push(site)
      const index=nodes.findIndex((n,i)=>{
        if(this.nodes.has(i)||this.scoutMarks.has(i)||distance(n,a)>=scoutRange)return false
        return this.roster.every(other=>{
          if(other===b)return true
          const range=companionInstinct(other.being,a.being).scoutRange
          return range<scoutRange||(range===scoutRange&&(other.slot+i)%3>(b.slot+i)%3)
        })
      })
      if(index!==-1){
        const node=nodes[index]
        b.behavior='탐색'
        if(distance(b,node)>49)this.follow(b,node,followSpeed+38,dt)
        else{
          this.scoutMarks.add(index)
          this.charge=Math.min(100,this.charge+(curious?15:8))
          if(healing)this.heal(5)
          this.event({...node,kind:'node',text:index===optional?site?.label:this.room.labels?.[index]})
          this.roomMessage=b.being.name+(index===optional?'  “숨은 길이에요! 함께 살펴봐요.”':curious?'  “여기, 뭔가 아직 숨 쉬고 있어요!”':'  “이쪽이에요. 발밑을 조심해요.”')
          this.messageTime=2.4
        }
        return
      }
    }
    const nearby=this.confronting?this.soldActors.find(s=>!s.resolved&&distance(a,s)<226):
      this.enemies.find(e=>e.hp>0&&distance(a,e)<226)
    const guarded=this.world.adventure&&this.roster.some(other=>other!==b&&other.behavior==='엄호')
    if(protective&&!guarded&&nearby&&trust>=50&&distance(a,b)<protectiveRange&&
      (!this.world.adventure||(nearby.tell&&nearby.tell.parryable!==false&&this.interceptTime<=0))){
      b.behavior='엄호'
      const threat=heading(a,nearby)
      const screen={x:a.x+Math.cos(threat)*67,y:a.y+Math.sin(threat)*67}
      if(this.world.adventure){
        b.angle=threat
        if(distance(b,screen)>12)this.steer(b,heading(b,screen),attuned?295:221,dt)
      }else this.steer(b,heading(b,screen),distance(a,b)>83?147:48,dt)
      return
    }
    const priority=(e:Enemy)=>distance(b,e)+(this.world.adventure&&e.type==='sovereign'&&e.exposed<=0?260:0)
    const target=this.confronting?undefined:this.enemies.filter(e=>e.hp>0&&e.state!=='순찰'&&distance(e,a)<leash)
      .sort((left,right)=>priority(left)-priority(right))[0]
    if(target&&distance(a,b)<leash+42){
      const d=distance(b,target)
      b.angle=heading(b,target)
      const tell=target.tell
      if(tell&&!bold&&(this.world.adventure&&tell.shape!=='ray'
        ?distance(b,tell)<tell.range&&distance(b,tell)>=(tell.inner??0)
        :this.rayHit(b,tell,tell.angle,240,63))){
        b.behavior='회피'
        const away=tell.shape==='ray'?b.angle+1.65:heading(tell,b)+(tell.inner&&distance(tell,b)<(tell.inner+tell.range)*.5?Math.PI:0)
        this.steer(b,this.world.adventure?away:b.angle+1.65,185,dt)
        return
      }
      b.behavior='협공'
      if(this.world.adventure&&!clearLine(b,target,this.solids,1))this.follow(b,target,193,dt)
      else if(d>ranges[b.being.job]*.8+reachBonus)this.steer(b,b.angle,160,dt)
      else if(this.world.adventure&&target.type==='sovereign'&&target.exposed<=0){
        // Only a trusted, bonded partner knows to time a mark with the
        // Creator's counter. It never breaks armour or consumes an opening.
        b.behavior='대기'
        if(attuned&&tell&&tell.time<.31&&b.cooldown<=0&&target.marked<=0){
          target.marked=1.1
          b.action=.27
          b.cooldown=assistInterval*2
          b.behavior='공명'
          this.event({...b,kind:'node',text:'유대 표식'})
        }
      }
      else if(b.cooldown<=0){
        b.cooldown=assistInterval
        b.action=.26
        if(this.world.adventure){
          b.casting='attack'
          this.event({...b,kind:'swing',angle:b.angle,hue:parseInt(appearance(b.being.dna).auraColor.slice(1),16)})
        }
        this.damage(target,Math.round(3+powerBonus+stats(b.being).attack*.27+stage(b.being)+trust/35+(target.marked>0?6:0)),b,false,false)
      }
      return
    }
    b.behavior=grief?'경계':'동행'
    if(this.world.adventure){
      const formation=this.placeInParty(b.slot)
      if(this.confronting&&nearby)b.behavior=grief?'두려움':'망설임'
      if(distance(b,formation)>10)this.follow(b,formation,distance(a,b)>210?followSpeed+119:followSpeed+47,dt)
      return
    }
    const offset=b.slot%2?94:-94
    const point={x:a.x-89,y:a.y+offset}
    if(distance(b,point)>32){
      b.angle=heading(b,point)
      this.steer(b,b.angle,distance(b,a)>240?followSpeed+79:followSpeed,dt)
    }
  }
  tick(dt:number, axis:Point, guard:boolean, aim?:Point){
    if(this.finished)return
    if(this.hitstop>0){
      this.hitstop-=dt
      return
    }
    this.clock+=dt
    this.reveal=Math.max(0,this.reveal-dt)
    this.counterHold=Math.max(0,this.counterHold-dt)
    this.messageTime-=dt
    this.supportCooldown-=dt
    this.interceptTime-=dt
    this.recallTime-=dt
    for(const b of this.bodies){
      b.cooldown-=dt
      b.comboTime-=dt
      b.invuln-=dt
      b.action-=dt
      if(b.action<=0)b.casting=undefined
      b.flash-=dt
      b.parry-=dt
      b.parryLock-=dt
      b.dodgeLock-=dt
      b.guardBreak-=dt
      if(!b.guarding)b.poise=Math.min(100,b.poise+25*dt)
      b.skills.dna-=dt
      b.skills.q-=dt
      b.skills.e-=dt
      b.skills.r-=dt
      this.move(b,b.vx*dt,b.vy*dt)
      b.vx*=Math.exp(-12*dt)
      b.vy*=Math.exp(-12*dt)
    }
    const b=this.active
    b.guarding=(guard||b.parry>0)&&b.dash<=0&&b.guardBreak<=0
    if(b.dash>0){
      b.dash-=dt
      if(this.world.adventure)this.move(b,Math.cos(b.angle)*710*dt,Math.sin(b.angle)*710*dt)
      else this.steer(b,b.angle,710,dt)
    }else{
      const moving=Math.hypot(axis.x,axis.y)
      if((b.guarding||b.action<=0)&&aim&&distance(b,aim)>20)b.angle=heading(b,aim)
      if(moving<=.1){
        if(this.focus)this.pursue()
        else this.defendInPlace()
        if(this.finished)return
      }
      if(moving>.1){
        this.stop()
        const angle=Math.atan2(axis.y,axis.x)
        if(!aim&&b.action<=0)b.angle=angle
        this.move(b,Math.cos(angle)*speed[b.being.job]*dt*(b.guarding?.46:1),Math.sin(angle)*speed[b.being.job]*dt*(b.guarding?.46:1))
      }else if(this.route.length&&!(this.focus&&b.guarding)){
        if(!clearLine(b,this.route[0],this.solids,b.radius))this.route=this.path(b,this.route.at(-1)!)
        this.walkPath(b,this.route,speed[b.being.job]*dt*(b.guarding?.46:1))
      }
    }
    const zone=this.hazard
    if(zone?.danger&&this.lastPulse!==Math.floor(this.clock/4.5)&&distance(zone,b)<zone.r){
      this.lastPulse=Math.floor(this.clock/4.5)
      const evade=b.invuln>0||b.guarding
      const loss=evade?0:Math.max(0,Math.min(9,this.hp-1))
      this.hp-=loss
      if(loss)b.flash=.24
      if(evade)this.charge=Math.min(100,this.charge+8)
      this.event({...b,kind:evade?'guard':'hit',text:evade?'맥동 흡수 +8':'침식 −'+loss})
    }
    if(this.completedRoom&&b.x>=(this.roomIndex+1)*span+34){
      this.roomIndex++
      this.hp=this.world.expeditionLife??this.hp
      this.spawn(false)
    }
    for(const e of this.enemies){
      if(e.hp<=0||this.confronting)continue
      e.flash-=dt
      this.move(e,e.vx*dt,e.vy*dt)
      e.vx*=Math.exp(-11*dt)
      e.vy*=Math.exp(-11*dt)
      if(distance(b,e)<b.radius+e.radius)this.steer(b,heading(e,b),152,dt)
      this.enemyTurn(e,dt)
      if(this.finished)return
    }
    for(const ally of this.roster){
      if(ally!==b)this.allyTurn(ally,dt)
      if(this.finished)return
    }
    if(this.lastBattle){
      for(const sold of this.soldActors){
        this.soldTurn(dt,sold)
        if(this.finished)break
      }
      this.world.hp=this.hp
    }
  }
}
