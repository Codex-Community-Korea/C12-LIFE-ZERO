import { combatValues, openingEnergy } from './combat-values.ts'
import { icon } from './icons.ts'
import { terms, type Gear, type World } from './engine.ts'

const items={
  blade:{label:'별의 칼날',glyph:'warrior'},
  mail:{label:'밤의 갑옷',glyph:'defend'},
  blood:{label:'핏빛 각인',glyph:'heart'},
} as const
const stats={attack:'공격력',defense:'방어력',life:'최대 체력'} as const
const keys=Object.keys(stats) as (keyof typeof stats)[]
export function upgradeButton(w:World){
  return `<button type="button" class="upgrade-button${w.canForge('blade')?' affordable':''}" data-act="forge" aria-keyshortcuts="U">
    ${icon('forge')}<b>강화</b><kbd>U</kbd><small>생명 에너지 <b>${w.funds}</b></small></button>`
}
export function creatorStats(w:World,energy=openingEnergy(w)){
  const v=combatValues(w)
  return `<div class="creator-stats">
    ${keys.map(k=>`<span>${icon(k==='life'?'heart':k==='defense'?'defend':'warrior')}${stats[k]} <b data-stat="${k}">${v[k]}</b></span>`).join('')}
    <span>${icon('star')}공명 충전 <b data-stat="energy">${energy}%</b></span>
  </div>`
}
function changes(w:World,key:Gear,preview:boolean){
  const before=combatValues(w),after=combatValues(w,key)
  return keys.filter(k=>after[k]!==before[k]).map(k=>{
    const n=after[k]-before[k]
    const diff=`<strong class="${n<0?'debit':'credit'}">${n>0?'+':''}${n}</strong>`
    return `<span>${stats[k]} ${preview?`${before[k]} → <b>${after[k]}</b> (${diff})`:diff}</span>`
  }).join('')
}
export function receipt(w:World,key:Gear){
  return `${icon('check')}${items[key].label} +${w.gear[key]+1}강　${changes(w,key,false)}`
}
export function workshop(w:World,energy?:number,notice?:string){
  const cost=w.forgeCost
  const price=`생명 에너지 ${terms.gearCost} + 코어 ${cost.core}%`
  const locked=w.core<cost.core?'코어 부족':w.funds<terms.gearCost?'생명 에너지 '+(terms.gearCost-w.funds)+' 부족':''
  return `<h2>별빛 대장간</h2>
    ${creatorStats(w,energy)}
    <div class="supplies">
      <span>${icon('ore')}생명 에너지 <b data-resource="life">${w.funds}</b><small>창조주의 장비 강화</small></span>
      <span>${icon('dawn')}코어 <b data-resource="core">${w.core}%</b><small>성장과 강화에 쓰는 별의 수명</small></span>
      <span>${icon('farmer')}식량 <b data-resource="food">${w.food}</b><small>모닥불에서 나누기</small></span>
    </div>
    <div class="forge-price"><span>강화 비용　<b>${price}</b></span>${locked?`<em>${locked}</em>`:
      `<span>강화 후 생명 에너지 <b>${w.funds-terms.gearCost}</b> · 코어 <b>${w.core-cost.core}%</b></span>`}</div>
    <div class="smith-list">${(Object.keys(items) as Gear[]).map(key=>{
      const {label,glyph}=items[key]
      const level=w.gear[key]
      return `<button data-act="gear:${key}" ${w.canForge(key)?'':'disabled'}>
        ${icon(glyph)}<span class="smith-name">${label}<small>+${level}강 → +${level+1}강</small></span>
        <span class="smith-delta">${changes(w,key,true)}</span>
        <em>${key==='blood'&&w.power.life<=40?'체력 부족':'강화'}</em></button>`
    }).join('')}</div>
    <div role="status" class="smith-note ${notice?'forged':''}">${notice||'공격력은 일반 적을 상대로 한 첫 타 기준입니다.'}</div>`
}
