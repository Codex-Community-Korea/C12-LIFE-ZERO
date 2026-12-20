import type { Strike } from './action.ts'
import type { SoldSnapshot } from './sold-companion.ts'
import { genome, response, type Slot } from '../life-zero-dna/engine.ts'

export function randomStream(seed: number) {
  let n = seed >>> 0
  return () => {
    n = (n + 0x6d2b79f5) >>> 0
    let t = Math.imul(n ^ (n >>> 15), n | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const jobs = ['warrior', 'farmer', 'miner'] as const
export type Job = typeof jobs[number]
export type Move = 'attack' | 'defend' | 'heal'
export type Gear = 'blade' | 'mail' | 'blood'
export type Ending = 'control' | 'freedom' | 'rescue' | 'defeat'
type Phase = 'title' | 'birth' | 'field' | 'dusk' | 'merchant' | 'eve' | 'battle' | 'choice' | 'ending' | 'signal'
export const stages = ['빛', '유년기', '성장기', '성년기']
export const affinities = [
  { name: '새벽', color: '#ffc875' }, { name: '달빛', color: '#82ebff' },
  { name: '꿈결', color: '#cd9aff' },
]
export const personalities = ['용감한', '다정한', '신중한', '호기심 많은', '묵묵한']
export const traits = ['불꽃', '뿌리', '바위']
export const instincts = { loyal: '충직함', fierce: '맹렬함', protective: '보호 본능' }
export const terms = { days: 6, protectedSlots: [0], saleLimit: 1, price: 16, gearCost: 4, bossHp: 390 }
export interface DNA {
  id: string
  personality: number
  affinity: number
  trait: number
  attack: number
  life: number
  defense: number
  readonly genes: ReturnType<typeof genome>
}
type Memory = { day: number; event: 'work' | 'rest' | 'sold' | 'loss' | 'talk'; line?:string; companion?: number; shared?:boolean }
export interface Being {
  adventure?: boolean
  readonly dna: DNA
  name: string
  job: Job
  xp: number
  sold: boolean
  trust: number
  memories: Memory[]
}
export function genomes(seed: number): DNA[] {
  const random = randomStream(seed)
  const draw = (pool: number[]) => pool.splice(Math.floor(random() * pool.length), 1)[0]
  const colors = affinities.map((_, i) => i)
  const tempers = personalities.map((_, i) => i)
  const talents = traits.map((_, i) => i)
  return jobs.map((_, i) => {
    const personality = draw(tempers)
    return Object.freeze({
      id: (seed >>> 0).toString(36) + '-' + i,
      affinity: draw(colors), personality, trait: draw(talents),
      attack: 4 + Math.floor(random() * 3) + (personality === 0 ? 2 : 0),
      life: 10 + Math.floor(random() * 4) + (personality === 4 ? 5 : 0),
      defense: personality === 2 ? 2 : 1,
      genes: genome(seed, i as Slot),
    })
  })
}
export const stage = (b: Being) => Math.min(3, Math.floor(b.xp * b.dna.genes.growth / 100))
export const bond = (b: Being, companion?: number) => Math.min(100, 15 * b.memories.filter(m =>
  ((m.event === 'work' && m.companion !== undefined) || (m.event === 'talk' && m.shared)) &&
  (companion === undefined || m.companion === companion)).length)
export function inspect(b: Being) {
  const { genes } = b.dna
  const recent = b.memories.at(-1)?.event
  return {
    id: genes.id, trait: instincts[genes.trait], talent: genes.talent, growth: genes.growth,
    trust: b.trust, bond: bond(b), history: b.memories.slice(-3).reverse(),
    mood: b.sold ? (b.trust >= 40 ? '그리움' : '상처') : recent === 'loss' ? '상실' :
      b.trust >= 70 ? '확신' : b.trust >= 60 ? '안심' : '호기심',
  }
}
export const auraHue = (d: DNA) => [37, 189, 273][d.affinity] + d.genes.hue
export function stats(b: Being) {
  const s = stage(b)
  const d = b.dna
  const bonus = s === 3 ? 2 : 0
  return {
    attack: d.attack + s + (d.trait === 0 ? s : 0) + (b.job === 'warrior'
      ? 2 * b.xp + bonus + (d.genes.talent === b.job ? b.xp : 0) + Number(s === 3 && d.genes.gift) : 0),
    life: d.life + 3 * s + (d.trait === 1 ? 3 * s : 0),
    defense: d.defense + (d.trait === 2 ? s : 0) + (b.job === 'miner' ? b.xp + bonus : 0),
    recovery: (d.personality === 1 ? 4 : 0) + (b.job === 'farmer' ? 4 * s + 2 * bonus : 0),
  }
}

export function activity(b: Being) {
  const next = { ...b, xp: b.xp + 1 }
  const genes = b.dna.genes
  const fast = next.xp === 3 && next.xp * genes.growth >= 330
  const yieldCount = 2 + Number(stage(next) >= 2) + Number(b.dna.personality === 3) +
    Number(b.job === genes.talent) + Number(genes.gift && stage(next) === 3) + Number(fast)
  return {
    food: b.job === 'farmer' ? yieldCount : 0,
    ore: b.job === 'miner' ? yieldCount : 0,
    attack: stats(next).attack - stats(b).attack,
    defense: stats(next).defense - stats(b).defense,
    recovery: stats(next).recovery - stats(b).recovery,
    life: stats(next).life - stats(b).life,
    grew: stage(next) > stage(b),
    fast,
  }
}

export const support = {
  warrior: '매 공격에 피해 6 추가',
  farmer: '매 턴 지배자의 생명 5 회복',
  miner: '아군의 공격 피해 6 감소',
}
const patterns = [
  { name: '사슬 채찍', power: 28 }, { name: '천벌', power: 57 },
  { name: '잿빛 비', power: 13 }, { name: '영혼 수확', power: 33 },
]
type Encounter = { slot: number; kind: 'return'|'hesitate'|'revenge'; reason: string; damage: number }
const phases: Phase[] = ['title','birth','field','dusk','merchant','eve','battle','choice','ending','signal']
export class World {
  phase: Phase = 'title'
  adventure = false
  // Older v1 checkpoints remain on their uninterrupted exploration route.
  story = false
  teaserSeen = false
  creator: 'male'|'female' = 'female'
  core = 100
  shake = true
  wasd = false
  awakened = false
  merchantSeal = false
  fireDay = 0
  resolve = 0
  journal: string[] = []
  discoveries: number[] = []
  roaming = false
  visiting = 0
  echoes:number[]=[]
  homeField?: World['fieldSave']
  get region(){return this.phase==='battle'?7:this.visiting||this.day}
  canTravel(region:number){
    return this.adventure&&this.phase==='field'&&region!==this.region&&
      (region===this.day||(region>=1&&region<this.day&&this.discoveries.includes(region)))
  }
  travel(region:number){
    if(!this.canTravel(region))return false
    if(!this.visiting)this.homeField=this.fieldSave
    const selected=this.fieldSave?.selected
    this.visiting=region===this.day?0:region
    this.fieldSave=this.visiting?{x:112,y:518,nodes:[],selected,cleared:true}:this.homeField
    if(this.fieldSave)this.fieldSave.selected=selected
    if(!this.visiting)this.homeField=undefined
    return true
  }
  fieldSave?: {x:number;y:number;nodes:number[];cleared:boolean;selected?:number;simulation?:import('./action.ts').SimulationSnapshot}
  actionSoldGroup?: SoldSnapshot[]
  readonly seed: number
  readonly dna: DNA[]
  beings: Being[] = []
  day = 1
  food = 4
  ore = 0
  gold = 0
  gear = { blade: 0, mail: 0, blood: 0 }
  results: { being: Being, gain: ReturnType<typeof activity> }[] = []
  hp = 0
  enemy = terms.bossHp
  round = 1
  focus = false
  last?: { move: Move, dealt: number, lost: number, healed: number, restored: number, protected: boolean }
  ending?: Ending
  cinemaSeen = false
  encounter?: Encounter
  shield = false
  expeditionRoom = 0
  expeditionLife?: number
  expeditionTraining?: number[]
  actionStarted = false
  actionSold?: SoldSnapshot
  actionProgress?: { simulation?:import('./action.ts').SimulationSnapshot; elapsed:number; charge:number; pattern:number; bossX:number; bossY:number; cracks?:number; bossCooldown?:number; bossExposed?:number; bossTell?:Strike; slot:number; x:number; y:number }
  private battleFood?: number
  battleCore?: number

  constructor(seed: number, adventure=false) {
    this.adventure=adventure
    this.seed = seed >>> 0
    this.dna = genomes(this.seed)
  }
  snapshot() {
    const { dna: _dna, beings, results, ...state } = this
    return { version: 1, state, beings: beings.map(({ dna: _genome, ...being }) => being),
      results: results.map(({ being, gain }) => ({ slot: beings.indexOf(being), gain })) }
  }
  static restore(save: ReturnType<World['snapshot']>) {
    if (save.version !== 1 || !phases.includes(save.state?.phase) ||
        !Number.isInteger(save.state.seed) || save.state.seed < 0 || save.state.seed > 0xffffffff ||
        !Array.isArray(save.beings) || save.beings.length > 3) throw Error('Invalid checkpoint')
    const w = new World(save.state.seed)
    Object.assign(w, save.state)
    w.beings = save.beings.map((b, i) => ({ ...b, dna: w.dna[i] }))
    w.results = save.results.map(({ slot, gain }) => ({ being: w.beings[slot], gain }))
    return w
  }
  get party() { return this.beings.filter(b => !b.sold) }
  get sold() { return this.beings.filter(b => b.sold) }
  get bonded() { return this.party.length === 3 && this.party.every(b => stage(b) === 3 && (this.adventure || b.trust >= 70)) }
  get allies() {
    if(this.adventure)return this.party
    return this.beings.filter((b, i) => !b.sold || (this.encounter?.kind === 'return' && i === this.encounter.slot))
  }
  get links() {
    const party = this.allies
    return party.flatMap((b, i) => party.slice(i + 1)
      .filter(other => bond(b, this.beings.indexOf(other)) >= 30)
      .map(other => [b, other] as const))
  }
  get power() { return this.powerWith(this.gear) }
  powerWith(gear:World['gear']) {
    const total = {
      attack: gear.blade * 6 + gear.blood * 10,
      life: (this.adventure?120:46) + gear.mail * 6 - gear.blood * 9,
      defense: gear.mail * 4 + 2 * this.links.length,
      recovery: 28,
    }
    for (const b of this.allies) {
      const x = stats(b)
      total.attack += x.attack
      total.life += x.life
      total.defense += x.defense
      total.recovery += x.recovery
    }
    return total
  }
  start() {
    if (this.phase === 'title') this.phase = 'birth'
  }
  birth(name: string, job: Job) {
    const trimmed = name.trim()
    if (this.phase !== 'birth' || !trimmed || trimmed.length > 8 || !jobs.includes(job)) return
    if(this.adventure)this.core-=6
    this.beings.push({ ...(this.adventure?{adventure:true}:{}), dna: this.dna[this.beings.length], name: trimmed, job, xp: 0, sold: false, trust: 40, memories: [] })
    if (this.beings.length === 3) this.phase = 'field'
  }
  growthCost(slots: number[]) {
    return this.adventure ? slots.filter(i=>this.beings[i]&&stage(this.beings[i])<3).length*4 : 0
  }
  work(slots: number[]) {
    if(this.visiting)return
    if (this.phase !== 'field' || (!this.adventure && slots.length < 1) || slots.length > 2 || new Set(slots).size !== slots.length) return
    if (slots.some(i => !this.beings[i] || this.beings[i].sold)) return
    const cost=this.growthCost(slots)
    if(cost>this.core)return
    this.core-=cost
    this.results = slots.map(i => {
      const being = this.beings[i]
      const gain = activity(being)
      this.food += gain.food
      this.ore += gain.ore
      if (gain.fast && being.job === 'warrior') this.gold++
      being.xp++
      return { being, gain }
    })
    this.beings.forEach((b, i) => {
      if (b.sold) return
      const active = slots.includes(i)
      if (active) b.trust = Math.min(100, b.trust + 10)
      const companion = active ? slots.find(slot => slot !== i) : undefined
      b.memories.push({ day: this.day, event: active ? 'work' : 'rest',
        ...(companion === undefined ? {} : { companion }) })
    })
    this.gold++
    this.phase = 'dusk'
  }
  advance() {
    if (this.phase !== 'dusk') return
    if (this.day === 3) this.phase = 'merchant'
    else if (this.day === terms.days) this.phase = 'eve'
    else this.tomorrow()
  }
  private tomorrow() {
    this.fieldSave=undefined
    this.roaming=false
    this.visiting=0
    this.homeField=undefined
    this.expeditionRoom = 0
    this.expeditionLife = undefined
    this.expeditionTraining = undefined
    this.day++
    this.phase = 'field'
  }
  canSell(slot: number) {
    if(this.adventure)return this.phase==='merchant'&&!!this.beings[slot]&&!this.beings[slot].sold
    return this.phase === 'merchant' && !!this.beings[slot] && !this.beings[slot].sold &&
      !terms.protectedSlots.includes(slot) && this.sold.length < terms.saleLimit && this.party.length > 1
  }
  bargain(slot: number | null) {
    if (this.phase !== 'merchant') return
    if (slot !== null) {
      if (!this.canSell(slot)) return
      this.beings.forEach((b, i) => {
        if (b.sold) return
        b.sold = i === slot
        b.trust = Math.max(0, b.trust - (b.sold ? 20 : 10))
        b.memories.push({ day: this.day, event: b.sold ? 'sold' : 'loss', companion: slot })
      })
      if(this.adventure)this.journal.push(this.beings[slot].name+'의 이름이 계약서에 새겨졌다.')
      this.gold += terms.price
      if (this.beings.some((_, i) => this.canSell(i))) return
    }
    this.tomorrow()
  }
  // In the adventure both v1 balances are interchangeable Life Energy.
  // Keep the saved fields and debit order so older checkpoints load losslessly.
  get funds() { return this.ore + this.gold }
  get forgeCost(){
    const ore=Math.min(this.ore,terms.gearCost)
    return {ore,gold:terms.gearCost-ore,core:this.adventure?3:0}
  }
  canForge(item: Gear) {
    const available=this.phase==='field'||this.phase==='eve'||this.adventure&&['dusk','merchant','battle'].includes(this.phase)
    return available && this.core>=this.forgeCost.core && this.funds >= terms.gearCost &&
      (item !== 'blood' || this.power.life > 40)
  }
  forge(item: Gear) {
    if (!this.canForge(item)) return
    const cost=this.forgeCost
    this.ore-=cost.ore
    this.gold-=cost.gold
    this.gear[item]++
    // A retry restores phase drains, but the upgraded gear and its cost persist.
    if(this.adventure&&this.phase==='battle')this.battleCore=(this.battleCore??this.core)-cost.core
    this.core-=cost.core
  }
  enterBattle() {
    if (this.phase !== 'eve') return
    this.battleFood = this.food
    if(this.adventure)this.battleCore=this.core
    const slot = this.beings.findIndex(b => b.sold)
    if (!this.adventure && slot !== -1) {
      const b = this.beings[slot]
      const answer = response({ sold: b.sold, bond: bond(b), trust: b.trust, dna: b.dna.genes })
      if (answer.kind !== 'ally') this.encounter = { ...answer, slot }
    }
    this.beginAttempt()
  }
  retryBattle() {
    if (this.phase === 'ending' && this.ending === 'defeat') this.beginAttempt()
  }
  private beginAttempt() {
    this.actionStarted = false
    this.actionSold = undefined
    this.actionSoldGroup = undefined
    this.actionProgress = undefined
    this.food = this.battleFood!
    if(this.adventure)this.core=this.battleCore??this.core
    this.round = 1
    this.enemy = terms.bossHp
    this.focus = false
    this.last = undefined
    this.ending = undefined
    this.shield = this.allies.some(b => b.dna.genes.trait === 'protective' && bond(b) >= 30)
    this.hp = this.power.life - (this.encounter?.damage ?? 0)
    this.phase = 'battle'
  }
  beginActionBattle() {
    if (this.phase !== 'battle') return
    if(this.adventure)this.battleCore??=this.core
    if(this.actionStarted)return
    this.actionStarted = true
    if (this.enemy === terms.bossHp && this.encounter?.kind === 'revenge' &&
        this.hp === this.power.life - this.encounter.damage) {
      this.hp = this.power.life
    }
  }
  get hostile() { return this.sold.filter(b => !this.allies.includes(b)) }
  private helpers(job: Job) { return this.hostile.filter(b => b.job === job).length }
  get intent() {
    const base = patterns[(this.round - 1) % patterns.length]
    const rage = Math.floor((this.round - 1) / patterns.length) * 4
    const raw = base.power + rage + 6 * this.helpers('warrior')
    return { name: base.name, raw, rage, damage: Math.max(2, raw - this.power.defense) }
  }
  get strike() {
    return Math.max(1, Math.floor(this.power.attack * (this.focus ? 1.5 : 1)) - 6 * this.helpers('miner'))
  }
  get canHeal() { return this.food >= 2 && this.hp < this.power.life }
  get canDefend() { return this.last?.move !== 'defend' }
  fight(move: Move) {
    if (this.phase !== 'battle' || (move === 'heal' && !this.canHeal) || (move === 'defend' && !this.canDefend)) return
    const dealt = move === 'attack' ? Math.min(this.strike, this.enemy) : 0
    const healed = move === 'heal' ? Math.min(this.power.recovery, this.power.life - this.hp) : 0
    if (move === 'heal') this.food -= 2
    if (move === 'attack') this.focus = false
    if (move === 'defend') this.focus = true
    this.enemy -= dealt
    // Lethal strikes end combat before the opponent or a bonded servant can act.
    const incoming = this.enemy && move !== 'defend' ? this.intent.damage : 0
    const protectedHit = this.shield && incoming >= this.hp + healed
    const lost = protectedHit ? 0 : Math.min(this.hp + healed, incoming)
    if (protectedHit) this.shield = false
    this.hp += healed - lost
    const restored = this.enemy ? Math.min(5 * this.helpers('farmer'), terms.bossHp - this.enemy) : 0
    this.enemy += restored
    this.last = { move, dealt, lost, healed, restored, protected: protectedHit }
    if (!this.hp) {
      this.phase = 'ending'
      this.ending = 'defeat'
    } else if (!this.enemy) this.phase = 'choice'
    else this.round++
  }
  finishActionBattle(won: boolean) {
    if (this.phase !== 'battle') return
    if (won) {
      this.enemy = 0
      if(this.adventure)this.core=0
      this.phase = 'choice'
    } else {
      this.hp = 0
      this.phase = 'ending'
      this.ending = 'defeat'
    }
  }
  choose(control: boolean) {
    if (this.phase !== 'choice') return
    if(this.adventure)this.core=0
    this.ending = control ? 'control' : this.bonded ? 'rescue' : 'freedom'
    this.phase = 'ending'
  }
  signal() {
    if (this.phase === 'ending' && this.ending !== 'defeat') this.phase = 'signal'
  }
}
