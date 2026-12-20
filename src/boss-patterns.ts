export const bossNames = ['Fallen Merchant', 'Collector of Life', 'False Creator'] as const
export const bossTitles = ['타락한 상인', '생명을 거두는 자', '거짓 창조주'] as const

export type BossPattern = {
  name: string
  shape: 'circle' | 'ray' | 'ring'
  origin: 'boss' | 'target'
  range: number
  windup: number
  recovery: number
  damage: number
  parryable: boolean
  opening: number
  width?: number
  inner?: number
  lunge?: number
}

// Short recovery on a windup in a chain lets the next beat resolve before the
// next opening. Durations are seconds and dimensions are in world pixels.
const sealSlash: BossPattern = {
  name: '낙인의 채찍', shape: 'circle', origin: 'boss', range: 169,
  windup: 1.10, recovery: 1.05, damage: 26, parryable: true, opening: .62,
}
const chainLunge: BossPattern = {
  name: '값을 치르는 사슬', shape: 'ray', origin: 'boss', range: 525, width: 39,
  windup: 1.22, recovery: 1.38, damage: 32, parryable: true, opening: .92, lunge: 147,
}
const brokenSeal: BossPattern = {
  name: '파기된 계약', shape: 'circle', origin: 'target', range: 116,
  windup: 1.05, recovery: 1.55, damage: 38, parryable: false, opening: 1.1,
}
const scythe: BossPattern = {
  name: '수확의 칼날', shape: 'circle', origin: 'boss', range: 185,
  windup: .91, recovery: .39, damage: 29, parryable: true, opening: .36,
}
const harvestRing: BossPattern = {
  name: '생명 수확', shape: 'ring', origin: 'boss', range: 332, inner: 116,
  windup: 1.26, recovery: 1.44, damage: 39, parryable: false, opening: 1.05,
}
const siphon: BossPattern = {
  name: '빼앗긴 숨결', shape: 'ray', origin: 'boss', range: 612, width: 63,
  windup: 1.21, recovery: 1.66, damage: 36, parryable: true, opening: 1.1,
}
const collapse: BossPattern = {
  name: '별밭 붕괴', shape: 'circle', origin: 'target', range: 142,
  windup: 1.11, recovery: .52, damage: 45, parryable: false, opening: .42,
}
const falseDawn: BossPattern = {
  name: '거짓 새벽', shape: 'ring', origin: 'boss', range: 385, inner: 140,
  windup: 1.32, recovery: 1.45, damage: 48, parryable: false, opening: 1.12,
}
const decree: BossPattern = {
  name: '창조주의 판결', shape: 'ray', origin: 'boss', range: 635, width: 55,
  windup: .93, recovery: 1.72, damage: 43, parryable: true, opening: 1.2, lunge: 105,
}
const finalScythe: BossPattern = {
  name: '마지막 사슬', shape: 'circle', origin: 'boss', range: 205,
  windup: .82, recovery: .38, damage: 33, parryable: true, opening: .34,
}

const cycles = [
  [sealSlash, chainLunge, sealSlash, brokenSeal],
  [scythe, harvestRing, siphon, harvestRing, scythe, siphon],
  [collapse, decree, falseDawn, finalScythe, collapse, decree],
] as const

export function bossPattern(phase: number, turn: number, distance: number): BossPattern {
  const cycle = cycles[phase - 1] ?? cycles[0]
  const attack = cycle[turn % cycle.length]
  if (attack.shape === 'circle' && attack.origin === 'boss' && distance > attack.range + 72) {
    return phase === 1 ? chainLunge : phase === 2 ? siphon : decree
  }
  return attack
}
