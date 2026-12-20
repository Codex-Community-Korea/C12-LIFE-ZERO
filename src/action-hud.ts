import { resonance } from './resonance.ts'
import type { Lesson } from './tutorial.ts'
import { guide, canCamp } from './journey.ts'
import { type ActionRun, foeName } from './action.ts'
import { appearance, appearanceNames } from './dna-appearance.ts'
import { companionInstinct } from './companion.ts'
import { stages, stage, type World } from './engine.ts'
import { bossStory, chapterStory } from './expedition-story.ts'
import { escapeText } from './view.ts'
import { ceiling, floor, span } from './expeditions.ts'

const sigils={
  q:'M4 18 15 7 12 4 26 3 23 17 20 13 9 24 M3 26 14 15',
  dna:'M7 3C7 14 23 16 23 27M23 3C23 14 7 16 7 27M8 6H22M10 10H20M10 20H20M8 24H22',
  attack:'M6 24 11 19M5 15 15 25M10 18 22 4 27 3 26 8 12 20Z',
}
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

export function actionHud(run:ActionRun, introductory:boolean,lesson?:Lesson){
  if(run.world.adventure)return `<div class="action-layout">
    <div class="action-location"><span>DAY 0${run.lastBattle?7:run.world.day}　·　LIFE CORE ${run.world.core}%</span><h2>${lesson?'전투 연습':run.chapter.name}</h2>
    ${run.world.day===1&&!run.world.visiting&&!run.nodes.size?`<button class="practice" data-act="${lesson?'lesson-end':'tutorial'}"><kbd>H</kbd> ${lesson?'연습 종료':'전투 연습 · 선택'}</button>`:''}</div>
    ${!lesson&&!run.lastBattle&&!run.world.visiting&&run.world.day!==2?'<button type="button" data-act="story" class="story-return">이야기 계속하기　›</button>':''}
    <div id="action-live">${actionLive(run,lesson)}</div>
    ${!lesson&&!run.lastBattle&&(run.region!==5&&(!run.world.story||run.region!==2)||run.world.visiting)?`<div class="action-keys"><kbd>Tab</kbd>동료　<kbd>M</kbd>지도　<kbd>I</kbd>소지품</div>`:''}
    </div>`
  return `<div class="action-layout">
    <div class="action-location"><span>${run.lastBattle?'결전':run.world.day+'일차 / 6'}</span><h2>${run.chapter.name}</h2></div>
    <div id="action-live">${actionLive(run)}</div>
    ${introductory?actionHeadline(run.world,run):''}
    <div class="action-keys"><kbd>WASD</kbd> 이동 <kbd>J</kbd> 공격 <kbd>K</kbd> DNA 기술 <kbd>L</kbd> 패리·방어 <kbd>Space</kbd> 회피 <kbd>E</kbd> 상호작용 <kbd>Tab</kbd> DNA</div>
  </div>`
}
// In-world title cards follow simulation time, including pause and reload.
function judgment(run:ActionRun){
  const {world:w,bossPhase:phase,reveal}=run
  const victory=run.finished&&w.phase==='choice'
  if(!w.adventure||!run.lastBattle||run.confronting||(!victory&&!reveal))return ''
  const cost=run.drain?'코어 '+(w.core+run.drain)+'% → '+w.core+'%':w.core?'LIFE CORE '+w.core+'%':'고갈된 코어'
  const line=phase===1?(w.merchantSeal?'그 인장을 알아본 건 너뿐이었지.':w.sold.length?'사슬을 끊어도 계약은 남는다.':'하나도 팔지 않았다니. 그럼 네 목숨은?'):
    !run.drain?'별이 비었다면 내 심장을 쓰겠다.':phase===2?'이 별의 숨을 거두마.':'다시, 내가 창조주다.'
  const farewell=w.sold.length===3?'세 이름을 불렀다. 이제 사슬 소리가 들리지 않았다.':
    w.sold.length?'돌아오지 않은 이름까지, 하나씩 불렀다.':'세 개의 작은 숨이 내 숨을 따라왔다.'
  const color=victory?'#ffecb4':['#ffd697','#91ffed','#ffa8ad'][phase-1]
  return `<div class="judgment-beat" data-beat="${victory?'victory':phase}" style="--tone:${color};opacity:${victory?1:Math.min(1,reveal*4)}">
    <div><small>${victory?'VII　·　심판의 끝':run.bossName}</small>
    <strong>${victory?'마지막 심장박동':run.bossTitle}</strong>
    <em>${victory?'':cost}</em></div>
    <p>${victory?farewell:'“'+line+'”'}</p></div>`
}

export function actionLive(run:ActionRun,lesson?:Lesson){
  const tip=lesson?.hint
  const {adventure,wasd,day}=run.world
  const active=run.active
  const partner=run.selected
  const guard=adventure&&!wasd?'D':'L'
  const training=run.world.story&&day===2&&!run.world.visiting&&!run.lastBattle
  const fighting=training||!!lesson||run.lastBattle||day===5&&!run.world.visiting
  const boss=run.boss
  const percent=(n:number,max:number)=>Math.max(0,Math.min(100,Math.floor(100*n/max)))
  const actionLabel=!training&&!lesson&&run.interactable
  const sold=run.soldActor
  const pending=run.confronting&&run.soldActors.find(a=>a.tell)
  const look=appearance((partner??active).being.dna)
  const traitLabel={loyal:'결속의 맥박',fierce:'맹렬한 폭발',protective:'수호의 맹세'}[(partner??active).being.dna.genes.trait]
  const allyCards=run.roster.map(b=>{
    const chosen=b===partner
    const hint=companionInstinct(b.being,active.being).explanation
    return `<button type="button" data-act="switch:${b.slot}" data-x="${Math.round(b.x)}" data-y="${Math.round(b.y)}" class="actor-card ${chosen?'selected':''}" data-sold="${b.being.sold}" style="--actor:${appearance(b.being.dna).auraColor}" aria-pressed="${chosen}" title="${hint}">
      <kbd>${b.slot+1}</kbd><strong>${escapeText(b.being.name)}</strong><small>${b.behavior} · ${stages[stage(b.being)]}</small></button>`
  }).join('')
  const skills=adventure?([
    {key:wasd?'J':'Q',icon:'attack',name:'기본 연격',time:active.cooldown,total:.35,color:'#8df5eb'},
    {key:wasd?'Q':'W',icon:'q',name:'빛살 돌진',time:active.skills.q,total:3,color:'#adc8ff'},
    {key:wasd?'K':'E',icon:'dna',name:partner?resonance(partner.being).label:'고독의 파동',time:active.skills.dna,total:5,color:look.auraColor},
  ] as const).map(({key,icon,name,time,total,color})=>{
    const left=Math.max(0,time)
    const detail=left>0?(Math.ceil(left*10)/10).toFixed(1)+'초':'준비'
    const charged=run.charge>=100&&icon!=='attack'
    return `<div style="--ready:${Math.max(0,100-left*100/total)}%;--hue:${color}" data-key="${key}" data-cooldown="${left.toFixed(3)}" class="skill ${left?'':'ready'}${charged?' resonant':''}">
      <svg viewBox="0 0 30 30" aria-hidden="true"><path d="${sigils[icon]}"/></svg>
      <kbd>${key}</kbd><span>${name}</span><small>${detail}</small></div>`
  }).join(''):(['dna','q','e','r'] as const).map((key,i)=>{
    const remaining=Math.max(0,active.skills[key])
    const label=key==='dna'?traitLabel:roleSkills[active.being.job][i-1]
    const input=key==='dna'?'K':key==='e'?'H':key.toUpperCase()
    const detail=key==='r'&&run.charge<100?run.charge+'%':remaining>.05?remaining.toFixed(1)+'초':'준비'
    const length={q:4.2,dna:partner?.being.dna.genes.trait==='fierce'?5.5:7.4,e:8,r:10}[key]
    const percentReady=Math.min(key==='r'?run.charge:100,Math.max(0,100-remaining*100/length))
    return `<div style="--ready:${percentReady}%;--hue:${key==='dna'?look.auraColor:key==='r'?'#ffe296':key==='e'?'#8df5eb':'#adc8ff'}" data-key="${input}" class="skill ${detail==='준비'?'ready':''}"><kbd>${input}</kbd><span>${label}</span><small>${detail}</small></div>`
  }).join('')
  const status=!run.objectiveOpen?`수호령 ${run.enemiesLeft} · ${run.room.task}`:
    run.nodes.size<run.room.nodes.length?`봉인석 ${run.nodes.size} / ${run.room.nodes.length} · 가까이에서 E로 밝히세요.`:'동쪽 길을 따라 다음 구역으로 이동하세요.'
  const announcement=!adventure&&run.lastBattle&&run.clock<7&&run.messageTime<=0&&run.world.encounter
  const result=run.world.encounter
  const label=result?{return:'귀환',hesitate:'망설임',revenge:'복수'}[result.kind]:''
  const mark=(point:{x:number,y:number},kind:string,label:string,id='',meta='')=>
    `<i class="map-${kind}" style="left:${((point.x-run.roomIndex*span)/span)*94+3}%;top:${(point.y-ceiling)/(floor-ceiling)*86+7}%"
       data-x="${Math.round(point.x)}" data-y="${Math.round(point.y)}" data-id="${id}" title="${escapeText(label)}" ${meta}></i>`
  const seal=run.seal
  const site=run.optionalSite
  const hazard=run.hazard
  const near=site?.available&&Math.hypot(active.x-(seal??site).x,active.y-(seal??site).y)<164
  const minimap=`<div class="action-map" aria-label="현재 구역 지도">${mark(active,'player',adventure?'창조주':'조작 중 동료')}${seal?mark(seal,'echo','두 번째 별'):near?mark(site,'echo',site.label):''}
    ${run.enemies.filter(e=>e.hp>0).map(e=>mark(e,'foe',foeName(e.type),String(e.id),`data-tell="${e.tell?.time.toFixed(3)??''}"`)).join('')}
    ${run.soldActors.map(sold=>mark(sold,'sold',sold.being.name,String(sold.slot),`data-state="${sold.state}" data-tell-time="${sold.tell?.time.toFixed(3)??''}"
        data-tell-kind="${escapeText(sold.tell?.name??'')}"`)).join('')}
    ${run.markerPositions.map((p,i)=>run.nodes.has(i)?'':mark(p,'node','봉인석')).join('')}</div>`
  return `<div class="action-state" data-region="${run.region}" data-room="${run.roomIndex}" data-clock="${run.clock.toFixed(2)}" data-x="${Math.round(active.x)}" data-y="${Math.round(active.y)}" data-guard="${active.guarding}" data-dash="${active.dash>0}" data-active="${partner?.slot??-1}" data-creator="${adventure?run.world.creator:''}" data-parry="${run.parries}" data-parries="${run.parries}"
    data-combo="${active.comboTime>0?(active.combo||3):0}" data-dna="${Math.max(0,active.skills.dna).toFixed(2)}">
    ${judgment(run)}${minimap}<div class="action-objective">${tip?`<strong>${tip[0]===6?"✓":tip[0]+" / 5"}　${tip[1]}</strong><small>${tip[2]}</small>`:run.confronting?`<strong>사슬에 매인 이름　${run.soldActors.filter(s=>s.resolved).length} / ${run.soldActors.length}</strong><small>${pending?escapeText(pending.being.name)+'　·　'+escapeText(pending.tell!.name)+'　·　'+guard+' 패리':'공격 직후 사슬을 치거나 '+guard+' 패리 후 가까이서 F로 이름을 부르세요.'}</small>`:boss?`<div class="action-boss" data-phase="${run.bossPhase}" data-hp="${boss.hp}" data-open="${boss.exposed>0}" data-exposed="${Math.max(0,boss.exposed).toFixed(3)}">
      <strong>${run.bossTitle}<small class="boss-english">${run.bossName}</small></strong><span>${run.bossPhase}형태 · ${boss.hp} / ${boss.max}</span>
      <i><b style="width:${percent(boss.hp,boss.max)}%"></b></i>
      ${run.bossPhase>1?`<div class="boss-cracks" aria-label="갑주 균열 ${run.cracks} / 2"><b class="${run.cracks?'filled':''}"></b><b class="${boss.exposed>0?'filled':''}"></b></div>`:''}
      ${boss.tell?`<small class="action-tell ${boss.tell.parryable===false?'evade':''}" data-until="${boss.tell.time.toFixed(3)}" data-shape="${boss.tell.shape}"
        data-x="${boss.tell.x}" data-y="${boss.tell.y}" data-angle="${boss.tell.angle}" data-range="${boss.tell.range}"
        data-inner="${boss.tell.inner??0}" data-blockable="${boss.tell.parryable!==false}">
        ${boss.tell.name} · ${boss.tell.parryable===false?(boss.tell.shape==='ring'?'중앙 안전 · Space 회피':'Space 회피'):guard+' 패리'}</small>`:
        `<small>${boss.exposed>0?(adventure?'갑주 개방 '+boss.exposed.toFixed(1)+'초　·　'+(boss.marked>0?'표식 +4　·　':'')+(active.skills.q<=0?(wasd?'Q':'W')+' 돌진':active.skills.dna<=0?(wasd?'K':'E')+' 공명':'자동 반격'):'갑주 개방 · J / K로 반격하세요'):(adventure?(run.needsOpening?'갑주를 열어 마무리 · ':'')+(run.bossPhase>1?'두 번 연속 ':'')+guard+' 패리 · 붉은 공격은 Space':'갑주 보호 · 패리하거나 가까이에서 피하세요')}</small>`}</div>`:
      training?`<strong>숲의 그림자　${2-run.enemiesLeft} / 2　·　${run.lockedTarget?'자동 연격 중':active.comboTime>0?'근접 자동 연격':'바닥 클릭 이동 · 적 클릭 자동 공격'}</strong>
      <small>${wasd?'J 기본 공격　 Q 돌진　 K 동료 기술':'Q 수동 공격　 W 돌진　 E 동료 기술'}</small>`:
      adventure?`<strong>${seal?(seal.keeper?escapeText(seal.keeper.being.name)+(seal.scout?' · 지름길 발견':' · 첫 별을 지키는 중'):'분신이 첫 별을 지킵니다'):''}${seal?'':!run.world.visiting&&day===5&&run.objectiveOpen&&!run.nodes.size?'무너진 둥지에서 작은 울음이 들려옵니다':guide(run.world,run.nodes)??'밤을 준비하세요'}</strong>
      <small>${seal?'빛을 따라 두 번째 별에서 F　·　'+(wasd?'C':'A')+' 해제':near&&hazard?(hazard.warning?'곧 맥동합니다':'붉은 맥동')+' · '+guard+' 방어로 흡수 · F 조사':fighting?'적 클릭 추적 · '+guard+' 패리 · Space 회피':run.world.day===1&&!run.world.visiting&&!run.nodes.size?(wasd?'WASD 이동':'바닥 클릭 이동 · 적 클릭 자동 공격')+'　·　F 조사':!actionLabel&&!canCamp(run.world,run.nodes)?'가까이에서 F로 조사하세요':''}</small>`:
      `<strong>${run.roomIndex+1} / ${run.chapter.rooms.length} · ${run.room.name}</strong><small>${status}</small>`}</div>
    ${adventure?(run.confronting?`<div class="action-sold">${run.soldActors.map(a=>`<div data-state="${a.state}">${escapeText(a.being.name)} · ${a.label}　${a.chains}/${a.maxChains}</div>`).join('')}</div>`:''):sold?`<div class="action-sold" data-state="${sold.state}"><b>${escapeText(sold.being.name)}</b> · ${sold.label}
      <small>${appearanceNames.race[appearance(sold.being.dna).race]} · ${appearanceNames.element[appearance(sold.being.dna).element]}</small></div>`:''}
    ${announcement&&result?`<div class="action-announcement"><strong>${escapeText(run.world.beings[result.slot].name)} · ${label}</strong><span>${result.reason}</span></div>`:''}
    ${!lesson&&run.messageTime>0?`<div class="action-message">${escapeText(run.roomMessage)}</div>`:''}
    ${adventure&&canCamp(run.world,run.nodes)&&!run.finished?'<button class="camp-now" data-act="camp"><kbd>T</kbd> 야영하기</button>':''}
    ${actionLabel?`<div class="action-interact" ${adventure?'role="button" data-act="interact"':''}>${actionLabel.kind==='locked'?'': adventure?'<kbd>F</kbd>':'<kbd>E</kbd>'}${escapeText(actionLabel.label)}</div>`:''}
    <div class="action-vitals"><div><strong>${adventure?'창조주'+(run.shield?' · 방벽':''):'생명의 고리'}</strong><span>${run.hp} / ${run.maxLife}</span></div><i><b style="width:${percent(run.hp,run.maxLife)}%"></b></i>
    <small class="poise-line"><span>자세 ${Math.round(active.poise)}</span><i><b style="width:${active.poise}%"></b></i>
      <span style="color:${look.auraColor}">${adventure?'공명 충전 '+run.charge+'%':appearanceNames.element[look.element]}</span></small>
    ${adventure?'':`<small>식량 ${run.world.food}　광석 ${run.world.ore}　금화 ${run.world.gold}${run.shield?'　·　생명의 방벽':''}</small>`}</div>
    <div class="action-party">${allyCards}</div><div class="action-skills">${adventure&&!fighting?'':skills}</div>
    ${run.finished&&run.hp===0&&!run.lastBattle?`<section class="action-fallen"><h2>탐험의 불빛이 꺼졌다</h2><p>이 구역에 들어왔을 때의 생명과 식량으로 다시 도전합니다.</p><button data-act="room-retry" class="outline" type="button">다시 도전　${adventure?'F':'E'}</button></section>`:''}
  </div>`
}
