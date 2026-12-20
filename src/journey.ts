import { bond, stage, type Being, type World } from './engine.ts'
import { appearance, appearanceNames } from './dna-appearance.ts'
import { adventureExpeditions } from './expeditions.ts'

export const growthParty = (w:World) => w.party.slice()
  .sort((a,b)=>stage(a)-stage(b)||a.trust-b.trust)
  .map(b=>w.beings.indexOf(b)).filter((i,n)=>stage(w.beings[i])===3||w.core>=4*(n+1))
  .slice(0,2)

export const melody = (w:World) => w.dna.map(d=>d.affinity)
const forest = ['풀잎','빗방울','별']
const glyphs = ['잎맥','물결','별빛']
const sunFirst = (w:World)=>w.dna[0].trait===0 || w.dna[1].genes.trait==='fierce'

export function guide(w:World, nodes:Set<number>){
  const n=nodes.size
  switch(w.day){
    case 1:return ['첫 샘에서 물을 떠 보세요','이름나무에 세 이름을 새기세요','작은 불씨 곁에 첫 집을 지으세요'][n]
    case 2:return '숲의 노래　'+melody(w).map((v,i)=>i<n?'✓':glyphs[v]).join('  ›  ')
    case 3:return n?'등불을 돌려주고 상인의 제안을 들으세요':'꺼진 등불에 손을 대세요'
    case 4:return n?'비문은 이렇게 끝납니다　“'+(sunFirst(w)?'빛이 먼저였다. 그림자는 나중에 생겼다.':'밤이 먼저였다. 빛은 뒤늦게 닿았다.')+'”':'기억의 비문을 읽으세요'
    case 5:return n?'벼랑길에서 이 별의 마지막 빛을 따라가세요':'둥지를 노리는 두 그림자를 막으세요'
    default:return n?'심판의 문에 손을 얹으세요':'모닥불 앞에서 밤을 맞으세요'
  }
}

type Option={title:string;note:string;record:string;apply?:()=>void;blocked?:boolean;retry?:boolean}
export type SceneChoice={title:string;line:string;who?:Being;options:Option[]}

// Choices are derived from the saved world and visited landmarks. Opening a
// conversation never spends energy, trains a companion or reveals a solution.
export function conversation(w:World,nodes:Set<number>,index:number,who?:Being):SceneChoice{
  const n=nodes.size
  const name=who?.name??'창조주'
  const speaker=who&&appearanceNames.species[appearance(who.dna).species]
  const trust=(amount:number)=>{
    if(who)who.trust=Math.max(0,Math.min(100,who.trust+amount))
  }
  const again=(line:string):SceneChoice=>({title:'희미한 울림',line,who,options:[
    {title:'다시 살핀다',note:'기억은 그대로 남습니다',record:'',retry:true},
  ]})
  const single=(title:string,line:string,answer:string,record:string):SceneChoice=>({
    title,line,who,options:[{title:answer,note:'기억에 새긴다',record}],
  })
  if(w.day!==2&&w.day!==4&&index!==n)return again(guide(w,nodes))
  switch(w.day){
    case 1:{
      if(!n)return {title:'처음 비친 얼굴',who,line:'샘 속에 저와 똑같은 빛이 있어요. 저 아이도 혼자일까요?',options:[
        {title:'물에 손을 담그고 함께 인사한다',note:name+' 신뢰 +8',record:name+'과 물속의 우리에게 인사했다.',apply:()=>trust(8)},
        {title:'조용히 기다려 본다',note:'스스로 발견할 기회 · 광석 +2',record:name+'이 물결이 멎을 때까지 기다려 샘 밑의 돌을 찾았다.',apply:()=>{w.ore+=2;trust(who?.dna.personality===3?12:3)}},
      ]}
      if(n===1)return single('이름나무',w.beings.map(b=>b.name).join(', ')+'. 바람이 우리 이름을 이렇게나 잘 부르는데, 당신은 뭐라고 불러요?',
        '“아직 이름이 없어. 같이 찾아 줄래?”','나무껍질에 세 이름과 빈칸 하나를 남겼다.')
      return single('우리가 돌아올 곳','불을 꺼도 될까요? 어두워지면 누가 제일 먼저 빛날지 궁금해요.','불을 덮고 세 빛을 헤아린다','첫 집의 지붕은 유난히 별이 많았다.')
    }
    case 2:{
      const order=melody(w)
      if(index!==order[n])return again('돌이 침묵한다. '+(who?.dna.personality===3?'“다음은 '+forest[order[n]]+' 소리예요. 제가 들었어요!”':'잎이 떨리면 그 위에 빗방울이 맺히고, 밤에는 별이 비친다. 돌의 무늬를 읽어 보자.'))
      const note=forest[index]
      if(n===2)return single('숲이 기억한 세 박자','제 목소리가 조금 낮아졌어요. 내일도 제가 저일까요?','“그럼. 네가 들려준 노래를 내가 기억할게.”','숲과 함께 '+order.map(i=>forest[i]).join(' · ')+'의 노래를 완성했다.')
      return {title:note+'의 음',who,line:['엎드려 보세요. 흙 밑에서 심장이 뛰어요.','작은 빗방울 하나에도 하늘이 있어요.','빛은 사라진 뒤에도 한동안 눈에 남아요.'][index],options:[
        {title:name+'에게 화음을 맡긴다',note:speaker+' · 신뢰 +6',record:name+'과 '+note+' 소리를 흉내 냈다.',apply:()=>trust(6)},
        {title:'돌이 품은 광석을 꺼낸다',note:'광석 +3 · 신뢰 −4',record:'광석을 꺼내자 '+note+' 소리가 멎었다.',apply:()=>{w.ore+=3;trust(-4)}},
      ]}
    }
    case 3:{
      if(!n)return single('등불 아래의 장부','우리 이름이 벌써 적혀 있어요. 숫자도요. 왜 다 똑같이 열여섯일까요?','등불에 장부의 뒷면을 비춘다','장부에는 별에서 꺼낸 빛은 두 번 쓸 수 없다고 쓰여 있었다.')
      return {title:'등불을 빌려 준 남자',line:'“작은 것들을 품고 가느라 밤마다 별을 깎아 먹는군. 내가 맡아 주지. 자네가 살아남을 무기도 마련해 주겠네.”',options:[
        {title:'“아이들 앞에서 얘기해.”',note:'거래 여부는 직접 결정합니다',record:'상인은 아이들의 이름 대신 값을 불렀다.'},
      ]}
    }
    case 4:{
      if(!n){
        if(index!==0)return again('돌의 안쪽에서 톱니가 헛돈다. 먼저 비문을 읽어야 한다.')
        const skilled=who&&(who.dna.genes.talent==='miner'||who.dna.personality===3||appearance(who.dna).element==='stone')
        return {title:'먼저 살았던 이들',who,line:(w.sold.length?w.sold.map(b=>b.name).join(', ')+'의 이름 위로 사슬 자국이 겹친다. ':'')+'“우리는 모든 생명을 살리려 했다. 마침내 아무도 죽을 수 없게 되었다.”',options:[
          {title:'비문의 뒷줄을 해독한다',note:'두 문을 순서대로 연다',record:'선대 창조주는 죽음과 함께 자유까지 봉인했다.'},
          ...(skilled?[{title:name+'이 찾아낸 샛길로 간다',note:'재능으로 첫 봉인 해제 · 신뢰 +8',record:name+'이 돌 틈에서 낡은 열쇠를 꺼냈다.',apply:()=>{nodes.add(sunFirst(w)?2:1);trust(8)}}]:[]),
          {title:'별의 열로 첫 자물쇠를 녹인다',note:'LIFE CORE −5%',record:'자물쇠를 녹이자 산등성이의 나무가 말라 갔다.',blocked:w.core<5,apply:()=>{w.core-=5;nodes.add(sunFirst(w)?2:1)}},
        ]}
      }
      if(index!==((n===1)===sunFirst(w)?2:1))return again('문이 닫힌다. 무늬 둘 중 먼저 태어난 것을 깨워야 한다.')
      return {title:index===1?'그림자의 기록':'태양의 기록',line:n===1?'“두려워서 가두었다. 사라지지 않았으면 해서.”':'수많은 빛의 이름 아래, 등불을 든 상인의 서명이 보인다.',options:[
        {title:n===1?'기록을 따라간다':'서명을 베껴 둔다',note:'봉인 해제',record:n===1?'두려움도 사랑의 얼굴을 하고 있었다.':'상인은 이 별에 먼저 온 창조주였다.'},
      ]}
    }
    case 5:{
      if(n)return {title:'마지막 낮',line:'수평선이 무너진다. 별의 심장이 다시 뛰려면 남은 에너지가 전부 필요하다. 새 생명이 태어날 몫은 없다.',options:[
        {title:'마지막 빛을 따라 걷는다',note:'별의 심장으로',record:'다시 피어나지 못할 들판을 기억했다.'},
      ]}
      const helps=who&&who.trust>=58&&(who.dna.genes.trait==='protective'||who.dna.personality===1||bond(who)>=30)
      return {title:'날지 못하는 새',who,line:who?(helps?'제가 바위를 붙잡을게요. 얼른 꺼내 주세요!':'무서워요. 저도 놓고 가버릴까 봐. 저기까진 못 가겠어요.'):'둥지 밑에서 심장이 하나 더 뛴다. 함께 바위를 들어 줄 이가 없다.',options:[
        {title:'별빛을 나눠 둥지를 띄운다',note:'LIFE CORE −10% · 모두 신뢰 +10',record:'날개가 마를 때까지 작은 새를 품었다.',blocked:w.core<10,apply:()=>{w.core-=10;for(const b of w.party)b.trust=Math.min(100,b.trust+10)}},
        ...(helps?[{title:name+'의 도움을 받아 구조한다',note:'에너지 보존 · 신뢰 +12',record:name+'이 처음으로 내게 지시했다. 새를 살리기 위해.',apply:()=>trust(12)}]:[]),
        {title:'둥지를 지나 무너진 보급로로 간다',note:'광석 +5 · 신뢰 −8',record:'뒤돌아보지 않았다. 새의 울음도 멎었다.',apply:()=>{w.ore+=5;trust(-8)}},
      ]}
    }
    default:{
      if(!n)return {title:'빈칸 하나',who,line:who?(w.sold.length?'빈자리에 그 애들 몫도 남겨 둘까요? 돌아올 때 길을 잃지 않게.':'처음 나무에 남긴 빈칸, 그냥 비워 둘래요. 그 자리에 매일 다른 말을 써도 되잖아요.'):'불 옆에 세 자리를 비운다. 내가 부른다면 그 애들은 고개를 돌릴까?',options:[
        {title:'마지막 불씨를 가슴에 넣는다',note:'LIFE CORE −8% · 공명 각성',blocked:w.core<8,record:'마지막 불씨가 심장 옆에서 뛰었다.',apply:()=>{w.core-=8;w.awakened=true}},
        {title:'함께 보낸 날들을 되짚는다',note:'식량 +4 · 남은 빛을 성장에 사용 가능',record:'처음 쓴 세 이름을 한 글자씩 다시 읽었다.',apply:()=>{w.food+=4;trust(8)}},
      ]}
      return {title:'심판의 문',line:w.sold.length?'문 안쪽에서 익숙한 목소리가 들린다. “당신이 부르는 게 제 이름이 맞나요?”':'세 목소리가 한 박자씩 어긋나며 노래한다. 낯익은 숲의 선율이다.',options:[
        {title:'문 앞에서 새벽을 기다린다',note:'최종 성장과 장비 강화',record:'이름나무의 빈칸을 생각하며 문 앞에 섰다.'},
      ]}
    }
  }
}

export function resolveChoice(w:World,nodes:Set<number>,index:number,who:Being|undefined,option:number){
  const room=adventureExpeditions[w.day-1]?.rooms[0]
  if(w.phase!=='field'||!room?.nodes[index]||nodes.has(index)||who?.sold)return false
  const answer=conversation(w,nodes,index,who).options[option]
  if(!answer||answer.blocked||answer.retry)return false
  answer.apply?.()
  nodes.add(index)
  w.journal.push(answer.record)
  if(who)who.memories.push({day:w.day,event:'talk',line:answer.record})
  return true
}

// A companion may seek out the Creator at the end of a day. These scenes are
// optional. Their effects belong to lived experience and never alter DNA.
export function fireside(w:World):SceneChoice {
  const waiting=w.party.slice().sort((a,b)=>a.trust-b.trust||a.xp-b.xp)
  const who=waiting[0]
  const second=waiting[1]
  if(!who){
    const name=w.beings[(w.day-4)%3].name
    return {title:'전하지 못한 말',line:[
      '짐을 풀다 작은 돌을 발견했다. '+name+'이 내 눈동자와 같은 색이라며 주워 온 돌이다.',
      '그 애가 나를 부르는 꿈을 꿨다. 눈을 뜨니 나도 모르게 '+name+'의 이름을 부르고 있었다.',
      '처음 샘에 비친 얼굴은 넷이었다. 마지막 불씨가 꺼지기 전에 한 번만 더 물을 들여다본다.',
    ][w.day-4],options:[
      {title:'이름을 기억하며 빵을 묻는다',note:'식량 −2 · 결전 시작 에너지 +10',blocked:w.food<2,record:name+'의 몫을 땅에 묻었다.',apply:()=>{w.food-=2;w.resolve+=10}},
      {title:'돌아올 길에 표식을 남긴다',note:'새벽의 돌 · 광석 +1',record:name+'이 알아볼 만한 모양으로 돌을 쌓았다.',apply:()=>{w.ore++}},
    ]}
  }
  const name=who.name
  const line=[
    ['다음엔 제가 먼저 나가 볼게요. 넘어지면 웃지 마세요.','우리 불빛에 벌레들이 몰려와요. 오늘은 조금 나눠 줘도 될까요?','잘 때 눈을 감으면요, 제가 사라지는 건 아니죠?','왜 이름은 다 다른데 우릴 부를 때는 늘 “얘들아”예요?','…불이 꺼질 때까지만 옆에 있어도 돼요?'][who.dna.personality],
    second?second.name+'의 노래는 끝까지 들어 줬잖아요. 제 것도 아직 한 소절 남았는데.':'숲에선 혼자 불러도 누군가 따라 불러 줬어요.',
    '상인이 저더러 가방에 들어가 보래요. 거기선 별이 안 보이는데.',
    w.sold.length?'어제는 '+w.sold[0].name+'이 맨 뒤에서 걸었는데, 오늘은 자꾸 뒤를 보게 돼요.':'저 문을 잠근 사람도 처음엔 우리처럼 모닥불을 피웠겠죠?',
    '제가 부서져도 별의 힘으로 다시 만들 수 있어요? 그때도 그게 저일까요?',
    '내일은 제가 지켜 줄게요. 그러니까 오늘만은 제 이름을 한 번 더 불러 주세요.',
  ][w.day-1]
  const worry=w.sold.length>0&&who.trust<50
  return {title:'둘만의 시간',who,line,options:[
    {title:'“'+name+', 네 이야기를 더 듣고 싶어.”',note:'식량 −2 · 신뢰 +12',blocked:w.food<2,
      record:name+'과 마지막 빵 조각까지 반으로 나눴다.',apply:()=>{w.food-=2;who.trust=Math.min(100,who.trust+12)}},
    {title:second?'다른 동료도 불러 함께 듣는다':'함께 별을 세며 밤을 지킨다',note:worry?'불안한 마음 · 신뢰 +2':'남은 동료 신뢰 +5',
      record:name+'이 불가의 침묵을 깨고 이야기를 시작했다.',apply:()=>{for(const b of w.party)b.trust=Math.min(100,b.trust+(worry?2:5))}},
    {title:'“내일을 위해 경계를 서 줄래?”',note:worry?'경계 거절 · 신뢰 −3':'결전 시작 에너지 +10 · 신뢰 −3',
      record:name+(worry?'이 처음으로 명령을 거절했다.':'이 첫 새벽별이 뜰 때까지 망을 봤다.'),apply:()=>{if(!worry)w.resolve+=10;who.trust=Math.max(0,who.trust-3)}},
  ]}
}

export function shareFire(w:World,option:number){
  if(w.phase!=='field'||w.fireDay===w.day)return
  const scene=fireside(w)
  const answer=scene.options[option]
  if(!answer||answer.blocked)return
  answer.apply?.()
  w.fireDay=w.day
  w.journal.push(answer.record)
  scene.who?.memories.push({day:w.day,event:'talk',line:answer.record})
}
