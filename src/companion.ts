import { bond, inspect, type Being } from './engine.ts'
import { appearance } from './dna-appearance.ts'
import { ceiling, floor, span, type Obstacle, type Point } from './expeditions.ts'

// Pick distinct resting spots around the Creator. Do not project an entire
// row onto the same rock or wall when the Creator stands in a corner.
const seats = Array.from({length:12},(_,i)=>{
  const angle=Math.PI+i*Math.PI/6
  return {x:Math.cos(angle),y:Math.sin(angle)}
})
export function formationAround(leader:Point, rocks:Obstacle[]) {
  const spots:Point[]=[]
  for(const preferred of [2,0,10]){
    let best:Point|undefined
    let score=-Infinity
    for(const radius of [104,142,78,159]){
      for(const seat of seats){
        const x=leader.x+seat.x*radius, y=leader.y+seat.y*radius
        if(x<44||x>span-35||y<ceiling+21||y>floor-21)continue
        if(rocks.some(s=>(x-s.x)**2+(y-s.y)**2<(s.r+24)**2))continue
        const room=spots.reduce((m,p)=>Math.min(m,Math.hypot(x-p.x,y-p.y)),80)
        const value=seat.x*seats[preferred].x+seat.y*seats[preferred].y
          -Math.abs(radius-104)*.01-Math.max(0,76-room)*.08
        if(value>score){score=value;best={x,y}}
      }
      if(score>.99)break
    }
    spots.push(best??{x:leader.x,y:leader.y})
  }
  return spots
}

export function companionInstinct(being: Being, active: Being) {
  const { personality, genes } = being.dna
  const activeSlot = Number(active.dna.id.split('-').at(-1))
  // The Creator has no party slot. In this case remember shared group work.
  const creator = active.dna.id.endsWith('-creator')
  const species=creator?appearance(being.dna).species:undefined
  const pair = bond(being, creator ? undefined : activeSlot)
  const { mood, history } = inspect(being)
  const latest = history[0]
  const workedTogether = history.some(memory => memory.event === 'work' && (creator || memory.companion === activeSlot))
  const rested = latest?.event === 'rest'
  const grief = being.trust < 70 && (mood === '상실' || history.some(memory => memory.event === 'loss'))
  const curious = !grief && (personality === 3 || genes.gift || being.job === genes.talent||species==='fox')
  const bold = !grief && (personality === 0 || genes.trait === 'fierce')
  const protective = personality === 2 || genes.trait === 'protective' || (genes.trait === 'loyal' && pair >= 45)||species==='stag'
  const healing = (being.job === 'farmer'||(species==='spirit'&&pair>=30)) && being.trust >= 60 && !grief
  const protectiveRange = 112 + (pair >= 30 ? 43 : 0) + (workedTogether ? 12 : 0)
  const leash = grief ? 113 : bold ? 354 + pair / 3 : 198 + pair + (personality === 3 ? 28 : 0)
  const followSpeed = 178 + Math.min(24, pair / 3) + (workedTogether ? 11 : 0) + (grief ? 9 : 0)
    +(species==='fox'?26:species==='manta'?18:0)
  const assistInterval = (bold ? 1.62 : 2.05) + (grief ? .31 : 0) - (rested ? .16 : 0) - (workedTogether ? .13 : 0)
    +(species==='dragon'?.26:species==='celestial'?.20:0)
  const scoutRange=grief?0:species==='fox'?366:curious?325:bold?237:158
  const reachBonus=species==='celestial'?58:species==='manta'?31:0
  const powerBonus=species==='dragon'?5:0
  const attuned=creator&&being.trust>=65&&pair>=30&&!grief

  let explanation = '전열을 따라가며 빈틈을 노립니다.'
  if (grief) explanation = '이별의 기억 때문에 먼 적을 쫓지 않습니다.'
  else if (healing) explanation = '쌓인 신뢰를 바탕으로 위험할 때 회복을 돕습니다.'
  else if (protective && pair >= 30) explanation = '함께한 기억 덕에 더 넓은 거리에서 엄호합니다.'
  else if (protective) explanation = '전열 가까이에서 공격을 대신 막을 준비를 합니다.'
  else if (bold) explanation = '맹렬한 기질로 먼저 추격해 빈틈을 노립니다.'
  else if (curious) explanation = '가까운 흔적을 먼저 살피고 공명 에너지를 되찾습니다.'
  else if (rested) explanation = '휴식 뒤에는 협공 간격이 짧아집니다.'
  else if (workedTogether) explanation = '함께 일한 동료를 빠르게 따라가 협공합니다.'

  if(species&&!grief)explanation+=' '+({
    fox:'여우는 먼 곳의 흔적을 감지합니다.',stag:'사슴은 창조주 곁을 지킵니다.',
    spirit:'정령은 유대 30과 신뢰 60부터 치유합니다.',manta:'가오리는 빠르게 접근해 먼 거리에서 공격합니다.',
    dragon:'비룡은 느리고 강하게 내리칩니다.',celestial:'올빼미는 천천히 먼 적을 조준합니다.',
  })[species]
  return { bold, curious, protective, protectiveRange, leash, grief, healing, followSpeed, assistInterval, explanation,
    scoutRange, reachBonus, powerBonus, attuned }
}
