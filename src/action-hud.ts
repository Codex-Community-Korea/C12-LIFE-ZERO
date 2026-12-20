import { guide } from './journey.ts'
import { type ActionRun, foeName } from './action.ts'
import { appearance, appearanceNames } from './dna-appearance.ts'
import { companionInstinct } from './companion.ts'
import { stages, stage, type World } from './engine.ts'
import { bossStory, chapterStory } from './expedition-story.ts'
import { escapeText } from './view.ts'
import { ceiling, floor, span } from './expeditions.ts'

const roleSkills = {
  warrior:['섬광 돌진','반격 자세','생명의 공명'],
  farmer:['별씨 사격','식량 치유','생명의 공명'],
  miner:['결정 파쇄','암석 방벽','생명의 공명'],
}
export function actionHeadline(w:World,run:ActionRun){
  const story=run.lastBattle?bossStory:chapterStory[w.day-1]
  const speaker=story.speaker==='creator'?'창조주':escapeText((story.speaker==='first'?w.beings[0]:run.active.being).name)
  return `<aside class="action-chapter" role="status"><small>${run.lastBattle?'결전':w.day+'일차'}</small><h2>${story.title}</h2><p>${story.line} <small>― ${speaker}</small></p></aside>`
}

export function actionHud(run:ActionRun, introductory:boolean){
  if(run.world.adventure)return `<div class="action-layout">
    <div class="action-location"><span>DAY 0${run.lastBattle?7:run.world.day}　·　LIFE CORE ${run.world.core}%</span><h2>${run.chapter.name}</h2></div>
    <div id="action-live">${actionLive(run)}</div>
    ${!run.lastBattle&&run.world.day!==5?`<div class="action-keys"><kbd>F</kbd>조사　<kbd>Tab</kbd>DNA　<kbd>M</kbd>지도　<kbd>I</kbd>소지품</div>`:''}
    </div>`
  return `<div class="action-layout">
    <div class="action-location"><span>${run.lastBattle?'결전':run.world.day+'일차 / 6'}</span><h2>${run.chapter.name}</h2></div>
    <div id="action-live">${actionLive(run)}</div>
    ${introductory?actionHeadline(run.world,run):''}
    <div class="action-keys"><kbd>WASD</kbd> 이동 <kbd>J</kbd> 공격 <kbd>K</kbd> DNA 기술 <kbd>L</kbd> 패리·방어 <kbd>Space</kbd> 회피 <kbd>E</kbd> 상호작용 <kbd>Tab</kbd> DNA</div>
  </div>`
}
export function actionLive(run:ActionRun){
  const {adventure,wasd,day}=run.world
  const active=run.active
  const partner=run.selected
  const guard=adventure&&!wasd?'D':'L'
  const fighting=run.lastBattle||day===5
  const boss=run.boss
  const percent=(n:number,max:number)=>Math.max(0,Math.min(100,Math.floor(100*n/max)))
  const actionLabel=run.interactable
  const sold=run.soldActor
  const look=appearance((partner??active).being.dna)
  const traitLabel={loyal:'결속의 맥박',fierce:'맹렬한 폭발',protective:'수호의 맹세'}[(partner??active).being.dna.genes.trait]
  const allyCards=run.roster.map(b=>{
    const chosen=b===partner
    const hint=companionInstinct(b.being,active.being).explanation
    return `<button type="button" data-act="switch:${b.slot}" data-x="${Math.round(b.x)}" data-y="${Math.round(b.y)}" class="actor-card ${chosen?'selected':''}" data-sold="${b.being.sold}" style="--actor:${appearance(b.being.dna).auraColor}" aria-pressed="${chosen}" title="${hint}">
      <kbd>${b.slot+1}</kbd><strong>${escapeText(b.being.name)}</strong><small>${b.behavior} · ${stages[stage(b.being)]}</small></button>`
  }).join('')
  const skills=(adventure?['q','dna','e','r'] as const:['dna','q','e','r'] as const).map((key,i)=>{
    const remaining=Math.max(0,active.skills[key])
    const label=adventure?{q:'빛살 돌진',dna:partner?{loyal:'결속 치유',protective:'수호 맹세',fierce:'불꽃 폭발'}[partner.being.dna.genes.trait]:'고독의 파동',e:'반격 자세',r:run.world.awakened?'별의 각성':'생명 공명'}[key]:key==='dna'?traitLabel:roleSkills[active.being.job][i-1]
    const input=adventure?(key==='dna'?(wasd?'K':'W'):key.toUpperCase()):key==='dna'?'K':key==='e'?'H':key.toUpperCase()
    const detail=key==='r'&&run.charge<100?run.charge+'%':remaining>.05?remaining.toFixed(1)+'초':'준비'
    return `<div data-key="${input}" class="skill ${detail==='준비'?'ready':''}"><kbd>${input}</kbd><span>${label}</span><small>${detail}</small></div>`
  }).join('')
  const status=!run.objectiveOpen?`수호령 ${run.enemiesLeft} · ${run.room.task}`:
    run.nodes.size<run.room.nodes.length?`봉인석 ${run.nodes.size} / ${run.room.nodes.length} · 가까이에서 E로 밝히세요.`:'동쪽 길을 따라 다음 구역으로 이동하세요.'
  const announcement=!adventure&&run.lastBattle&&run.clock<7&&run.messageTime<=0&&run.world.encounter
  const result=run.world.encounter
  const label=result?{return:'귀환',hesitate:'망설임',revenge:'복수'}[result.kind]:''
  const mark=(point:{x:number,y:number},kind:string,label:string,id='',meta='')=>
    `<i class="map-${kind}" style="left:${((point.x-run.roomIndex*span)/span)*94+3}%;top:${(point.y-ceiling)/(floor-ceiling)*86+7}%"
       data-x="${Math.round(point.x)}" data-y="${Math.round(point.y)}" data-id="${id}" title="${escapeText(label)}" ${meta}></i>`
  const minimap=`<div class="action-map" aria-label="현재 구역 지도">${mark(active,'player','조작 중 동료')}
    ${run.enemies.filter(e=>e.hp>0).map(e=>mark(e,'foe',foeName(e.type),String(e.id),`data-tell="${e.tell?.time.toFixed(3)??''}"`)).join('')}
    ${run.soldActors.map(sold=>mark(sold,'sold',sold.being.name,String(sold.slot),`data-state="${sold.state}" data-tell-time="${sold.tell?.time.toFixed(3)??''}"
        data-tell-kind="${escapeText(sold.tell?.name??'')}"`)).join('')}
    ${run.markerPositions.map((p,i)=>run.nodes.has(i)?'':mark(p,'node','봉인석')).join('')}</div>`
  return `<div class="action-state" data-room="${run.roomIndex}" data-clock="${run.clock.toFixed(2)}" data-x="${Math.round(active.x)}" data-y="${Math.round(active.y)}" data-guard="${active.guarding}" data-dash="${active.dash>0}" data-active="${partner?.slot??-1}" data-creator="${adventure?run.world.creator:''}" data-parry="${run.parries}" data-parries="${run.parries}"
    data-combo="${active.comboTime>0?(active.combo||3):0}" data-dna="${Math.max(0,active.skills.dna).toFixed(2)}">
    ${minimap}<div class="action-objective">${run.confronting?`<strong>사슬에 매인 이름　${run.soldActors.filter(s=>s.resolved).length} / ${run.soldActors.length}</strong><small>공격 직후 사슬을 치거나 ${guard} 패리 후 가까이서 F로 이름을 부르세요.</small>`:boss?`<div class="action-boss" data-phase="${run.bossPhase}" data-exposed="${Math.max(0,boss.exposed).toFixed(3)}">
      <strong>${run.bossTitle}<small class="boss-english">${run.bossName}</small></strong><span>${run.bossPhase}형태 · ${boss.hp} / ${boss.max}</span>
      <i><b style="width:${percent(boss.hp,boss.max)}%"></b></i>
      ${run.bossPhase>1?`<div class="boss-cracks" aria-label="갑주 균열 ${run.cracks} / 2"><b class="${run.cracks?'filled':''}"></b><b class="${boss.exposed>0?'filled':''}"></b></div>`:''}
      ${boss.tell?`<small class="action-tell ${boss.tell.parryable===false?'evade':''}" data-until="${boss.tell.time.toFixed(3)}" data-shape="${boss.tell.shape}"
        data-x="${boss.tell.x}" data-y="${boss.tell.y}" data-angle="${boss.tell.angle}" data-range="${boss.tell.range}"
        data-inner="${boss.tell.inner??0}" data-blockable="${boss.tell.parryable!==false}">
        ${boss.tell.name} · ${boss.tell.parryable===false?'Space 회피':guard+' 패리'}</small>`:
        `<small>${boss.exposed>0?(adventure?'갑주 개방 · 좌클릭 또는 Q로 반격하세요':'갑주 개방 · J / K로 반격하세요'):(adventure?(run.bossPhase>1?'두 번 연속 ':'')+guard+' 패리 또는 근접 회피 · 붉은 공격은 Space':'갑주 보호 · 패리하거나 가까이에서 피하세요')}</small>`}</div>`:
      adventure?`<strong>${day===5&&run.objectiveOpen&&!run.nodes.size?'무너진 둥지에서 작은 울음이 들려옵니다':guide(run.world,run.nodes)??'밤을 준비하세요'}</strong>
      <small>${fighting?'좌클릭 연격 · '+guard+' 패리 · Space 회피':(wasd?'WASD 이동':'우클릭 이동 · 길게 눌러 따라가기')+'　·　가까이에서 F'}</small>`:
      `<strong>${run.roomIndex+1} / ${run.chapter.rooms.length} · ${run.room.name}</strong><small>${status}</small>`}</div>
    ${adventure?(run.confronting?`<div class="action-sold">${run.soldActors.map(a=>`<div data-state="${a.state}">${escapeText(a.being.name)} · ${a.label}　${a.chains}/${a.maxChains}</div>`).join('')}</div>`:''):sold?`<div class="action-sold" data-state="${sold.state}"><b>${escapeText(sold.being.name)}</b> · ${sold.label}
      <small>${appearanceNames.race[appearance(sold.being.dna).race]} · ${appearanceNames.element[appearance(sold.being.dna).element]}</small></div>`:''}
    ${announcement&&result?`<div class="action-announcement"><strong>${escapeText(run.world.beings[result.slot].name)} · ${label}</strong><span>${result.reason}</span></div>`:''}
    ${run.messageTime>0?`<div class="action-message">${escapeText(run.roomMessage)}</div>`:''}
    ${actionLabel?`<div class="action-interact">${actionLabel.kind==='locked'?'': adventure?'<kbd>F</kbd>':'<kbd>E</kbd>'}${escapeText(actionLabel.label)}</div>`:''}
    <div class="action-vitals"><div><strong>${adventure?'창조주'+(run.shield?' · 방벽':''):'생명의 고리'}</strong><span>${run.hp} / ${run.maxLife}</span></div><i><b style="width:${percent(run.hp,run.maxLife)}%"></b></i>
    <small class="poise-line"><span>자세 ${Math.round(active.poise)}</span><i><b style="width:${active.poise}%"></b></i>
      <span style="color:${look.auraColor}">${adventure?'에너지 '+run.charge+'%':appearanceNames.element[look.element]}</span></small>
    ${adventure?'':`<small>식량 ${run.world.food}　광석 ${run.world.ore}　금화 ${run.world.gold}${run.shield?'　·　생명의 방벽':''}</small>`}</div>
    <div class="action-party">${allyCards}</div><div class="action-skills">${adventure&&!fighting?'':skills}</div>
    ${run.finished&&run.hp===0&&!run.lastBattle?`<section class="action-fallen"><h2>탐험의 불빛이 꺼졌다</h2><p>이 구역에 들어왔을 때의 생명과 식량으로 다시 도전합니다.</p><button data-act="room-retry" class="outline" type="button">다시 도전　${adventure?'F':'E'}</button></section>`:''}
  </div>`
}
