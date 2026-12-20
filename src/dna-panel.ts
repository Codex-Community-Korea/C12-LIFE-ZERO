import { auraHue, bond, inspect, personalities, stage, stages, traits, type Being, type World } from './engine.ts'
import { appearance, appearanceNames as names } from './dna-appearance.ts'
import { companionInstinct } from './companion.ts'
import { creatorBeing } from './combat-values.ts'
import { role } from './story.ts'
import { icon } from './icons.ts'
import { escapeText as esc } from './view.ts'

const speciesGifts={
  fox:'남보다 멀리 있는 흔적을 찾아요.',
  stag:'신뢰가 50 이상이면 곁에서 엄호해요.',
  spirit:'신뢰 60과 유대 30부터 치유를 도와요.',
  dragon:'공격은 느려도 한 방이 강해요.',
  manta:'빠르게 따라와 멀리서 공격해요.',
  celestial:'천천히 조준해 먼 적까지 맞혀요.',
}

function ability(w:World, b:Being) {
  const trait=b.dna.genes.trait
  const {element}=appearance(b.dna)
  // Show a single total where an elemental effect stacks with the skill.
  const healing=(trait==='loyal'?8+Math.floor(bond(b)/19):0)+(element==='tide'?4:element==='bloom'?6:0)
  const poise=(trait==='protective'?28:0)+(element==='stone'?18:0)
  const [title,effect]={
    fierce:['불꽃 폭발',element==='ember'?'불 속성 강타로 앞쪽 적에게 표식을 남겨요.':'앞쪽의 적을 강하게 때리고 표식을 남겨요.'],
    protective:['수호 맹세','잠시 무적이 되고 다음 기본 공격을 강화해요.'],
    loyal:['결속 치유','체력을 회복하고 앞쪽 적에게 표식을 남겨요.'],
  }[trait]
  const bonus=[healing&&`체력 +${healing}`,poise&&`자세 +${poise}`,element==='astral'&&'궁극기 충전 +13%',
    element==='gale'&&'사거리 +29'].filter(Boolean)
  const symbol=trait==='loyal'?'heal':trait==='fierce'?'warrior':'defend'
  return `<div class="dna-skill">
    <strong>${icon(symbol)} ${title}${b.sold?'':`<kbd>${w.wasd?'K':'W'}</kbd><small>${bonus.join(' · ')}</small>`}</strong>
    <p>${b.sold?'상인에게 보낸 뒤에는 함께 기술을 쓸 수 없어요.':effect}</p>
  </div>`
}

function gauge(label:string,value:number){
  return `<div class="gene-gauge"><span>${label}</span><b>${value}<small> / 100</small></b>
    <meter aria-label="${label}" min="0" max="100" value="${value}">${value}</meter></div>`
}

function history(w:World,b:Being){
  if(!b.memories.length)return '<p>아직 함께 보낸 기억이 없어요.</p>'
  return [...b.memories].reverse().map(m=>{
    const other=m.companion===undefined?'':w.beings[m.companion]?.name
    const line=m.event==='talk'?m.line??'모닥불 곁에서 대화':
      m.event==='work'?(other?'함께 활동 · '+other:'혼자 활동'):
      m.event==='rest'?'별빛 아래서 휴식':m.event==='sold'?'상인에게 넘겨짐':'동료와 이별 · '+other
    return `<div><small>${m.day}일차</small><span>${esc(line)}</span></div>`
  }).join('')
}

function details(w:World,b:Being){
  const d=b.dna, g=d.genes, look=appearance(d)
  const mind=inspect(b), ai=companionInstinct(b,creatorBeing(w))
  const links=w.beings.flatMap((other,i)=>other===b?[]:[`${esc(other.name)} ${bond(b,i)}`])
  const effect=b.sold?'함께한 기억과 신뢰가 결전에서 이름을 부를 때 힘이 됩니다.':
    ai.attuned?'보스에게 유대 표식을 남겨 반격을 돕습니다.':
    ai.grief?'아직 유대 표식을 쓸 수 없습니다.':
    '신뢰 65와 유대 30부터 유대 표식을 남깁니다.'
  return `<div class="dna-record">
    <div class="gene-id"><strong>타고난 DNA</strong><code>${g.id}</code></div>
    <dl>
      <dt>기본값</dt><dd>공격력 ${d.attack}　방어력 ${d.defense}　체력 ${d.life}</dd>
      <dt>기질</dt><dd>${mind.trait} · ${role[g.talent].name} 적성${g.gift?' · 천부적 재능':''}</dd>
      <dt>성장</dt><dd>${traits[d.trait]} · 활동당 경험치 ${g.growth} · 누적 ${g.growth*b.xp}</dd>
      <dt>외형</dt><dd>${names.silhouette[look.silhouette]} · ${names.aura[look.aura]} 오라
        ${[['주색',look.hair],['눈',look.eyes],['피부',look.skin],['장식',look.outfitColor]].map(([key,c])=>
          `<i title="${key} ${c}" style="background:${c}"></i>`).join('')}
      </dd>
    </dl>
    <div class="gene-ai">${!b.sold?ai.explanation+' ':''}${effect}</div>
    <div class="gene-links">유대　${links.join('　·　')}</div>
    <div class="gene-history" tabindex="0" aria-label="기억 기록"><h3>기억 ${b.memories.length}${b.memories.length>3?'<small>스크롤로 더 보기 ↓</small>':''}</h3>${history(w,b)}</div>
  </div>`
}

export function dnaSummary(w:World,slot:number){
  const b=w.beings[slot], d=b.dna, look=appearance(d), mind=inspect(b), level=stage(b)
  return `<div class="dna-sheet dna-life" style="--gene-hue:${auraHue(d)}">
    <div class="dna-tabs" aria-label="동료 선택">${w.beings.map((other,i)=>
      `<button type="button" data-act="gene:${i}" aria-pressed="${slot===i}" class="${slot===i?'chosen':''}">
        <kbd>${i+1}</kbd>${esc(other.name)}${other.sold?'<small>이별</small>':''}</button>`).join('')}
    </div>
    <div class="dna-grid">
      <div class="dna-figure">
        <canvas class="helix" width="520" height="580" data-hue="${auraHue(d)}" data-bond="${mind.bond}" aria-hidden="true"></canvas>
        <canvas class="gene-portrait" width="400" height="384" aria-hidden="true"></canvas>
        <div class="gene-stage" aria-label="현재 성장 단계 ${stages[level]}">${stages.map((title,i)=>
          `<span class="${i<=level?'lit':''}"${i===level?' aria-current="step"':''}>${title}</span>`).join('')}</div>
      </div>
      <div class="dna-profile">
        <div class="gene-look" data-species="${look.species}" data-race="${look.race}" data-element="${look.element}" style="--lineage:${look.auraColor}">
          ${names.species[look.species]} · ${names.element[look.element]} 속성 · ${role[b.job].name}
        </div>
        <h2 id="dna-title">${esc(b.name)}</h2>
        <div class="dna-simple">
          <div class="dna-temper"><span>성격　<b>${personalities[d.personality]} 편</b></span><span>감정　<b>${mind.mood}</b></span></div>
          <div class="dna-gift">종족 특성　<b>${speciesGifts[look.species]}</b></div>
          ${ability(w,b)}
          <div class="gene-gauges">${gauge('신뢰',mind.trust)}${gauge('유대',mind.bond)}</div>
        </div>
        <details>
          <summary data-dna-detail><kbd>V</kbd><span>DNA와 기억 살펴보기</span><span>기본 정보로 돌아가기</span>${icon('arrow')}</summary>
          ${details(w,b)}
        </details>
      </div>
    </div>
  </div>`
}
