import {riftChoice,riftTitle} from './rift.ts'
import { subject, withName } from './korean.ts'
import { bond, type World, type Being } from './engine.ts'
import type { SceneChoice } from './journey.ts'

// One physical trace per region. Its choices are shared by every visit.
const sites=[
  {x:515,y:319,label:'유리 씨앗',line:'흙 속에서 아직 태어나지 않은 빛이 손가락을 감싼다. 어디에 뿌리를 내리고 싶은 걸까?'},
  {x:820,y:637,label:'거꾸로 흐르는 물',line:'물이 위로 흐른다. 그 위로 이름나무에 새긴 글자가 하나씩 떠오른다.'},
  {x:516,y:339,label:riftTitle,line:''},
  {x:236,y:687,label:'잠긴 별자리',line:'두 별이 마주 보자 돌이 갈라진다. 문 너머엔 서로의 손을 놓지 않은 두 사람의 그림자가 남아 있다.'},
  {x:357,y:540,label:'금이 간 알',line:'맥동이 울릴 때마다 껍질 안의 작은 심장도 따라 뛴다.'},
  {x:573,y:693,label:'재 속의 편지',line:'“끝까지 따라간 건 당신의 명령 때문이 아니었어요.” 겉봉에 이름은 없다.'},
]
export function echoSite(w:World){
  return {...sites[w.region-1],available:!w.echoes.includes(w.region)}
}
export function echoChoice(w:World,who?:Being):SceneChoice{
  if(w.region===3)return riftChoice(w,who)
  const site=echoSite(w)
  const name=who?.name??'창조주'
  const personality=who?.dna.personality
  const careful=personality===2
  const brave=personality===0||who?.dna.genes.trait==='fierce'
  const clever=personality===3||who?.dna.genes.talent==='miner'
  const caring=who?.dna.genes.trait==='protective'||personality===1
  const together=who&&bond(who)>=30&&who.trust>=60
  const action=(title:string,note:string,record:string,apply:()=>void)=>({title,note,record:site.label+' · '+record,apply})
  const trust=(n:number)=>{if(who)who.trust=Math.min(100,who.trust+n)}
  const options=[
    action('별의 품으로 돌려보낸다',who?'신뢰 +8 · 결전 시작 충전 +4%':'결전 시작 충전 +4%',name+'의 손에 오래도록 온기가 남았다.',()=>{trust(8);w.resolve+=4}),
    {...action('생명 에너지를 추출한다','LIFE CORE −3% · 생명 에너지 +4','맥동을 손에 담았다. 곁에 핀 꽃이 시들었다.',()=>{w.core-=3;w.ore+=4}),blocked:w.core<3},
  ]
  if(together)options.unshift(action(withName(name)+' 기억을 포갠다','유대 공명 · 결전 시작 충전 +12%',withName(name)+' 같은 꿈을 보았다.',()=>{trust(5);w.resolve+=12}))
  else if(careful)options.unshift(action(subject(name)+' 찾은 틈으로 돌아간다','신중함 · 생명 에너지 +2 · 식량 +2','균열 아래 작은 길이 있었다.',()=>{w.ore+=2;w.food+=2}))
  else if(clever)options.unshift(action(name+'에게 문양 해독을 맡긴다','해독 · 생명 에너지 +3 · 신뢰 +5',subject(name)+' 박자를 거꾸로 짚어 문양을 풀었다.',()=>{w.ore+=3;trust(5)}))
  else if(brave)options.unshift(action(withName(name)+' 맥동의 한가운데로','용기 · 결전 시작 충전 +9% · 생명 에너지 +1',subject(name)+' 처음으로 내 손을 잡고 앞장섰다.',()=>{w.resolve+=9;w.ore++}))
  else if(caring)options.unshift(action(withName(name)+' 함께 감싸 안는다','보호 · 식량 +3 · 모두 신뢰 +5','작은 몸으로 모두의 바람을 막아 냈다.',()=>{w.food+=3;for(const b of w.party)b.trust=Math.min(100,b.trust+5)}))
  return {title:site.label,line:site.line,who,options}
}
export function collectEcho(w:World,who:Being|undefined,index:number){
  if(!w.adventure||w.phase!=='field'||w.echoes.includes(w.region)||who?.sold)return false
  const choice=echoChoice(w,who).options[index]
  if(!choice||choice.blocked||choice.retry)return false
  choice.apply?.()
  w.echoes.push(w.region)
  if(w.region===3&&!w.visiting)w.journal.push('틈에서 찢긴 영수증이 흘러나왔다. “돌려받으러 오면 얼마든지 기다리겠다.”')
  w.journal.push(choice.record)
  if(w.region!==3||index!==0)who?.memories.push({day:w.day,event:'talk',line:choice.record})
  return true
}
