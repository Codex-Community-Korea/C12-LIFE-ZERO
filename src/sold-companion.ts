import { bond, stage, stats, type Being, type World } from './engine.ts'
import { ceiling, floor, span, type Point } from './expeditions.ts'

export type SoldState = 'revenge' | 'hesitate' | 'bound' | 'resisted' | 'rescued'
export type SoldPlayer = Point & { slot: number }
export type SoldTell = Point & {
  shape: 'circle' | 'ray'; angle: number; range: number; time: number; damage: number
  name: string; parryable: true
}
export type SoldEffect =
  | { kind: 'strike'; tell: SoldTell }
  | { kind: 'boss-heal' | 'boss-hit' | 'player-heal'; amount: number }
  | { kind: 'notice'; text: string }

export interface SoldSnapshot {
  slot: number
  state: SoldState
  x: number
  y: number
  appealDelay: number
  openings: number
  cooldown?: number
  pause?:number
  tell?: SoldTell
}
const states: readonly SoldState[] = ['revenge', 'hesitate', 'bound', 'resisted', 'rescued']
const labels: Record<SoldState, string> = {
  revenge: '복수', hesitate: '망설임', bound: '사슬에 묶임', resisted: '명령에 저항', rescued: '전투에 합류',
}
const distance = (a: Point, b: Point) => Math.hypot(a.x-b.x, a.y-b.y)
const heading = (a: Point, b: Point) => Math.atan2(b.y-a.y, b.x-a.x)
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max))
const pace = { warrior: 156, farmer: 116, miner: 111 }

export class SoldCompanion {
  readonly slot: number
  readonly being: Being
  readonly radius = 21
  x: number
  y: number
  angle = Math.PI
  state: SoldState
  tell?: SoldTell
  warding = false
  private cooldown: number
  private appealDelay = 0
  private openings = 0
  private pause = 0

  constructor(being: Being, slot: number, kind: 'revenge'|'hesitate', boss: Point, restore?: SoldSnapshot) {
    this.slot = slot
    this.being = being
    this.state = kind
    this.x = clamp(boss.x+102, 44, span-44)
    this.y = clamp(boss.y+93, ceiling+30, floor-30)
    this.cooldown = kind==='hesitate'?10:2
    if (restore?.slot!==slot || !states.includes(restore.state)) return
    this.state = restore.state
    if (Number.isFinite(restore.x) && Number.isFinite(restore.y)) {
      this.x = clamp(restore.x,44,span-44)
      this.y = clamp(restore.y,ceiling+30,floor-30)
    }
    if (Number.isFinite(restore.appealDelay)) this.appealDelay = clamp(restore.appealDelay,0,15)
    if (Number.isInteger(restore.openings)) this.openings = clamp(restore.openings,0,3)
    if (typeof restore.cooldown==='number'&&Number.isFinite(restore.cooldown)) this.cooldown=clamp(restore.cooldown,0,10)
    if (typeof restore.pause==='number'&&Number.isFinite(restore.pause)) this.pause=clamp(restore.pause,0,3)
    const tell=restore.tell
    if(tell&&this.hostile&&[tell.x,tell.y,tell.angle,tell.range,tell.time,tell.damage].every(Number.isFinite)
      &&tell.time>0&&tell.time<1&&tell.range>0&&tell.range<=260&&tell.damage>0&&tell.damage<=70
      &&(tell.shape==='circle'||tell.shape==='ray')){
      this.tell={...tell,parryable:true}
      this.angle=tell.angle
    }
  }

  get label() { return labels[this.state] }
  get hostile() { return this.state==='revenge'||this.state==='bound' }

  snapshot(): SoldSnapshot {
    return {slot:this.slot,state:this.state,x:this.x,y:this.y,appealDelay:Math.max(0,this.appealDelay),openings:this.openings,
      cooldown:Math.max(0,this.cooldown),pause:Math.max(0,this.pause),tell:this.tell?{...this.tell}:undefined}
  }

  canAppeal(player: SoldPlayer, phase: number) {
    if (this.state==='rescued'||this.appealDelay>0||this.tell||distance(this,player)>125) return false
    // Familiar partners can reach an undecided companion. Hostile ones need a clear opening.
    if (this.state==='resisted') {
      return phase>=2 && (this.relationship(player)>=44 || this.openings>=2)
    }
    return this.state==='hesitate'||this.pause>0||this.openings>0||
      (this.state==='bound'&&phase>=2&&this.relationship(player)>=53)
  }

  appeal(player: SoldPlayer, phase: number): 'resisted'|'rescued'|undefined {
    if (!this.canAppeal(player,phase)) return
    this.state = this.state==='resisted'?'rescued':'resisted'
    this.appealDelay = this.state==='resisted'?7:0
    this.cooldown = 1.5
    this.warding = false
    this.tell = undefined
    return this.state
  }

  // Only a correctly timed parry against this actor opens this opportunity.
  interrupt() {
    if (this.state==='rescued'||this.state==='resisted') return
    this.tell = undefined
    this.pause = 3
    this.cooldown = 3.8
    this.openings = Math.min(3,this.openings+1)
    this.warding = false
  }

  tick(dt: number, player: SoldPlayer, boss: Point, phase: number, move?: (dx:number,dy:number)=>void): SoldEffect|undefined {
    this.appealDelay -= dt
    this.pause -= dt
    this.cooldown -= dt
    this.warding = false
    if (this.pause>0) return
    if (this.state==='hesitate') {
      if (this.cooldown>0) return
      this.state = 'bound'
      this.cooldown = 1
      return {kind:'notice',text:this.being.name+'의 사슬이 다시 조여 옵니다.'}
    }
    if (this.state==='resisted') {
      const safe = {x:boss.x+106,y:boss.y+114}
      if (distance(this,safe)>54) this.advance(safe,92,dt,move)
      return
    }
    if (this.state==='rescued') {
      if (this.being.job==='farmer') {
        if (distance(this,player)>125) this.advance(player,142,dt,move)
        if (this.cooldown>0) return
        this.cooldown = 9
        return {kind:'player-heal',amount:5+Math.floor(stats(this.being).recovery*.32)}
      }
      if (distance(this,boss)>111) {
        this.advance(boss,pace[this.being.job],dt,move)
        return
      }
      if (this.cooldown>0) return
      this.cooldown = 5.8
      return {kind:'boss-hit',amount:5+Math.floor(stats(this.being).attack*.42)}
    }
    if (this.tell) {
      this.tell.time -= dt
      if (this.tell.time>0) return
      const tell = this.tell
      this.tell = undefined
      this.cooldown = this.recovery()
      return {kind:'strike',tell}
    }
    if (this.state==='bound'&&this.being.job!=='warrior') {
      if (distance(this,boss)>133) this.advance(boss,pace[this.being.job],dt,move)
      if (this.being.job==='miner') {
        this.warding = distance(this,boss)<161
        if (phase>=2&&this.cooldown<=0&&distance(this,player)<132) this.beginAttack(player)
        return
      }
      if (this.cooldown>0 || distance(this,boss)>165) return
      this.cooldown = 8
      return {kind:'boss-heal',amount:3+stage(this.being)}
    }
    const reach = this.being.job==='farmer'?226:106
    if (distance(this,player)>reach*.88) this.advance(player,pace[this.being.job],dt,move)
    if (this.cooldown<=0&&distance(this,player)<=reach) this.beginAttack(player)
  }

  private relationship(player: SoldPlayer) {
    const remembers = this.being.memories.some(m=>m.event==='work'&&m.companion===player.slot)
    const betrayal = this.being.memories.some(m=>m.event==='sold') ? 8 : 0
    return this.being.trust+bond(this.being,player.slot)*.75+(remembers?9:0)-
      betrayal+(this.being.dna.genes.trait==='loyal'?9:0)
  }

  private recovery() {
    const fierce = this.being.dna.genes.trait==='fierce'||this.being.dna.personality===0
    return fierce?2.9:3.6
  }

  private beginAttack(player: SoldPlayer) {
    const job = this.being.job
    this.angle = heading(this,player)
    this.tell = {
      x:this.x,y:this.y,angle:this.angle,shape:job==='farmer'?'ray':'circle',
      range:job==='farmer'?240:job==='miner'?122:117,
      time:this.being.dna.personality===2?.91:.72,
      damage:9+Math.floor(stats(this.being).attack*.71),
      name:job==='farmer'?'묶인 별씨':job==='miner'?'사슬 결정':'빼앗긴 칼날',parryable:true,
    }
  }

  private advance(target: Point, speed: number, dt: number, move?: (dx:number,dy:number)=>void) {
    this.angle = heading(this,target)
    const dx = Math.cos(this.angle)*speed*dt
    const dy = Math.sin(this.angle)*speed*dt
    if (move) move(dx,dy)
    else {
      this.x = clamp(this.x+dx,44,span-44)
      this.y = clamp(this.y+dy,ceiling+30,floor-30)
    }
  }
}

export function createSoldCompanion(world: World, boss: Point, restore?: SoldSnapshot): SoldCompanion|undefined {
  const encounter = world.encounter
  if (!encounter||encounter.kind==='return') return
  const being = world.beings[encounter.slot]
  if (!being?.sold) return
  return new SoldCompanion(being,encounter.slot,encounter.kind,boss,restore)
}
