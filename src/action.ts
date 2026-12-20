import { bond, stage, stats, terms, type Being, type World } from './engine.ts'
import { companionInstinct } from './companion.ts'
import { camp, ceiling, expeditions, floor, obstacles, span, throne, type Foe, type Point } from './expeditions.ts'

export type Skill = 'attack' | 'dodge' | 'q' | 'e' | 'r'
export type Event = Point & { kind: 'swing'|'dash'|'hit'|'critical'|'guard'|'heal'|'node'|'phase'|'defeat'|'victory'; text?: string; angle?: number }
type Strike = { shape: 'circle'|'ray'|'ring'; x: number; y: number; angle: number; range: number; time: number; damage: number; name: string }
type Body = Point & { vx: number; vy: number; angle: number; radius: number; flash: number }
export type Companion = Body & { being: Being; slot: number; cooldown: number; dash: number; invuln: number; action: number; guarding: boolean;
  comboTime:number; counter:boolean; skills: Record<'q'|'e'|'r',number>; combo: number; behavior: string }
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
  finished = false
  roomMessage = ''
  messageTime=0
  private nextId = 0
  private supportCooldown = 0
  private roomFood: number
  private roomLife: number
  private roomShield: boolean
  private selectedForWork: number[]
  private completedRoom = false
  private interceptTime = 0

  constructor(world: World, notify: (event: Event) => void) {
    this.world = world
    this.lastBattle = world.phase==='battle'
    this.chapter = this.lastBattle ? throne : expeditions[world.day-1]
    this.event = notify
    this.roomIndex = this.lastBattle ? 0 : Math.min(world.expeditionRoom,this.chapter.rooms.length-1)
    this.maxLife = world.power.life
    this.hp = this.lastBattle ? world.hp : world.expeditionLife ?? this.maxLife
    if(this.lastBattle)this.bossPhase=this.form(world.enemy)
    this.shield = this.lastBattle ? world.shield : world.allies.some(b=>b.dna.genes.trait==='protective'&&bond(b)>=30)
    this.roomFood = world.food
    this.roomLife = this.hp
    this.roomShield = this.shield
    this.solids = this.chapter.rooms.flatMap((room,index)=>obstacles(index,room))
    this.roster = (this.lastBattle?world.allies:world.party).map((being, i) => ({
      ...body(0,0,21),being,slot:world.beings.indexOf(being),cooldown:0,dash:0,invuln:0,action:0,guarding:false,
      skills:{q:0,e:0,r:0},combo:0,comboTime:0,counter:false,behavior:i?'동행':'조작 중',
    }))
    this.active = this.roster[0]
    const dayOrder=world.expeditionTraining??[[0,1],[1,2],[2,0]][(world.day-1)%3]
    this.selectedForWork = dayOrder.filter(slot=>this.roster.some(a=>a.slot===slot))
    if(this.selectedForWork.length<2)this.selectedForWork=this.roster.slice(0,2).map(a=>a.slot)
    this.spawn(true)
  }
  get room(){return this.chapter.rooms[this.roomIndex]}
  get edge(){return this.chapter.rooms.length*span}
  get enemiesLeft(){return this.enemies.filter(enemy=>enemy.hp>0).length}
  get objectiveOpen(){
    if(this.room.objective==='relay')return true
    if(this.room.objective==='captain')return !this.enemies.some(e=>e.type==='warden'&&e.hp>0)
    return this.enemiesLeft===0
  }
  get boss(){return this.enemies.find(a=>a.type==='sovereign')}
  get training(){return this.selectedForWork}
  get markerPositions(){return this.room.nodes.map(n=>({x:n.x+this.roomIndex*span,y:n.y+this.room.y}))}
  get interactable(){
    if(this.lastBattle||this.finished)return null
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
    if(!chosen||chosen===this.active||this.active.dash>0)return
    this.active.guarding=false
    this.active.behavior='동행'
    this.active=chosen
    this.active.behavior='조작 중'
  }
  interact(){
    const target=this.interactable
    if(target?.kind==='camp')return 'forge'
    if(target?.kind!=='node')return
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
    this.hp=this.roomLife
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
    if(reposition)this.roster.forEach((b,i)=>{
      Object.assign(b,body(offset+112-i*20,this.room.y+i*42,21),{
        cooldown:0,dash:0,invuln:0,action:0,combo:0,comboTime:0,counter:false,guarding:false,skills:{q:0,e:0,r:0},
      })
    })
    this.nodes.clear()
    this.completedRoom=false
    this.enemies=this.room.enemies.map((kind,i)=>{
      if(kind==='sovereign')return this.spawnFoe(kind,644,545)
      const pattern=[{x:500,y:-107},{x:672,y:90},{x:762,y:-128},{x:765,y:92}]
      const pos=pattern[i]
      return this.spawnFoe(kind,offset+pos.x,clamp(this.room.y+pos.y,ceiling+34,floor-34))
    })
    this.roomFood=this.world.food
    this.roomLife=this.hp
    this.roomShield=this.shield
  }
  private spawnFoe(type:Foe,x:number,y:number):Enemy{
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
  command(skill: Skill, aim?: Point, axis?: Point){
    if(this.finished)return
    const b=this.active
    if(b.dash>0)return
    if(skill==='dodge'){
      if(b.invuln>0||b.guarding)return
      if(axis&&Math.hypot(axis.x,axis.y)>.1)b.angle=Math.atan2(axis.y,axis.x)
      b.dash=.24
      b.invuln=.36
      b.action=.18
      b.guarding=false
      this.event({...b,kind:'dash',angle:b.angle})
      return
    }
    if(b.guarding||b.action>.13)return
    if(aim&&distance(aim,b)>18)b.angle=heading(b,aim)
    if(skill==='attack'){
      if(b.cooldown>0)return
      b.cooldown=.42
      b.action=.22
      b.combo=(b.comboTime>0?b.combo+1:1)%3
      b.comboTime=1.15
      const critical=b.counter||b.combo===0
      b.counter=false
      this.sweep(b,ranges[b.being.job],critical?1.32:1,.92,critical)
      return
    }
    if(b.skills[skill]>0)return
    const job=b.being.job
    if(skill==='q'){
      b.skills.q=4.2
      b.action=.27
      const reach={warrior:226,farmer:325,miner:173}[job]
      this.sweep(b,reach,1.9,job==='farmer'?.52:1.23,false,true)
      if(job==='warrior')this.move(b,Math.cos(b.angle)*56,Math.sin(b.angle)*56)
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
    if(this.charge<100)return
    this.charge=0
    b.skills.r=10
    b.action=.36
    b.invuln=.56
    this.sweep(b,276,2.7+this.world.links.length*.3,Math.PI,true)
    this.heal(13+this.world.links.length*5)
  }
  private sweep(b: Companion, reach:number, mult:number, arc:number, critical:boolean, mark=false){
    this.event({...b,kind:'swing',angle:b.angle})
    for(const e of this.enemies){
      if(e.hp<=0||distance(e,b)>reach+e.radius||angularDistance(b.angle,heading(b,e))>arc)continue
      if(this.solids.some(s=>this.rayHit(s,b,heading(b,e),distance(b,e),s.r*.71)))continue
      const gear=this.world.gear.blade*4+this.world.gear.blood*6
      const penalty=this.lastBattle&&this.world.hostile.some(a=>a.job==='miner')?4:0
      const amount=Math.max(3,Math.round((12+stats(b.being).attack*.86+gear-penalty)*mult))
      if(mark)e.marked=3.1
      this.damage(e,amount,b,critical)
      if(this.finished)break
    }
  }
  private damage(e:Enemy,amount:number,from:Point,critical=false,earn=true){
    if(e.type==='sovereign'){
      amount=Math.max(2,Math.round(amount*(e.exposed>0?1:.43)))
      const barrier=this.bossPhase===1?Math.floor(e.max*.65):this.bossPhase===2?Math.floor(e.max*.30):0
      amount=Math.min(amount,Math.max(0,e.hp-barrier))
    }
    e.hp=Math.max(0,e.hp-amount)
    e.flash=.18
    const angle=heading(from,e)
    if(e.type!=='sovereign'){
      e.vx=Math.cos(angle)*(critical?320:176)
      e.vy=Math.sin(angle)*(critical?320:176)
    }
    if(earn)this.charge=Math.min(100,this.charge+(critical?16:9))
    this.event({...e,kind:critical?'critical':'hit',text:String(amount),angle})
    this.hitstop=critical?.070:.033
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
    e.tell=undefined
    e.cooldown=1.36
    e.exposed=0
    this.roomMessage=phase===2?'사슬이 부서졌다. 잿빛 파동을 피하세요.':'왕좌가 무너진다. 파동과 채찍이 교대합니다.'
    this.messageTime=4.3
    this.enemies.push(this.spawnFoe(phase===2?'stalker':'shade',e.x-123,clamp(e.y+95,ceiling+25,floor-25)))
    this.event({...e,kind:'phase',text:'제 '+phase+'형태'})
  }
  private form(hp:number){return hp<=Math.floor(terms.bossHp*.3)?3:hp<=Math.floor(terms.bossHp*.65)?2:1}
  private heal(amount:number){
    const gained=Math.min(amount,this.maxLife-this.hp)
    if(gained<=0)return
    this.hp+=gained
    this.event({...this.active,kind:'heal',text:'+'+gained})
  }
  private finish(win:boolean){
    this.finished=true
    this.event({...this.active,kind:win?'victory':'defeat'})
  }
  private rayHit(point:Point,start:Point,angle:number,length:number,width:number){
    const dx=point.x-start.x,dy=point.y-start.y
    const along=dx*Math.cos(angle)+dy*Math.sin(angle)
    const across=dx*Math.sin(angle)-dy*Math.cos(angle)
    return along>=0&&along<=length&&Math.abs(across)<=width
  }
  private strike(tell:Strike,enemy:Enemy){
    const a=this.active
    const d=distance(a,tell)
    const hit=tell.shape==='ray'?this.rayHit(a,tell,tell.angle,tell.range,43):
      d<=tell.range&&(tell.shape!=='ring'||d>=tell.range*.58)
    if(!hit||a.invuln>0)return
    if(tell.shape==='ray'&&this.solids.some(s=>this.rayHit(s,tell,tell.angle,d,s.r*.76)))return
    const protector=this.roster.find(b=>b!==a&&b.behavior==='엄호'&&distance(a,b)<128)
    const guard=a.guarding&&angularDistance(a.angle,heading(a,enemy))<1.45
    const block=!!protector&&this.interceptTime<=0
    if(block)this.interceptTime=9
    const bonus=this.lastBattle&&this.world.hostile.some(b=>b.job==='warrior')?6:0
    let dealt=Math.max(3,Math.round(tell.damage+bonus-this.world.power.defense*.51))
    if(guard||block){
      if(guard)a.counter=true
      dealt=Math.round(dealt*(guard?.22:.47))
      this.charge=Math.min(100,this.charge+14)
      this.event({...a,kind:'guard',text:guard?'방어':'동료 엄호'})
    }
    if(dealt>=this.hp&&this.shield){
      this.shield=false
      this.world.shield=false
      this.event({...a,kind:'guard',text:'생명의 방벽'})
      a.invuln=.65
      return
    }
    if(!dealt)return
    this.hp=Math.max(0,this.hp-dealt)
    a.flash=.29
    a.invuln=.44
    const angle=heading(enemy,a)
    a.vx=Math.cos(angle)*(guard?80:265)
    a.vy=Math.sin(angle)*(guard?80:265)
    this.event({...a,kind:'hit',text:'−'+dealt,angle})
    if(this.hp!==0)return
    if(this.lastBattle)this.world.finishActionBattle(false)
    this.finish(false)
  }
  private enemyTurn(e: Enemy,dt:number){
    const target=this.active
    const spec=foes[e.type]
    const d=distance(e,target)
    e.cooldown-=dt
    e.exposed-=dt
    e.marked-=dt
    const tell=e.tell
    if(tell){
      if((tell.time-=dt)>0)return
      e.tell=undefined
      const hp=this.hp
      this.strike(tell,e)
      if(e.type==='sovereign')e.exposed=this.hp===hp?1.6:1.05
      if(e.type==='sovereign'&&tell.name==='사슬 돌진')this.steer(e,tell.angle,440,.33)
      e.cooldown=spec.rest-(e.type==='sovereign'?(this.bossPhase-1)*.24:0)
      e.retreat=e.type==='shade'?.7:e.type==='archer'?.55:0
      return
    }
    if(d>365&&e.type!=='sovereign'&&(e.state==='순찰'||d>680)){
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
      const turn=e.pattern++
      const ring=boss&&this.bossPhase>1&&turn%3===1
      const ray=e.type==='archer'||(boss&&(d>260||turn%3===2))
      const shape=ring?'ring':ray?'ray':'circle'
      e.state='예고'
      e.tell={x:ring?target.x:e.x,y:ring?target.y:e.y,angle:e.angle,shape,
        range:ring?231:ray?(boss?575:448):spec.range+20,
        time:spec.windup+(ring?.17:0),damage:spec.damage+(boss?(this.bossPhase-1)*5:0),
        name:ring?'잿빛 파동':ray?(boss?'사슬 돌진':'별빛 조준'):boss?'왕좌의 징벌':spec.name}
      return
    }
    e.state='추격'
    if(d>spec.range*.70)this.steer(e,e.angle,spec.speed+(e.type==='sovereign'?(this.bossPhase-1)*24:0),dt)
  }
  private allyTurn(b: Companion,dt:number){
    const a=this.active
    const trust=b.being.trust
    const {bold,protective,protectiveRange,leash,grief,healing,followSpeed,assistInterval}=companionInstinct(b.being,a.being)
    if(healing&&this.hp<this.maxLife*.58&&this.supportCooldown<=0){
      this.heal(9+Math.floor(stats(b.being).recovery*.43))
      this.supportCooldown=16
      b.behavior='치유'
      return
    }
    const nearby=this.enemies.find(e=>e.hp>0&&distance(a,e)<226)
    if(protective&&nearby&&trust>=50&&distance(a,b)<protectiveRange){
      b.behavior='엄호'
      const threat=heading(a,nearby)
      this.steer(b,heading(b,{x:a.x+Math.cos(threat)*67,y:a.y+Math.sin(threat)*67}),distance(a,b)>83?147:48,dt)
      return
    }
    const target=this.enemies.filter(e=>e.hp>0&&e.state!=='순찰'&&distance(e,a)<leash)
      .sort((left,right)=>distance(b,left)-distance(b,right))[0]
    if(target&&distance(a,b)<leash+42){
      const d=distance(b,target)
      b.angle=heading(b,target)
      if(target.tell&&!bold&&this.rayHit(b,target.tell,target.tell.angle,240,63)){
        b.behavior='회피'
        this.steer(b,b.angle+1.65,185,dt)
        return
      }
      b.behavior='협공'
      if(d>ranges[b.being.job]*.8)this.steer(b,b.angle,160,dt)
      else if(b.cooldown<=0){
        b.cooldown=assistInterval
        b.action=.26
        this.damage(target,Math.round(3+stats(b.being).attack*.27+stage(b.being)+trust/35+(target.marked>0?6:0)),b,false,false)
      }
      return
    }
    b.behavior=grief?'경계':'동행'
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
    this.messageTime-=dt
    this.supportCooldown-=dt
    this.interceptTime-=dt
    for(const b of this.roster){
      b.cooldown-=dt
      b.comboTime-=dt
      b.invuln-=dt
      b.action-=dt
      b.flash-=dt
      b.skills.q-=dt
      b.skills.e-=dt
      b.skills.r-=dt
      this.move(b,b.vx*dt,b.vy*dt)
      b.vx*=Math.exp(-12*dt)
      b.vy*=Math.exp(-12*dt)
    }
    const b=this.active
    b.guarding=guard&&b.dash<=0
    if(b.dash>0){
      b.dash-=dt
      this.steer(b,b.angle,710,dt)
    }else{
      const moving=Math.hypot(axis.x,axis.y)
      if((guard||b.action<=0)&&aim&&distance(b,aim)>20)b.angle=heading(b,aim)
      if(moving>.1){
        const angle=Math.atan2(axis.y,axis.x)
        if(!aim&&b.action<=0)b.angle=angle
        this.move(b,Math.cos(angle)*speed[b.being.job]*dt*(guard?.46:1),Math.sin(angle)*speed[b.being.job]*dt*(guard?.46:1))
      }
    }
    if(this.completedRoom&&b.x>=(this.roomIndex+1)*span+34){
      this.roomIndex++
      this.hp=this.world.expeditionLife??this.hp
      this.spawn(false)
    }
    for(const e of this.enemies){
      if(e.hp<=0)continue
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
    if(this.lastBattle&&this.boss&&this.world.hostile.some(x=>x.job==='farmer')&&Math.floor(this.clock/5)>Math.floor((this.clock-dt)/5)){
      this.boss.hp=Math.min(this.boss.max,this.boss.hp+5)
      this.world.enemy=this.boss.hp
    }
    if(this.lastBattle)this.world.hp=this.hp
  }
}
