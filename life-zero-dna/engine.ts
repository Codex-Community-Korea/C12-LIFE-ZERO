export type Job = 'warrior'|'farmer'|'miner'
export type Slot = 0|1|2
export type Memory = {turn:number; event:'work'|'rest'|'sold'|'loss'; who:Slot}
const jobs = ['warrior','farmer','miner'] as const
const families = ['violet','amber','cyan'] as const
const traits = ['loyal','fierce','protective'] as const
export const stages = ['빛','유년기','소년기','성체'] as const
export function genome(seed:number, slot:Slot) {
  let x=(seed+Math.imul(slot+1,0x9e3779b9))>>>0
  const draw=(n:number)=>{
    x=(Math.imul(x,1664525)+1013904223)>>>0
    return Math.floor(x/4294967296*n)
  }
  return Object.freeze({id:seed.toString(16).padStart(8,'0')+'-'+slot,
    family:families[slot], trait:traits[draw(3)]!, talent:jobs[draw(3)]!,
    hue:draw(31)-15, growth:100+draw(16), attack:4+draw(3), guard:2+draw(3),
    vitality:12+draw(5), gift:draw(10)===0})
}
export interface Being {
  slot:Slot; name:string; job:Job; readonly dna:ReturnType<typeof genome>
  xp:number; trust:number; bond:number; sold:boolean; memories:Memory[]
}
export interface Run {
  seed:number; team:Being[]; turn:number; offer:'pending'|'sold'|'refused'
  power:number; food:number; ore:number; coins:number
}
export function birth(seed:number, roster:readonly {name:string;job:Job}[]):Run {
  if(!Number.isInteger(seed)||seed<0||seed>4294967295||roster.length!==3||
    roster.some(c=>!c.name.trim()||!jobs.includes(c.job))) throw Error('Invalid birth')
  return {seed,team:roster.map(({name,job},i)=>({slot:i as Slot,name:name.trim(),job,
    dna:genome(seed,i as Slot),xp:0,trust:40,bond:0,sold:false,memories:[]})),
    turn:0,offer:'pending',power:0,food:0,ore:0,coins:0}
}
export function stage(b:Being){return Math.min(3,Math.floor(b.xp/100))}
const clamp=(n:number)=>Math.max(0,Math.min(100,n))
export function work(run:Run, slots:readonly Slot[]):Run {
  if(run.turn>=6||(run.turn===3&&run.offer==='pending')||slots.length<1||
    slots.length>2||new Set(slots).size!==slots.length||
    slots.some(i=>!run.team[i]||run.team[i]!.sold)) throw Error('Invalid turn')
  const next=structuredClone(run)
  next.turn++
  for(const b of next.team){
    if(b.sold)continue
    const active=slots.includes(b.slot)
    b.memories.push({turn:next.turn,event:active?'work':'rest',who:b.slot})
    if(!active)continue
    b.xp+=b.dna.growth
    b.trust=clamp(b.trust+10)
    if(slots.length===2)b.bond=clamp(b.bond+15)
    const amount=2+Number(b.xp>=330&&b.xp<400)+Number(b.job===b.dna.talent)+Number(b.dna.gift&&stage(b)===3)
    const key=({warrior:'power',farmer:'food',miner:'ore'} as const)[b.job]
    next[key]+=amount
  }
  return next
}
export function merchant(run:Run, sale:1|2|null):Run{
  if(run.turn!==3||run.offer!=='pending'||(sale!==null&&sale!==1&&sale!==2))
    throw Error('Invalid offer')
  const next=structuredClone(run)
  next.offer=sale===null?'refused':'sold'
  if(sale===null)return next
  next.coins+=6
  for(const b of next.team){
    b.sold=b.slot===sale
    b.trust=clamp(b.trust-(b.sold?20:10))
    b.memories.push({turn:3,event:b.sold?'sold':'loss',who:sale})
  }
  return next
}
export function response(b:Pick<Being,'sold'|'bond'|'trust'>&{dna:Pick<Being['dna'],'trait'|'attack'>}){
  if(!b.sold)return {kind:'ally',damage:0,reason:'동료로 남았다.'} as const
  if(b.bond>=45&&b.trust>=50)
    return {kind:'return',damage:0,reason:'세 번 함께 일한 기억이 상인의 명령을 이겼다.'} as const
  if(b.trust>=40||b.dna.trait==='loyal')
    return {kind:'hesitate',damage:0,reason:'창조자를 기억하고 첫 공격을 멈췄다.'} as const
  return {kind:'revenge',damage:b.dna.attack+(b.dna.trait==='fierce'?2:0),
    reason:'버려진 기억이 분노로 돌아왔다.'} as const
}
export function combat(run:Run){
  if(run.turn!==6)throw Error('Finish preparation first')
  const allies=run.team.filter(b=>!b.sold||response(b).kind==='return')
  const sold=run.team.find(b=>b.sold)
  return {hp:allies.reduce((n,b)=>n+b.dna.vitality+stage(b),0),
    attack:run.power+allies.reduce((n,b)=>n+b.dna.attack+stage(b),0),
    guard:allies.reduce((n,b)=>n+b.dna.guard,0),
    shieldOnce:allies.some(b=>b.dna.trait==='protective'&&b.bond>=30),
    encounter:sold?{name:sold.name,job:sold.job,...response(sold)}:null}
}
export function ending(run:Run,choice:'control'|'free'){
  if(run.turn!==6)throw Error('Finish preparation first')
  if(choice==='free'&&run.offer==='refused'&&run.team.every(b=>stage(b)===3))return 'rescue'
  return choice
}
export function inspect(b:Being){
  return {name:b.name,id:b.dna.id,stage:stages[stage(b)],trust:b.trust,bond:b.bond,
    mood:b.sold?'상실':b.trust>=60?'안심':'호기심',
    trait:({loyal:'충직함',fierce:'맹렬함',protective:'보호 본능'})[b.dna.trait],
    talent:({warrior:'전투',farmer:'농사',miner:'채굴'})[b.dna.talent],
    growth:b.dna.growth,history:b.memories.map(m=>m.turn+'턴 · '+({
      work:'활동',rest:'휴식',sold:'상인에게 팔림',loss:'동료와의 이별'})[m.event])}
}
