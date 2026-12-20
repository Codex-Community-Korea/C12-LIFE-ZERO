import { type ActionRun, foeName } from './action.ts'
import { companionInstinct } from './companion.ts'
import { affinities, stages, stage, type World } from './engine.ts'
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
  return `<div class="action-layout">
    <div class="action-location"><span>${run.lastBattle?'결전':run.world.day+'일차 / 6'}</span><h2>${run.chapter.name}</h2></div>
    <div id="action-live">${actionLive(run)}</div>
    ${introductory?actionHeadline(run.world,run):''}
    <div class="action-keys"><kbd>WASD</kbd> 이동 <kbd>좌클릭</kbd> 공격 <kbd>우클릭</kbd> 방어 <kbd>Space</kbd> 회피 <kbd>Tab</kbd> DNA <kbd>Esc</kbd> 일시정지</div>
  </div>`
}
export function actionLive(run:ActionRun){
  const active=run.active
  const boss=run.boss
  const percent=(n:number,max:number)=>Math.max(0,Math.min(100,Math.floor(100*n/max)))
  const actionLabel=run.interactable
  const allyCards=run.roster.map(b=>{
    const chosen=b===active
    const hint=companionInstinct(b.being,active.being).explanation
    return `<button type="button" data-act="switch:${b.slot}" class="actor-card ${chosen?'selected':''}" style="--actor:${affinities[b.being.dna.affinity].color}" aria-pressed="${chosen}" title="${hint}">
      <kbd>${b.slot+1}</kbd><strong>${escapeText(b.being.name)}</strong><small>${b.behavior} · ${stages[stage(b.being)]}</small></button>`
  }).join('')
  const skills=['q','e','r'].map((key,i)=>{
    const remaining=Math.max(0,active.skills[key as 'q'|'e'|'r'])
    const detail=key==='r'&&run.charge<100?run.charge+'%':remaining>.05?remaining.toFixed(1)+'초':'준비'
    return `<div class="skill ${detail==='준비'?'ready':''}"><kbd>${key.toUpperCase()}</kbd><span>${roleSkills[active.being.job][i]}</span><small>${detail}</small></div>`
  }).join('')
  const status=!run.objectiveOpen?`수호령 ${run.enemiesLeft} · ${run.room.task}`:
    run.nodes.size<run.room.nodes.length?`봉인석 ${run.nodes.size} / ${run.room.nodes.length} · 가까이에서 F로 밝히세요.`:'동쪽 길을 따라 다음 구역으로 이동하세요.'
  const announcement=run.lastBattle&&run.clock<7&&run.messageTime<=0&&run.world.encounter
  const result=run.world.encounter
  const label=result?{return:'귀환',hesitate:'망설임',revenge:'복수'}[result.kind]:''
  const mark=(point:{x:number,y:number},kind:string,label:string,id='')=>
    `<i class="map-${kind}" style="left:${((point.x-run.roomIndex*span)/span)*94+3}%;top:${(point.y-ceiling)/(floor-ceiling)*86+7}%"
       data-x="${Math.round(point.x)}" data-y="${Math.round(point.y)}" data-id="${id}" title="${label}"></i>`
  const minimap=`<div class="action-map" aria-label="현재 구역 지도">${mark(active,'player','조작 중 동료')}
    ${run.enemies.filter(e=>e.hp>0).map(e=>mark(e,'foe',foeName(e.type),String(e.id))).join('')}
    ${run.markerPositions.map((p,i)=>run.nodes.has(i)?'':mark(p,'node','봉인석')).join('')}</div>`
  return `<div class="action-state" data-room="${run.roomIndex}" data-x="${Math.round(active.x)}" data-y="${Math.round(active.y)}" data-guard="${active.guarding}" data-dash="${active.dash>0}" data-active="${active.slot}">
    ${minimap}<div class="action-objective">${boss?`<div class="action-boss"><strong>${foeName(boss.type)}</strong><span>${run.bossPhase}형태 · ${boss.hp} / ${boss.max}</span>
      <i><b style="width:${percent(boss.hp,boss.max)}%"></b></i><small>${boss.tell?.name??(boss.exposed>0?'균열 노출 · 지금 공격하세요':'갑주 보호 · 공격 후 균열이 열립니다')}</small></div>`:
      `<strong>${run.roomIndex+1} / ${run.chapter.rooms.length} · ${run.room.name}</strong><small>${status}</small>`}</div>
    ${announcement&&result?`<div class="action-announcement"><strong>${escapeText(run.world.beings[result.slot].name)} · ${label}</strong><span>${result.reason}${result.damage?' 선제 피해 '+result.damage:''}</span></div>`:''}
    ${run.messageTime>0?`<div class="action-message">${run.roomMessage}</div>`:''}
    ${actionLabel?`<div class="action-interact">${actionLabel.kind==='locked'?'': '<kbd>F</kbd>'}${actionLabel.label}</div>`:''}
    <div class="action-vitals"><div><strong>생명의 고리</strong><span>${run.hp} / ${run.maxLife}</span></div><i><b style="width:${percent(run.hp,run.maxLife)}%"></b></i>
    <small>식량 ${run.world.food}　광석 ${run.world.ore}　금화 ${run.world.gold}${run.shield?'　·　생명의 방벽':''}</small></div>
    <div class="action-party">${allyCards}</div><div class="action-skills">${skills}</div>
    ${run.finished&&run.hp===0&&!run.lastBattle?`<section class="action-fallen"><h2>탐험의 불빛이 꺼졌다</h2><p>이 구역에 들어왔을 때의 생명과 식량으로 다시 도전합니다.</p><button data-act="room-retry" class="outline" type="button">다시 도전　F</button></section>`:''}
  </div>`
}
