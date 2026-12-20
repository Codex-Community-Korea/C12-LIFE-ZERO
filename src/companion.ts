import { bond, inspect, type Being } from './engine.ts'

export function companionInstinct(being: Being, active: Being) {
  const { personality, genes } = being.dna
  const activeSlot = Number(active.dna.id.split('-').at(-1))
  // The Creator has no party slot. In this case remember shared group work.
  const creator = active.dna.id.endsWith('-creator')
  const pair = bond(being, creator ? undefined : activeSlot)
  const { mood, history } = inspect(being)
  const latest = history[0]
  const workedTogether = history.some(memory => memory.event === 'work' && (creator || memory.companion === activeSlot))
  const rested = latest?.event === 'rest'
  const grief = being.trust < 70 && (mood === '상실' || history.some(memory => memory.event === 'loss'))
  const curious = !grief && (personality === 3 || genes.gift || being.job === genes.talent)
  const bold = !grief && (personality === 0 || genes.trait === 'fierce')
  const protective = personality === 2 || genes.trait === 'protective' || (genes.trait === 'loyal' && pair >= 45)
  const healing = being.job === 'farmer' && being.trust >= 60 && !grief
  const protectiveRange = 112 + (pair >= 30 ? 43 : 0) + (workedTogether ? 12 : 0)
  const leash = grief ? 113 : bold ? 354 + pair / 3 : 198 + pair + (personality === 3 ? 28 : 0)
  const followSpeed = 178 + Math.min(24, pair / 3) + (workedTogether ? 11 : 0) + (grief ? 9 : 0)
  const assistInterval = (bold ? 1.62 : 2.05) + (grief ? .31 : 0) - (rested ? .16 : 0) - (workedTogether ? .13 : 0)

  let explanation = '전열을 따라가며 빈틈을 노립니다.'
  if (grief) explanation = '이별의 기억 때문에 먼 적을 쫓지 않습니다.'
  else if (healing) explanation = '쌓인 신뢰를 바탕으로 위험할 때 회복을 돕습니다.'
  else if (protective && pair >= 30) explanation = '함께한 기억 덕에 더 넓은 거리에서 엄호합니다.'
  else if (protective) explanation = '전열 가까이에서 공격을 대신 막을 준비를 합니다.'
  else if (bold) explanation = '맹렬한 기질로 먼저 추격해 빈틈을 노립니다.'
  else if (curious) explanation = '가까운 흔적을 먼저 살피고 공명 에너지를 되찾습니다.'
  else if (rested) explanation = '휴식 뒤에는 협공 간격이 짧아집니다.'
  else if (workedTogether) explanation = '함께 일한 동료를 빠르게 따라가 협공합니다.'

  return { bold, curious, protective, protectiveRange, leash, grief, healing, followSpeed, assistInterval, explanation }
}
