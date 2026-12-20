import { bond, stage, stats, type Being, type World } from './engine.ts'
import { response } from '../life-zero-dna/engine.ts'
import { appearance, appearanceNames } from './dna-appearance.ts'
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
  chains?: number
  vulnerable?: number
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
  readonly maxChains: number
  chains: number
  vulnerable=0
  private readonly duel: boolean
  private cooldown: number
  private appealDelay = 0
  private openings = 0
  private pause = 0
  #peers:SoldCompanion[]=[]

  constructor(being: Being, slot: number, kind: 'revenge'|'hesitate', boss: Point, restore?: SoldSnapshot, duelIndex?:number) {
    this.duel=duelIndex!==undefined
    this.maxChains=4+stage(being)+(being.dna.genes.trait==='protective'?1:0)
    this.chains=this.maxChains
    this.slot = slot
    this.being = being
    this.state = kind
    this.x = clamp(boss.x+102, 44, span-44)
    this.y = clamp(boss.y+93, ceiling+30, floor-30)
    this.cooldown = kind==='hesitate'?10:2
    if(duelIndex!==undefined){
      this.x=[448,650,740][duelIndex]
      this.y=[521,368,650][duelIndex]
      this.cooldown=.9+duelIndex*1.2+(kind==='hesitate'?2:0)
    }
    if (restore?.slot!==slot || !states.includes(restore.state)) return
    this.state = restore.state
    if(this.duel&&typeof restore.vulnerable==='number')this.vulnerable=clamp(restore.vulnerable,0,3)
    if(this.duel&&Number.isInteger(restore.chains)) this.chains=this.resolved?0:clamp(restore.chains!,1,this.maxChains)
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

  get resolved(){return this.state==='rescued'||this.state==='resisted'}
  // A duel shares one attack lane. Link actors after constructing them so
  // checkpoints only need the original tell and cooldown of each combatant.
  faceTogether(group:SoldCompanion[]){this.#peers=group}
  get label() {
    if(this.duel){
      if(this.state==='rescued')return '구출 · 자유'
      if(this.state==='resisted')return '사슬 파괴'
      if(this.pause>0)return '기억을 되찾는 중'
      if(this.vulnerable>0)return '사슬 노출'
      if(this.tell)return this.duelSkill(this.tell.shape==='ray')
    }
    return labels[this.state]
  }

  // In the adventure, the Creator is striking a shackle, never killing a being.
  // A parry, or an early crack on a familiar shackle, allows a gentler release.
  breakChain(heavy:boolean) {
    if(!this.duel||this.resolved||this.vulnerable<=0)return
    this.chains=Math.max(0,this.chains-(heavy?2:1))
    if(this.chains===0){
      this.vulnerable=0
      this.state='resisted'
      this.tell=undefined
      this.pause=0
    }
  }
  get hostile() { return this.state==='revenge'||this.state==='bound' }

  snapshot(): SoldSnapshot {
    return {slot:this.slot,state:this.state,x:this.x,y:this.y,chains:this.chains,vulnerable:Math.max(0,this.vulnerable),appealDelay:Math.max(0,this.appealDelay),openings:this.openings,
      cooldown:Math.max(0,this.cooldown),pause:Math.max(0,this.pause),tell:this.tell?{...this.tell}:undefined}
  }

  canAppeal(player: SoldPlayer, phase: number) {
    if (this.state==='rescued'||this.appealDelay>0||this.tell||distance(this,player)>125) return false
    if(this.duel){
      if(this.resolved)return false
      const memory=this.relationship(player)
      const cracks=this.maxChains-this.chains
      return this.pause>0||cracks>=(memory>=46?1:memory>=30?2:this.maxChains-1)
    }
    // Familiar partners can reach an undecided companion. Hostile ones need a clear opening.
    if (this.state==='resisted') {
      return phase>=2 && (this.relationship(player)>=44 || this.openings>=2)
    }
    return this.state==='hesitate'||this.pause>0||this.openings>0||
      (this.state==='bound'&&phase>=2&&this.relationship(player)>=53)
  }

  appeal(player: SoldPlayer, phase: number): 'resisted'|'rescued'|undefined {
    if (!this.canAppeal(player,phase)) return
    if(this.duel){
      this.state='rescued'
      this.vulnerable=0
      this.chains=0
      this.pause=0
      return this.state
    }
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
    if(this.duel)this.vulnerable=3
    this.cooldown = 3.8
    this.openings = Math.min(3,this.openings+1)
    this.warding = false
  }

  tick(dt: number, player: SoldPlayer, boss: Point, phase: number, move?: (dx:number,dy:number)=>void): SoldEffect|undefined {
    this.appealDelay -= dt
    this.pause -= dt
    if(this.vulnerable>0)this.vulnerable=Math.max(0,this.vulnerable-dt)
    this.cooldown -= dt
    this.warding = false
    if(this.duel&&this.resolved){
      // No free extra ally on an all-sold run. Each released life leaves of its own accord.
      const safe={x:115+this.slot*125,y:ceiling+38}
      if(distance(this,safe)>5)this.advance(safe,148,dt,move)
      return
    }
    if (this.pause>0) return
    if (this.state==='hesitate') {
      if (this.cooldown>0) return
      this.state = 'bound'
      this.cooldown = 1
      if(this.duel){
        const line=this.being.memories.some(m=>m.event==='loss')?'다른 아이들도 이렇게 아팠을까?':
          bond(this.being)>=30?'우리, 함께였잖아. 어서 피해!':
          this.being.memories.some(m=>m.event==='talk')?'그 목소리… 기억해. 피해!':'몸이 말을 듣지 않아. 피해!'
        return {kind:'notice',text:this.being.name+'  “'+line+'”'}
      }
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
      if(this.duel)this.vulnerable=this.being.dna.genes.trait==='fierce'?.96:1.35
      return {kind:'strike',tell}
    }
    if(this.vulnerable>0)return
    if (!this.duel&&this.state==='bound'&&this.being.job!=='warrior') {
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
    const species=this.duel?appearance(this.being.dna).species:undefined
    const reach = this.being.job==='farmer'?226:species==='celestial'?178:species==='manta'?141:106
    if (distance(this,player)>reach*.88) {
      // Fan out by original slot so a crowd stays readable in a solo confrontation.
      const angle=(this.slot-1)*Math.PI*.62
      const destination=this.duel?{x:player.x+Math.cos(angle)*61,y:player.y+Math.sin(angle)*61}:player
      this.advance(destination,pace[this.being.job]+(species==='fox'?26:species==='manta'?18:0),dt,move)
    }
    if (this.cooldown<=0&&distance(this,player)<=reach&&
      !this.#peers.some(other=>other!==this&&!other.resolved&&other.tell))this.beginAttack(player)
  }

  private relationship(player: SoldPlayer) {
    const remembers = this.being.memories.some(m=>this.duel?m.event==='talk':m.event==='work'&&m.companion===player.slot)
    const betrayal = this.being.memories.some(m=>m.event==='sold') ? 8 : 0
    const shared=this.duel?bond(this.being):bond(this.being,player.slot)
    return this.being.trust+shared*.75+(remembers?9:0)-
      betrayal+(this.being.dna.genes.trait==='loyal'?9:0)
  }

  private recovery() {
    const fierce = this.being.dna.genes.trait==='fierce'||this.being.dna.personality===0
    if(this.duel)return fierce?1.85:2.55
    return fierce?2.9:3.6
  }

  // Derive visible text from the original companion, never from a saved HUD string.
  private duelSkill(ray:boolean){
    const {element}=appearance(this.being.dna)
    const action=this.being.job==='farmer'?'별씨 사격':
      this.being.job==='miner'?(ray?'결정 관통':'결정 파쇄'):(ray?'섬광 찌르기':'회전 베기')
    return appearanceNames.element[element]+' · '+action
  }

  private beginAttack(player: SoldPlayer) {
    const job = this.being.job
    const {species,element}=appearance(this.being.dna)
    const ray=job==='farmer'||(this.duel&&(species==='celestial'||species==='manta'))
    const heavy=this.duel&&species==='dragon'
    const name=job==='farmer'?'묶인 별씨':job==='miner'?'사슬 결정':'빼앗긴 칼날'
    const power=stats(this.being)
    let range=job==='farmer'?240:ray?198:job==='miner'?122:117
    let damage=9+Math.floor(power.attack*.71)+(heavy?3:0)
    if(this.duel){
      // Keep the same shared wind-up lane. Training and elemental resonance
      // shape the one telegraphed strike, never an extra unannounced attack.
      range+=stage(this.being)*3+(element==='gale'?11:0)
      if(element==='ember')damage++
      if(job==='miner')damage+=Math.min(2,Math.floor(power.defense/4))
      if(job==='farmer')damage+=Math.min(2,Math.floor(power.recovery/6))
      // Familiar voices let them pull a blow even before the chain is broken.
      const restraint=clamp(Math.floor(this.relationship(player)/20),0,4)
      damage-=restraint
    }
    this.angle = heading(this,player)
    this.tell = {
      x:this.x,y:this.y,angle:this.angle,shape:ray?'ray':'circle',
      range,
      time:heavy?.98:this.being.dna.personality===2?.91:.72,
      damage,name:this.duel?this.duelSkill(ray):name,parryable:true,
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

export function createConfrontation(world:World,boss:Point) {
  const group=world.sold.map((being,i)=>{
    const slot=world.beings.indexOf(being)
    const reaction=response({sold:true,trust:being.trust,bond:bond(being),dna:being.dna.genes})
    const save=world.actionSoldGroup?.find(actor=>actor.slot===slot)
    // Even a high-bond "return" starts here in person. The player must act.
    return new SoldCompanion(being,slot,reaction.kind==='revenge'?'revenge':'hesitate',boss,save,i)
  })
  for(const actor of group)actor.faceTogether(group)
  return group
}
