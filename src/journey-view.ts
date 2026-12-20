import { type World, stage, stages, type Being, personalities } from './engine.ts'
import { adventureExpeditions } from './expeditions.ts'
import { appearance, appearanceNames } from './dna-appearance.ts'
import { fireside, type SceneChoice } from './journey.ts'
import { memories } from './story.ts'
import { escapeText as esc, type ViewState } from './view.ts'

const button=(key:string,text:string,disabled=false,selected=false)=>
  `<button data-act="${key}" ${disabled?'disabled':''} class="${selected?'chosen':''}">${text}</button>`
const portrait=(w:World,b:Being)=>`<canvas class="echo-face" data-slot="${w.beings.indexOf(b)}" width="284" height="274"></canvas>`
export function dialogue(w:World,choice:SceneChoice){
  const b=choice.who
  return `<div class="shade encounter-shade"><section role="dialog" aria-modal="true" class="modal encounter-dialog">
    ${b?portrait(w,b):''}<div><small>${b?esc(b.name)+'　·　'+personalities[b.dna.personality]+' '+appearanceNames.species[appearance(b.dna).species]:choice.title}</small>
    <p>${esc(choice.line)}</p>
    <div>${choice.options.map((o,i)=>button('reply:'+i,`<b>${choice.options.length===1?"F　":""}${esc(o.title)}</b><small>${esc(o.note)}</small>`,o.blocked)).join('')}</div></div>
    <aside>코어　${w.core}%</aside></section></div>`
}
export function firelight(w:World,ui:ViewState){
  const cost=w.growthCost(ui.active)
  const visitor=fireside(w).who
  return `<div class="shade"><section class="modal panel firelight" role="dialog" aria-modal="true">
    <small>DAY 0${w.day}　·　코어　${w.core}%</small>
    <h2>${w.party.length?'누구와 오늘을 기억할까요?':'세 자리의 온기'}</h2>
    <p>${esc(w.journal.at(-1)??'')}</p>
    ${w.party.length?`<div class="fire-portraits">${w.party.map(b=>{
      const i=w.beings.indexOf(b),selected=ui.active.includes(i)
      return button('pick:'+i,`${portrait(w,b)}<b>${esc(b.name)}</b><small>${stages[stage(b)]} ${stage(b)<3?'→ '+stages[stage(b)+1]:'· 유대'} </small>`,!selected&&ui.active.length===2,selected)
    }).join('')}</div>
    <small>동료 2명까지　·　신뢰 +10　·　함께하면 유대 +15<br>성장에 코어 4% 사용　·　성년은 무료</small>`:`<p>${['습관처럼 식기를 네 벌 꺼냈다. 세 벌은 포개서 품에 넣었다.','혼자 먹기엔 빵이 너무 많이 남았다.','세 이름을 모두 말할 때까지 문은 열리지 않았다.'][w.day-4]}</p>`}
    <div class="fire-actions">${button('close','더 둘러보기')}${w.fireDay!==w.day?button('listen',visitor?esc(visitor.name)+'의 이야기':'남겨진 물건'):''}${ui.active.length?button('rest','쉬기'):''}${button('work','F　'+(ui.active.length?(cost?'함께 성장　코어 −'+cost+'%':'함께 활동'):'혼자 밤을 보낸다'),cost>w.core,true)}</div>
  </section></div>`
}
export function night(w:World){
  const energyGain=1+w.results.reduce((total,{being,gain})=>total+gain.ore+Number(gain.fast&&being.job==='warrior'),0)
  const speaker=w.results.at(-1)?.being
  const text=speaker?memories[speaker.dna.personality][Math.min(2,stage(speaker))]:[
    '그 애들이 잠든 뒤에야 내 숨소리를 처음 들었다.','멀리서 누군가 숲의 노래를 따라 불렀다.','장부의 종이가 바스락거린다.',
    '바람에 실린 쇳소리가 점점 가깝다.','별들이 하나둘 꺼진다. 이 밤을 어떻게 기억하게 될까.','나를 기다리는 이들을 향해 걸음을 옮긴다.',
  ][w.day-1]
  return `<div class="night-echo"><div class="kicker">DAY 0${w.day}　·　코어　${w.core}%</div>
    <h2>${w.results.map(({being:b})=>esc(b.name)+' · '+stages[stage(b)]).join('　　 ')||'별이 잠든 사이'}</h2>
    <div class="night-reward"><span>생명 에너지 +${energyGain}</span>${w.results.map(({being:b,gain:g})=>{
      const gain=[g.grew?'성장 완료':'',g.food?'식량 +'+g.food:'',b.job==='miner'?'방어력 +'+g.defense:'',g.attack&&b.job==='warrior'?'공격력 +'+g.attack:''].filter(Boolean)
      return gain.length?`<span>${esc(b.name)}　${gain.join(' · ')}</span>`:''
    }).join('')}</div>
    <footer><p>${speaker?esc(speaker.name)+'　':''}“${text}”</p>
    ${button('advance',w.story?'계속하기　 F':['숲의 노래를 따라간다','상인을 찾아간다','상인과 마주 앉는다','비명 소리를 따라간다','별의 심장으로','문을 열 준비를 한다'][w.day-1]+'　 F')}</footer></div>`
}
export function starMap(w:World){
  const known=[...adventureExpeditions.map(q=>q.name),'심판의 왕좌']
    .map((name,i)=>({name,id:i+1})).filter(p=>w.discoveries.includes(p.id)||w.phase==='field'&&w.day===p.id)
  const xs=[77,194,314,432,553,669,782],ys=[135,85,152,74,139,80,162]
  return `<h2>별의 길</h2><small>${w.phase==='battle'?'심판이 끝날 때까지 길이 닫혀 있습니다.':'장소를 눌러 이동　·　✦ 남은 기억　·　N 미니맵'}</small>
    <div class="constellation">
      <svg viewBox="0 0 854 230" class="itinerary"><polyline points="${known.map((_,i)=>xs[i]+','+ys[i]).join(' ')}"/></svg>
      ${known.map(({name,id},i)=>`<button data-act="travel:${id}" ${w.canTravel(id)?'':'disabled'} aria-current="${id===w.region?'location':'false'}"
        style="left:${xs[i]*100/854}%;top:${ys[i]*100/230}%"><i></i><span>${name}<small>${id===w.region?'현 위치':id===w.day?'오늘의 여정':'다시 가기'} ${id<=6&&!w.echoes.includes(id)?'✦':''}</small></span></button>`).join('')}
    </div>
    <h3>함께 남긴 기억</h3><div class="journal">${w.journal.map(s=>`<p>${esc(s)}</p>`).reverse().join('')||'이제 첫걸음을 내디딜 차례입니다.'}</div>
    ${button('close','돌아가기　M')}`
}
export function aftermath(w:World){
  const footer=['이름이 있던 자리에 전투력을 적었다.<br>다시 내 목소리만 남았다.','세 이름을 불러 보았다.<br>기록에는 목소리가 없었다.','당신은 생명을 만들었다.<br>생명은 당신에게 가족이 무엇인지 가르쳐 주었다.']
  const i=['control','freedom','rescue'].indexOf(w.ending!)
  if(w.phase==='signal')return `<section class="signal harvest"><div class="kicker">새로운 행성　·　생명 에너지 감지</div>
    <h2>${['저 별의 힘으로 내 영토를 넓히겠다.','세 아이의 DNA로 다음 세대를 빚는다.','이번에도, 함께 자라자.'][i]}</h2>
    <p>최초의 행성은 죽었다.<br>하지만 생명의 이야기는 끝나지 않았다.<br>새로운 행성, 새로운 진화.<br>이번에는 생명을 지킬 것인가, 이용할 것인가.</p>
    <h3>LIFE ZERO II — THE LIFE HARVESTER</h3>${button('restart','처음으로')}</section>`
  if(w.phase==='choice')return `<section class="panel choice last-choice"><small>LIFE CORE　0.00%</small><h2>마지막 권능</h2>
    <p>상인이 쓰러지며 별의 마지막 힘도 사라졌다.<br>이곳에 남은 생명은 곧 숨을 거둔다.</p>
    ${button('control','<b>내 뜻을 따르게 한다</b><small>생명의 힘을 대대로 물려주고 다른 별을 지배한다.</small>')}
    ${button('free',w.bonded?'<b>떠날 자유를 준다</b><small>함께 자란 세 동료가 새 별로 동행할지 스스로 정한다.</small>':'<b>자유를 주고 혼자 떠난다</b><small>남은 생명은 죽는다. DNA를 간직해 다음 세대를 빚는다.</small>')}
    </section>`
  if(i<0)return `<section class="panel narrative"><h2>빛이 꺼진 자리</h2><p>푸른 예고가 금빛으로 변할 때 적을 향해 ${w.wasd?'L':'D'}로 쳐내세요. 붉은 공격은 Space로 피하세요.</p>
    <p>두 번째 형태부터 두 번 연속 받아넘기거나 가까이서 피하면 갑주가 열립니다.</p>
    ${button('retry','결전 다시 도전')}${button('restart','처음으로')}</section>`
  return `<section class="panel narrative"><div class="kicker">${i===2? 'TRUE ENDING':'ENDING 0'+(i+1)}　·　${['신','유산','최초의 가족'][i]}</div>
    <h2>${['THE GOD','THE LEGACY','THE FIRST FAMILY'][i]}</h2>
    <p>${footer[i]}</p><small>${w.sold.length?'계약서에 남은 이름　'+w.sold.map(b=>esc(b.name)).join(' · '):'첫 세대　'+w.beings.map(b=>esc(b.name)).join(' · ')}</small>
    ${button('cinema','다시 보기')}${button('signal','먼 별의 신호')}</section>`
}
