import { dnaSummary } from './dna-panel.ts'
import { creatorStats, workshop } from './workshop.ts'
import { aftermath, night, starMap } from './journey-view.ts'
import { World, stages, stage, stats, affinities, personalities, traits, terms, jobs, activity, support, inspect, bond, auraHue, type Being, type Job } from './engine.ts'
import { epilogues, gifts, lines, memories, ordinal, quirks, role, whispers } from './story.ts'
import { emblem, icon } from './icons.ts'
import { arrivalStory } from './expedition-story.ts'
import { appearance, appearanceNames } from './dna-appearance.ts'
import { companionInstinct } from './companion.ts'

export type Overlay = 'chapter'|'help'|'forge'|'sale'|'memory'|'pause'|'map'|'settings'|'talk'|'listen'|'camp'|null
export interface ViewState {
  job:Job
  name:string
  active:number[]
  offer:number
  listener:number
  modal:Overlay
  sound:boolean
  action?:boolean
  training?:number[]
  energy?:number
  receipt?:string
}

export function escapeText(text:string){
  return text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
}
const button=(action:string,label:string,css='',disabled=false)=>`<button type="button" data-act="${action}" class="${css}" ${disabled?'disabled':''}>${label}</button>`
const primary=(action:string,label:string,disabled=false)=>button(action,`<span>${label}</span>`,'primary',disabled)
const round=(action:string,label:string,symbol:Parameters<typeof icon>[0])=>`<button type="button" data-act="${action}" aria-label="${label}" title="${label}" class="round">${icon(symbol)}</button>`
const nextDay=['하루','이틀','사흘','나흘','닷새','엿새']
function status(w:World){
  return `<div class="resources">
    <span>${icon('farmer')}식량 <b>${w.food}</b></span>
    <span>${icon('ore')}광석 <b>${w.ore}</b></span>
    <span>${icon('gold')}금화 <b>${w.gold}</b></span>
  </div>`
}
function power(w:World){
  const v=w.power
  return `<div class="power"><span>${icon('heart')}생명 <b>${v.life}</b></span><span>${icon('warrior')}공격 <b>${v.attack}</b></span><span>${icon('defend')}방어 <b>${v.defense}</b></span><span>${icon('heal')}회복 <b>${v.recovery}</b></span></div>`
}
function toolbar(w:World,ui:ViewState) {
  return `<div class="tools">
    ${w.phase!=='title'?round('help','게임 방법','book'):''}
    ${round('sound',ui.sound?'소리 끄기':'소리 켜기',ui.sound?'sound':'mute')}
    ${document.fullscreenEnabled?round('full',document.fullscreenElement?'전체 화면 종료':'전체 화면',document.fullscreenElement?'exit':'full'):''}
  </div>`
}
function title(ui:ViewState){
  return `<section class="title">
  ${emblem}
  <h1>라이프 제로</h1>
  <div class="subtitle"><i></i>최초의 생명<i></i></div>
  ${ui.action?`<div class="title-narration">${arrivalStory.line}</div>`:''}
  ${primary('start','세계 창조')}
  ${button('help',icon('book')+'게임 방법','quiet')}
  </section>`
}
function birth(w:World,ui:ViewState) {
  const i=w.beings.length
  const d=w.dna[i], a=affinities[d.affinity]
  return `<aside class="birth-left" style="--tint:${a.color}">
    <div class="kicker">${ordinal[i]} 생명 &nbsp; · &nbsp; ${i+1} / 3</div>
    <h2>${a.name}의 빛</h2>
    ${w.adventure?`<small class="birth-species">${appearanceNames.species[appearance(d).species]}　·　${appearanceNames.element[appearance(d).element]}</small>`:''}
    <div class="voice">“${whispers[i]}”</div>
    <div class="siblings">${w.beings.map(b=>`<span style="color:${affinities[b.dna.affinity].color}">${icon(b.job)}${escapeText(b.name)}</span>`).join('')}</div>
  </aside>
  <section class="panel birth">
    <h2>생명의 탄생</h2><p>${w.adventure?'동료 탄생　·　별의 코어 '+w.core+'% → '+(w.core-6)+'%':['텅 빈 별의 창조주여, 첫 빛에 이름과 소명을 주세요.','여섯째 밤, 이 별을 빼앗으러 지배자가 찾아옵니다.','세 빛의 힘을 모아 다가올 결전에 대비하세요.'][i]}</p>
    <label for="name">이름 <small>최대 8자</small></label>
    <input id="name" type="text" maxlength="8" autocomplete="off" spellcheck="false" placeholder="이름을 지어 주세요" value="${escapeText(ui.name)}">
    ${w.adventure?`<div class="traits">
      <div><span>성격</span><b>${personalities[d.personality]}</b>${quirks[d.personality]}</div>
      <div><span>특기</span><b>${{loyal:'결속 치유',fierce:'불꽃 폭발',protective:'수호 맹세'}[d.genes.trait]}</b>${{loyal:'공격하며 체력 회복',fierce:'강한 공격과 표식',protective:'잠시 무적 · 다음 공격 강화'}[d.genes.trait]}</div>
    </div>`:`<div class="traits">
      <div><span>성격</span><b>${personalities[d.personality]}</b>${quirks[d.personality]}</div>
      <div><span>성장</span><b>${traits[d.trait]}</b>단계마다 ${gifts[d.trait]}</div>
      <div><span>적성</span><b>${role[d.genes.talent].name}</b>직업과 일치하면 활동 보너스</div>
      <div><span>기본</span>생명 ${d.life}　공격 ${d.attack}　방어 ${d.defense}</div>
    </div>`}
    <label>직업 <small>${w.adventure?'추천 · '+role[d.genes.talent].name+' 선택 시 활동 보너스':'같은 직업도 선택 가능'}</small></label>
    <div class="jobs">${jobs.map(j=>button('job:'+j,`${icon(j)}<b>${role[j].name}</b><small>${w.adventure?{warrior:'공격력 성장',farmer:'식량 수확 · 치유',miner:'생명 에너지 채취 · 방어'}[j]:role[j].effect}</small>`,ui.job===j?'chosen':'')).join('')}</div>
    ${primary('birth',i===2?'세상으로 나아가기':'생명 불어넣기',!ui.name.trim())}
  </section>`
}
function growth(b:Being) {
  return `<div class="growth"><span>${stages[stage(b)]}</span><div>${[1,2,3].map(n=>`<i class="${n<=b.xp?'filled':''}"></i>`).join('')}</div>${stage(b)===3?'성년 달성':b.xp+' / 3'}</div>`
}
function card(b:Being,i:number,ui:ViewState){
  const selected=ui.active.includes(i), a=affinities[b.dna.affinity], g=activity(b)
  const gain=g.food?'식량 +'+g.food:g.ore?'광석 +'+g.ore:'공격 +'+g.attack
  if(b.sold)return `<div class="empty"><b>${escapeText(b.name)}</b><span>상인에게 넘긴 생명</span></div>`
  return button('pick:'+i,`<div style="--tint:${a.color}">
    <div class="who">${icon(b.job)}<b>${escapeText(b.name)}</b><span>${role[b.job].name}</span>
      <i class="select">${selected?icon('check'):''}</i>
    </div>${growth(b)}
    <div class="action">${role[b.job].action}<span>${gain}${g.fast&&b.job==='warrior'?' · 금화 +1':''}</span></div>
  </div>`,selected?'chosen':'',!selected&&ui.active.length===2)
}
function field(w:World,ui:ViewState){
  const dusk=w.phase==='dusk'
  const heading=dusk?'하루의 기록':'탄생의 뜰'
  const next=w.day===3?'낯선 인기척':w.day===terms.days?'마지막 밤으로':'다음 날'
  const speaker=w.results.find(r=>r.gain.grew&&stage(r.being)===3)?.being??w.results.at(-1)?.being
  return `<header><div class="day">${icon('dawn')} ${w.day}일차 <small>/ ${terms.days}</small></div>
    <strong>${heading}</strong>${status(w)}</header>
    ${dusk?`<div class="dusk">
      <div class="log">${w.results.map(({being:b,gain:g})=>{
        const gains=[['식량',g.food],['광석',g.ore],['공격',g.attack],['방어',g.defense],['회복',g.recovery],['생명',g.life],['금화',Number(g.fast&&b.job==='warrior')]]
        return `<div class="result"><b>${icon(b.job)}${escapeText(b.name)}</b>
        <span>${g.grew?stages[stage(b)]+' 진입':role[b.job].action}</span>
        <small>${gains.filter(pair=>pair[1]).map(pair=>pair[0]+' +'+pair[1]).join('　')}${b.memories.at(-1)?.companion!==undefined?'　·　유대 +15':''}</small></div>`
      }).join('')}<div class="income">${icon('gold')}금화 +1</div></div>
      <footer><div class="quote"><b>${escapeText(speaker!.name)}</b>“${lines[speaker!.job][speaker!.xp-1]}”</div>${primary('advance',next)}</footer>
    </div>`:`<div class="objective">${icon('star')} ${w.day===4&&w.sold.length?'계약의 대가로 금화 '+terms.price+'개를 받았습니다.':`결전까지 ${nextDay[6-w.day]} · 오늘 활동할 동료를 최대 둘 고르세요.`}</div>
      <div class="stations">${w.beings.map((b,i)=>button('memory:'+i,icon('book')+(b.sold?' 이별의 기록':' DNA 살피기'))).join('')}</div>
      <div class="party">${w.beings.map((b,i)=>card(b,i,ui)).join('')}</div>
      <footer>${button('forge',icon('forge')+'장비 강화'+(w.funds>=terms.gearCost?' <em>+ '+Math.floor(w.funds/terms.gearCost)+'</em>':''),'outline')}${power(w)}
      ${primary('work',`활동 시작　${ui.active.length} / 2`,!ui.active.length)}</footer>`}
  `
}
function escSale(w:World){
  const last=w.journal.at(-1)
  return escapeText(last??'')+'　·　생명 에너지 '+w.funds
}
function merchant(w:World) {
  return `<section class="panel narrative">
    <div class="kicker">셋째 밤 · 경계의 상인</div>
    <h2>생명의 값</h2>
    <p>${w.adventure&&w.merchantSeal?`“인장을 봤어도 값은 같네.<br>하나에 생명 에너지 ${terms.price}. 거래할 텐가?”`:w.adventure?`“작은 빛 하나에 생명 에너지 ${terms.price}.<br>자네의 검을 네 번 벼릴 힘이지.”`:`“이 별을 지키려면 힘이 필요하겠지.<br>작은 빛 하나에 금화 ${terms.price}개. 무구 넷을 벼릴 돈이야.”`}</p>
    <p class="warning">${w.adventure?(w.sold.length?escSale(w):'떠나보낸 동료는 결전에서 사슬에 묶여 돌아옵니다.'):'넘긴 동료는 떠나고, 그 힘은 상인에게 귀속됩니다.'}</p>
    <div class="offers">${w.beings.map((b,i)=>button('offer:'+i,
      icon(b.job)+`<b>${escapeText(b.name)}</b><span>${role[b.job].name} · ${stages[stage(b)]}</span><em>${w.canSell(i)?'거래 검토':b.sold?'계약 완료':'첫 생명 보호'}</em>`,'',!w.canSell(i))).join('')}</div>
    ${primary('refuse',w.sold.length?'거래를 마친다':'거래 거절')}
  </section>`
}
function eve(w:World) {
  return `<section class="panel narrative">
    <div class="kicker">여섯째 밤 · 최후의 결전</div>
    <h2>${w.adventure?'심판의 문':'질서의 지배자'}</h2>
    <p>“상인은 내 수많은 얼굴 중 하나일 뿐.<br>창조주여, 네가 키운 생명도 내 질서에 복종할까?”</p>
    <p class="warning">${w.sold.length?`${w.sold.map(b=>escapeText(b.name)).join(' · ')}의 기척이 사슬 너머에서 느껴집니다.`:'세 동료가 당신 곁에 섭니다.'}</p>
    ${w.adventure?creatorStats(w):status(w)+power(w)}
    <p class="tip">${w.adventure?`금빛은 ${w.wasd?'L':'D'} 패리, 붉은빛은 Space 회피. 갑주가 열리면 반격하세요.`:'모두의 생명이 하나로 이어집니다.<br>강한 공격은 방어하고, 약한 공격이 올 때 회복하세요.'}</p>
    <div class="actions">${button('forge',icon('forge')+'장비 강화','outline')}${primary('battle','결전 시작')}</div>
  </section>`
}
function health(title:string,hp:number,max:number,sub:string,side:string){
  return `<div class="health ${side}"><div><b>${title}</b>${hp} / ${max}</div>
    <div class="meter"><i style="width:${100*hp/max}%"></i></div><small>${sub}</small></div>`
}
function battle(w:World){
  const last=w.last
  const encounter=w.encounter
  const event=encounter&&{return:'귀환',hesitate:'망설임',revenge:'복수'}[encounter.kind]
  const log=last?[
    last.dealt?'공격 피해 '+last.dealt:last.move==='heal'?'생명 +'+last.healed:'방어 성공 · 다음 공격 강화',
    last.protected?'생명의 방벽이 치명타를 막았습니다.':'',
    last.lost?'받은 피해 '+last.lost:'', last.restored?'적 회복 +'+last.restored:'',
  ].filter(Boolean).join('　·　'):'당신이 먼저 행동합니다. 적의 다음 공격을 확인하세요.'
  return `<div class="round-count">${w.round}턴</div>
    ${health('생명의 고리',w.hp,w.power.life,`방어 ${w.power.defense}${w.links.length?' (유대 +'+w.links.length*2+')':''}　·　식량 ${w.food}${w.focus?'　·　집중':''}${w.shield?'　·　생명의 방벽':''}`,'allies')}
    ${health('질서의 지배자',w.enemy,terms.bossHp,w.hostile.map(b=>escapeText(b.name)+' · '+support[b.job]).join(' / ')||'네 턴마다 위력 +4','enemy')}
    ${encounter&&!last?`<aside class="encounter ${encounter.kind}" role="status"><b>${escapeText(w.beings[encounter.slot].name)} · ${event}</b><span>${encounter.reason}${encounter.damage?' 선제 피해 '+encounter.damage:encounter.kind==='return'?' 이번 전투에 합류합니다.':''}</span></aside>`:''}
    <div class="intent">${icon('warrior')} ${w.intent.name}　예상 피해 <b>${w.intent.damage}</b></div>
    ${last?`<div class="hit ${last.move}">${last.dealt?'−'+last.dealt:last.healed?'+'+last.healed:'방어'}</div>
    ${last.lost?`<div class="hit hurt">−${last.lost}</div>`:last.protected?'<div class="hit shield">방벽</div>':''}`:''}
    <div class="combat-log" aria-live="polite">${log}</div>
    <div class="commands">
     ${button('fight:attack',icon('warrior')+`<b>${w.focus?'집중 ':''}공격</b><small>피해 ${w.strike}</small>`)}
     ${button('fight:heal',icon('heal')+`<b>회복</b><small>생명 +${w.power.recovery} · 식량 −2</small>`,'',!w.canHeal)}
     ${button('fight:defend',icon('defend')+`<b>방어</b><small>${w.canDefend?'피해 무효 · 다음 공격 ×1.5':'연속 방어 불가'}</small>`,'',!w.canDefend)}
    </div>`
}
function ending(w:World, ui:ViewState) {
  if(w.adventure)return aftermath(w)
  if(w.phase==='choice')return `<section class="panel choice">
    <div class="kicker">지배자의 사슬이 끊어졌다</div><h2>마지막 권능</h2>
    <p>이제 모든 생명의 내일을 내가 정할 수 있다.<br>그러나 이 힘을 놓는다면 나도 사라질 것이다.</p>
    <p>“우리의 내일은 누가 정하나요?”<br><small>― ${escapeText(w.beings[0].name)}</small></p>
    ${button('control','권능을 간직한다','outline')}
    ${primary('free','자유를 선물한다')}
  </section>`
  if(w.phase==='signal')return `<section class="signal">
    <div class="kicker">먼 궤도에서 수신된 신호</div>
    <h2>“거기에도 생명이 있나요?”</h2><p>두 번째 행성이 깨어난다.</p>
    <h3>라이프 제로 Ⅱ</h3>${primary('restart','처음으로')}</section>`
  const e=epilogues[w.ending!]
  return `<section class="panel narrative">
    <div class="kicker">${e.label}</div><h2>${e.title}</h2>
    <p>${e.text(escapeText(w.beings[0].name))}</p>
    ${w.ending==='defeat'?`<div class="actions">${button('restart','처음으로','outline')}${primary('retry','결전 다시 도전')}</div>`:ui.action?`<div class="actions">${button('cinema','다시 보기','outline')}${primary('signal','신호 듣기')}</div>`:primary('signal','신호 듣기')}
  </section>`
}
function modal(w:World,ui:ViewState) {
  let body=''
  if(ui.modal==='pause')body=`<h2>일시정지</h2><p>시간이 멈췄습니다. 동료는 당신을 기다립니다.</p>
    <p>WASD 이동 · J 공격 · K DNA 기술 · L 방어·패리 · Space 회피<br>1·2·3 동료 교대 · E 상호작용 · Tab DNA</p>
    ${primary('close','계속하기')}`
  if(ui.modal==='help'&&ui.action)body=`<h2>게임 방법</h2><h3>엿새의 탐험</h3>
    <p>WASD나 방향키로 걷고 E로 제단과 대장간을 사용합니다. J로 바라보는 방향을 공격하고, L을 누르면 정면을 막습니다. 피격 직전에 L을 눌러 패리하세요. 붉은 공격은 Space로 회피하세요.</p>
    <p>K는 DNA 기술입니다. Q는 직업별 공격, H는 방벽이나 식량 치유, R은 공명입니다. 1·2·3으로 교대하고 Tab으로 DNA를 확인하세요.</p>
    <p>일과마다 대장간의 배정에서 성장을 맡을 동료를 고를 수 있습니다. 함께 활동하면 유대가 쌓여 엄호와 공명이 강해집니다.</p>${primary('close','돌아가기')}`
  if(ui.modal==='help'&&!ui.action)body=`<h2>게임 방법</h2>
    <h3>세 생명을 기르는 엿새</h3>
    <p>당신은 빈 별에 혼자 남은 창조주입니다. 세 동료에게 이름과 직업을 주고, 여섯째 밤에 찾아올 지배자를 물리치세요.</p>
    <h3>하루에 한 명 또는 두 명을 선택하세요.</h3>
    <p>동료는 활동할 때마다 한 단계 성장해 세 번이면 성년이 됩니다. 활동은 신뢰를 쌓고, 같은 두 동료가 두 번 함께 활동하면 결전에서 방어가 2 오릅니다.</p>
    <h3>직업과 장비</h3>
    <p>전사는 공격력을 높이고, 농부는 회복용 식량을 모으고, 광부는 방어력을 높이며 광석을 얻습니다. 매일 금화 1개를 받습니다. 광석과 금화를 합쳐 4개로 장비 하나를 강화하세요.</p>
    <h3>결전</h3><p>세 생명은 하나의 생명력을 공유합니다. 방어는 한 턴의 피해를 막고 다음 공격을 강화합니다. 회복에도 한 턴이 흐릅니다. 유대가 30 이상인 보호 본능 동료는 치명타를 한 번 막아 줍니다.</p>
    ${primary('close','돌아가기')}`
  if(ui.modal==='map')body=starMap(w)
  if(w.adventure&&(ui.modal==='help'||ui.modal==='pause')){
    const keys=[
      [w.wasd?'WASD':'바닥 클릭','이동'],['적 클릭','추적 · 자동 연격'],
      [w.wasd?'L':'D','방어 · 패리'],['Space','회피'],
      [w.wasd?'J':'Q','기본 공격'],[w.wasd?'Q':'W','빛살 돌진'],
      [w.wasd?'K':'E',w.party.length?'동료 기술':'고독의 파동'],
      [w.wasd?'E':'C','반격 자세'],['R','궁극기 · 충전 100%'],
      ['1 / 2 / 3','동료 선택'],[w.wasd?'C / X':'A / S','집결 / 정지'],
      ['F / T','조사 / 야영'],['M / N','지도 / 미니맵'],
      ['Tab','동료 정보'],['I','소지품 · 강화'],
    ]
    body=`<h2>${ui.modal==='pause'?'일시정지':'조작 방법'}</h2>
      <dl>${keys.map(([key,label])=>`<div><dt>${key}</dt><dd>${label}</dd></div>`).join('')}</dl>
      <small>예고가 금빛으로 바뀔 때 방어하면 패리합니다. 붉은 공격은 피하세요.</small>
      <div class="actions">${w.phase==='field'&&w.day===1&&!w.visiting?button('tutorial','전투 연습　H','outline'):''}${button('settings','설정','outline')}${button('home','타이틀로','outline')}${button('close','계속하기','outline')}</div>`
  }
  if(ui.modal==='forge')body=w.adventure?workshop(w,ui.energy,ui.receipt):`<h2>별빛 대장간</h2>${status(w)}
    <p>한 번에 광석 4개를 씁니다. 모자란 만큼 금화로 지불합니다.<br>강화는 누적되며 모든 동료가 효과를 공유합니다.</p>
    <div class="offers">
      ${button('gear:blade',icon('warrior')+`<b>별의 칼날 +${w.gear.blade}</b><span>공격 +6</span><em>강화</em>`,'',!w.canForge('blade'))}
      ${button('gear:mail',icon('defend')+`<b>밤의 갑옷 +${w.gear.mail}</b><span>방어 +4 · 생명 +6</span><em>강화</em>`,'',!w.canForge('mail'))}
      ${button('gear:blood',icon('heart')+`<b>핏빛 각인 +${w.gear.blood}</b><span class="warning">공격 +10 · 최대 생명 −9</span><em>강화</em>`,'',!w.canForge('blood'))}
    </div>
    ${ui.training?`<div class="training"><b>오늘의 활동 담당</b><div>${w.beings.map((b,i)=>b.sold?'':button('train:'+i,escapeText(b.name),ui.training!.includes(i)?'chosen':'')).join('')}</div><small>일과를 마치면 선택한 동료가 기존 성장과 자원 보상을 받습니다.</small></div>`:''}
    ${power(w)}<p>가능한 강화 횟수　${Math.floor(w.funds/terms.gearCost)}회</p>${primary('close','돌아가기')}`
  if(ui.modal==='sale'){
    const b=w.beings[ui.offer]
    body=`<h2>돌이킬 수 없는 거래</h2><p>“${w.adventure?['제가 먼저 가서 길을 살필게요. 뒤따라오실 거죠?','저녁은 거르지 마세요. 제 몫도 챙겨 뒀어요.','저 문 닫히면 다시는 못 여는 거죠?','얼마나 먼 곳이에요? 거기서도 집이 보일까요?','…이제 제 이름은 부르지 마세요.'][b.dna.personality]:'저 없이도 괜찮겠어요?'}”　― ${escapeText(b.name)}</p>
      <p>${w.adventure?`생명 에너지　${w.funds} → ${w.funds+terms.price} (+${terms.price})<br>${escapeText(b.name)} 신뢰　${b.trust} → ${Math.max(0,b.trust-20)}${w.party.length>1?'　·　남은 동료 신뢰 −10':''}`:`금화 ${terms.price}개를 받고 동료를 떠나보냅니다.<br>이별은 동료들의 신뢰를 낮춥니다.`}</p>
      <p class="warning">셋째 밤의 선택은 결전에서 되돌아옵니다.</p>
      <div class="actions">${button('close','다시 생각하기','outline')}${primary('sell','계약 체결')}</div>`
  }
  if(ui.modal==='memory')body=w.adventure?dnaSummary(w,ui.listener):dnaPanel(w,ui.listener,ui.action)
  return `<div class="shade"><section class="panel modal ${w.adventure?(ui.modal==='forge'?'smith':ui.modal==='help'||ui.modal==='pause'?'guidebook':''):''} ${ui.modal==='map'?'adventure-map':''} ${ui.modal==='memory'?'dna-modal':''}" role="dialog" aria-modal="true"${ui.modal==='memory'?' aria-labelledby="dna-title"':''}>${round('close','닫기','close')}${body}</section></div>`
}
function dnaPanel(w:World,slot:number,action=false){
  const b=w.beings[slot], d=b.dna, v=stats(b), mind=inspect(b), color=affinities[d.affinity]
  const look=appearance(d)
  const gauge=(label:string,value:number)=>`<div class="gene-gauge"><span>${label}</span><b>${value}<small> / 100</small></b>
    <meter aria-label="${label}" min="0" max="100" value="${value}">${value}</meter></div>`
  return `<div class="dna-sheet" style="--gene-hue:${auraHue(d)}">
    <div class="dna-tabs" aria-label="동료 선택">${w.beings.map((other,i)=>
      `<button type="button" data-act="gene:${i}" aria-pressed="${slot===i}" class="${slot===i?'chosen':''}">${escapeText(other.name)}</button>`).join('')}</div>
    <div class="dna-grid">
      <div class="gene-display">
        <div class="gene-id"><span>${color.name} 계열</span><code>${mind.id}</code></div>
        <canvas class="helix" width="520" height="580" data-hue="${auraHue(d)}" data-bond="${mind.bond}" aria-hidden="true"></canvas>
        <div class="gene-stage">${growth(b)}</div>
      </div>
      <div class="gene-detail">
        <div class="gene-heading"><div><div class="kicker">DNA 기록 · ${role[b.job].name}</div>
          <h2 id="dna-title">${escapeText(b.name)}</h2></div>
          <canvas class="gene-portrait" width="124" height="120" aria-hidden="true"></canvas>
        </div>
        <p class="memory">“${b.sold?'아직 내 이름을 기억하나요?':memories[d.personality][Math.min(2,stage(b))]}”</p>
        <div class="gene-facts"><span>성격 <b>${personalities[d.personality]} · ${mind.trait}</b></span><span>감정 <b>${mind.mood}</b></span>
          <span>적성 <b>${role[mind.talent].name} · ${traits[d.trait]}</b></span><span>성장 <b>${mind.growth} XP / 활동</b></span></div>
        <div class="gene-look" data-species="${look.species}" data-race="${look.race}" data-element="${look.element}" style="--lineage:${look.auraColor}">
          ${w.adventure?appearanceNames.species[look.species]:appearanceNames.race[look.race]} · ${appearanceNames.element[look.element]} · ${appearanceNames.silhouette[look.silhouette]}
          <i title="머리카락" style="background:${look.hair}"></i><i title="눈" style="background:${look.eyes}"></i>
          <i title="피부" style="background:${look.skin}"></i><i title="의상" style="background:${look.outfitColor}"></i>
        </div>
        <div class="gene-stats">생명 ${v.life}　공격 ${v.attack}　방어 ${v.defense}　회복 ${v.recovery}</div>
        <div class="gene-gauges">${gauge('신뢰',mind.trust)}${gauge('유대',mind.bond)}</div>
        <div class="gene-links">${w.beings.map((other,i)=>i===slot?'':`<span>${escapeText(other.name)} · ${bond(b,i)}${bond(b,i)>=30&&!other.sold?' · 함께 싸울 때 방어 +2':''}</span>`).join('')}</div>
        ${action?`<div class="gene-ai">${companionInstinct(b,w.party.find(other=>other!==b)??b).explanation}</div>`:''}
        <div class="gene-history"><h3>최근 기억</h3>${mind.history.length?mind.history.map(m=>{
          const other=m.companion===undefined?'':escapeText(w.beings[m.companion].name)
          return `<div><small>${m.day}일차</small><span>${m.event==='talk'?escapeText(m.line??'모닥불 곁의 대화'):m.event==='work'?(other?other+'와 함께 활동':'혼자 활동'):
            m.event==='rest'?'별빛 아래서 휴식':m.event==='sold'?'상인에게 넘겨짐':other+'와 이별'}</span></div>`
        }).join(''):'<p>함께 보낼 첫날을 기다립니다.</p>'}</div>
      </div>
    </div>
  </div>`
}
export function view(w:World,ui:ViewState,phase=w.phase,actionBody?:string) {
  let body:string
  if(actionBody)body=actionBody
  else if(w.adventure&&phase==='dusk')body=night(w)
  else switch(phase){
    case 'title':body=title(ui); break
    case 'birth':body=birth(w,ui);break
    case 'field': case 'dusk':body=field(w,ui);break
    case 'merchant':body=merchant(w);break
    case 'eve':body=eve(w);break
    case 'battle':body=battle(w);break
    default:body=ending(w,ui)
  }
  return `<div class="screen ${actionBody?'action-screen':phase+'-screen'}" ${ui.modal?'inert':''}>${body}${toolbar(w,ui)}</div>${ui.modal?modal(w,ui):''}`
}
