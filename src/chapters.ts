import { World, bond, personalities, terms, type Being } from './engine.ts'
import { appearance, appearanceNames } from './dna-appearance.ts'
import { adventureExpeditions } from './expeditions.ts'
import { openingEnergy } from './combat-values.ts'
import { growthParty } from './journey.ts'
import { upgradeButton } from './workshop.ts'
import { icon } from './icons.ts'
import { subject, withName } from './korean.ts'
import { escapeText as esc } from './view.ts'

type Answer = { label:string; record:string; charge?:number; trust?:number; energy?:number }
type Chapter = { title:string; line:string; speaker?:Being; answers:Answer[] }

function handprints(w:World):Chapter {
  const title='돌문에 남은 손자국'
  const speaker=w.party.sort((a,b)=>b.trust+bond(b)-a.trust-bond(a))[0]
  const alone={label:'문틈의 빛을 거둔다',energy:3,record:'손자국에서 빛을 거뒀다. 손바닥에 남은 온기가 오래도록 식지 않았다.'}
  if(!speaker)return {title,line:'세 아이의 손자국이 나란히 빛난다. 내 손 하나로는 다 덮을 수 없다.',answers:[
    {label:'세 이름을 차례로 부른다',charge:12,record:'혼자서 세 이름을 불렀다. 돌문 너머에서 세 번의 대답이 왔다.'},alone,
  ]}
  const {name,dna,memories,trust}=speaker
  const lost=memories.findLast(m=>m.event==='loss')
  const wary=trust<50||!!lost&&trust<70
  const bold=dna.personality===0||dna.genes.trait==='fierce'
  const clever=dna.personality===3||dna.genes.talent==='miner'
  const together=memories.some(m=>m.shared||m.event==='work'&&m.companion!==undefined)
  const memory=withName(name)+' 손을 포개자 돌문이 열렸다.'
  if(wary)return {title,speaker,line:lost?'“'+(w.beings[lost.companion!]?.name??'그 애')+'의 손자국이에요. 저도 저기 두고 갈 거예요?”':'“손을 놓으면 문이 닫혀요. 끝까지 잡아 줄 거죠?”',
    answers:[{label:'문이 열릴 때까지 손을 잡는다',trust:15,record:memory+' 이번에는 손을 놓지 않았다.'},alone]}
  const venture=clever?{label:'숨은 홈에 빛을 비춘다',energy:together?5:4,record:subject(name)+' 손금처럼 가느다란 틈에서 빛을 꺼냈다.'}:
    {label:bold?'먼저 나선 동료를 믿는다':'손을 포개 함께 민다',charge:(bold?12:8)+(together?4:0),trust:bold?4:8,record:memory}
  const wish=clever?'“저 홈이 뭔지 알아내고 싶어요. 빛을 좀 빌려줄래요?”':
    bold?'“이번엔 제가 먼저 갈게요. 제 발자국만 밟으세요.”':
    dna.personality===2?'“혼자 밀면 금이 갈 거예요. 제 손 위에 손을 얹어 주세요.”':
    '“손을 포개면 우리 흔적이 남겠죠? 나중에 다시 보러 와요.”'
  const recall=lost?'돌문 앞에서 한참 동안 빈자리를 바라봤다.':together?'내가 손을 내밀기도 전에 작은 손이 먼저 다가왔다.':'작은 손 하나가 돌문의 손자국을 더듬었다.'
  return {title,speaker,line:recall+'\n'+wish,
    answers:[venture,{label:'손바닥에 서로의 이름을 쓴다',trust:12,record:withName(name)+' 서로의 손에 이름을 썼다. 지워져도 읽을 수 있게.'}]}
}

function story(w:World):Chapter|undefined {
  if(!w.adventure||w.phase!=='field'||w.visiting)return
  const scene=(title:string,line:string,label:string,record:string)=>({title,line,answers:[{label,record}]})
  switch(w.day){
    case 1:return scene('세 개의 첫 숨','이 별의 마지막 봄을 함께 기억할 누군가가 있었으면 했다.\n별의 심장인 코어에서 빛을 나누자, 세 목소리가 내 노래를 따라 불렀다.','함께 첫밤을 보낸다','처음으로 세 이름을 불렀다. 별빛 셋이 내 곁에 잠들었다.')
    case 3:return scene('이름에 매겨진 값','상인　“이름은 됐네. 무게만 달면 돼.”\n저울이 기울자, 내 손을 잡은 작은 손에 힘이 들어갔다.','상인의 제안을 듣는다','상인의 장부에는 우리 이름 옆에 값이 적혀 있었다.')
    case 4:return handprints(w)
    case 5:return scene('별이 저무는 동안',(w.party.length?'“우리 키가 자란 만큼 별은 작아지는 거예요?”':'세 아이가 누웠던 자리에 풀 한 포기 남지 않았다.')+
      '\n탄생과 성장에 쓴 빛은 돌아오지 않는다. 결전이 끝나면 남은 빛도 다할 것이다.',
      w.growthCost(growthParty(w))?'함께 성장한다':'밤을 보낸다','별이 저무는 동안 새벽을 맞을 준비를 했다.')
    case 6:return scene('마지막 밤',(w.sold.length?'문 너머에서 들리는 목소리. “제 이름, 아직 기억하세요?”':'어둠 속에서 상인의 등불만 점점 밝아졌다.')+
      '\n코어가 멎으면 이 별에선 누구도 살 수 없다. 우리 운명까지 상인에게 넘겨줄 순 없다.',
      '심판의 문으로 간다','별의 마지막 밤, 심판의 문 앞에 섰다.')
  }
}

// The caller advances the night with work(growthParty(w)) after this choice.
// Keep old saves compatible by recording the chapter in the existing journal.
export function resolveChapter(w:World,option:number){
  const chapter=story(w)
  const answer=chapter?.answers[option]
  if(!chapter||!answer||w.journal.some(line=>line.startsWith(chapter.title+'　')))return false
  const b=chapter.speaker
  w.ore+=answer.energy??0
  w.resolve+=answer.charge??0
  if(b){
    b.trust=Math.min(100,b.trust+(answer.trust??0))
    b.memories.push({day:w.day,event:'talk',line:answer.record,shared:!!answer.trust})
  }
  w.journal.push(chapter.title+'　'+answer.record)
  return true
}

function portrait(w:World,b:Being){
  const look=appearance(b.dna)
  return `<div class="chapter-life" style="--aura:${look.auraColor}">
    <canvas class="echo-face" data-slot="${w.beings.indexOf(b)}" width="284" height="274"></canvas>
    <b>${esc(b.name)}</b><small>${personalities[b.dna.personality]} ${appearanceNames.species[look.species]}</small>
    ${w.day===1?`<small class="chapter-gene">DNA · ${appearanceNames.element[look.element]}　${esc(b.dna.genes.id)}</small>`:''}
  </div>`
}

// Branches may change trust and therefore *which* two companions grow tonight.
// Run the same choice and night on an isolated checkpoint to preview the result.
function choice(w:World,chapter:Chapter,answer:Answer,i:number){
  const next=World.restore(structuredClone(w.snapshot()))
  if(!resolveChapter(next,i))return ''
  const gain=[]
  const b=chapter.speaker
  if(b&&answer.trust){
    const after=next.beings[w.beings.indexOf(b)]
    if(after.trust>b.trust)gain.push('신뢰 +'+(after.trust-b.trust))
    if(bond(after)>bond(b))gain.push('유대 +'+(bond(after)-bond(b)))
  }
  const charge=openingEnergy(next)-openingEnergy(w)
  if(charge)gain.push('결전 시작 충전 +'+charge+'%')
  next.work(growthParty(next))
  const growing=next.results.filter(r=>r.gain.grew).map(r=>esc(r.being.name))
  const night=[growing.length?growing.join(' · ')+' 성장':'','생명 에너지 +'+(next.funds-w.funds),
    next.food>w.food?'식량 +'+(next.food-w.food):'',next.core===w.core?'':'코어 '+w.core+' → '+next.core+'%'].filter(Boolean)
  return `<button data-act="chapter:${i}" class="chapter-go">
    <b>${i?'':'<kbd>F</kbd>'}${answer.label}${icon('arrow')}</b>
    ${gain.length?`<em>${gain.join('　')}</em>`:''}<small>${night.join('　')}</small></button>`
}

export function chapterCard(w:World){
  const chapter=story(w)
  if(!chapter)return ''
  const actions=chapter.answers.map((a,i)=>choice(w,chapter,a,i)).join('')
  if(!actions)return ''
  const cast=w.day===1||w.day===3?w.party:chapter.speaker?[chapter.speaker]:w.day===5?w.party.slice(0,1):[]
  const hint=w.day===3?'판매 시 한 명당 생명 에너지 +'+terms.price+'　·　팔린 동료는 결전에서 적으로 돌아옵니다':
    w.day===6&&w.sold.length?'계약서에 남은 이름　'+esc(w.sold.map(b=>b.name).join(' · ')):''
  return `<div class="shade chapter-shade" data-day="${w.day}">
    <section class="modal chapter-card" role="dialog" aria-modal="true" aria-labelledby="chapter-title">
      <small class="chapter-region">${w.day}일차　·　${adventureExpeditions[w.day-1].name}</small>
      <h2 id="chapter-title">${chapter.title}</h2>
      ${cast.length?`<div class="chapter-cast">${cast.map(b=>portrait(w,b)).join('')}</div>`:
        `<div class="chapter-core" style="--remaining:${w.core}%">코어 <b>${w.core}%</b></div>`}
      <p>${esc(chapter.line)}</p>
      ${hint?`<small class="chapter-hint">${hint}</small>`:''}
      <div class="chapter-actions">${actions}</div>
      <div class="chapter-more">
        ${upgradeButton(w)}
        <button data-act="explore"><kbd>Esc</kbd>직접 탐색하기</button>
      </div>
    </section></div>`
}
