import { subject, withName } from './korean.ts'
import { bond, stage, type Being, type World } from './engine.ts'
import { appearance, appearanceNames } from './dna-appearance.ts'
import { adventureExpeditions } from './expeditions.ts'

export const growthParty = (w:World) => w.party.slice()
  .sort((a,b)=>stage(a)-stage(b)||a.trust-b.trust)
  .map(b=>w.beings.indexOf(b)).filter((i,n)=>stage(w.beings[i])===3||w.core>=4*(n+1))
  .slice(0,2)

export const melody = (w:World) => w.dna.map(d=>d.affinity)
const forest = ['풀잎','빗방울','별']
const sunFirst = (w:World)=>w.dna[0].trait===0 || w.dna[1].genes.trait==='fierce'

// Only story gates end a day. Additional landmarks stay open until resting.
export function canCamp(w:World,nodes:Set<number>){
  if(w.visiting||w.phase!=='field')return false
  switch(w.day){
    case 1:return nodes.size>=1
    case 2:return nodes.size===3
    case 3:return nodes.has(1)
    case 4:return nodes.has(1)&&nodes.has(2)
    case 5:return nodes.size>0
    case 6:return nodes.has(1)
    default:return false
  }
}

export function guide(w:World,nodes:Set<number>){
  if(w.visiting)return w.echoes.includes(w.region)?'이곳의 기억을 되찾았습니다　·　M으로 귀환':'남겨진 흔적을 찾아보세요　·　M으로 귀환'
  const n=nodes.size
  if(w.day===1&&n===1)return 'T 야영　·　'+(nodes.has(1)?'다른 흔적':'이름나무')+'도 살펴볼 수 있어요'
  if(canCamp(w,nodes))return 'T 야영　·　더 둘러봐도 좋아요'
  switch(w.day){
    case 1:return '빛나는 곳 한 군데 조사하기'
    case 2:return '숲의 노래　'+melody(w).map((v,i)=>i<n?'✓':forest[v]).join('  ›  ')
    case 3:return n?'여행 상인에게 가세요':'여행 상인을 찾으세요　·　균열은 선택'
    case 4:return n===2?(nodes.has(1)?'태양 문을 열어 봉인을 푸세요':'그림자 문을 열어 봉인을 푸세요'):nodes.has(0)?'비문은 이렇게 끝납니다　“'+(sunFirst(w)?'빛이 먼저였다. 그림자는 나중에 생겼다.':'밤이 먼저였다. 빛은 뒤늦게 닿았다.')+'”':n?'나머지 문을 열거나 비문을 해독하세요':'비문을 읽거나 두 문을 직접 여세요'
    case 5:return '둥지를 지키거나 벼랑길로 우회하세요'
    default:return n?'심판의 문에 손을 얹으세요':'심판의 문을 여세요　·　모닥불 각성은 선택'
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
  if(w.visiting||nodes.has(index))return again('이미 살펴본 자리입니다.')
  switch(w.day){
    case 1:{
      if(index===0)return {title:'처음 비친 얼굴',who,line:'샘 속에 저와 똑같은 빛이 있어요. 저 아이도 혼자일까요?',options:[
        {title:'물에 손을 담그고 함께 인사한다',note:name+' 신뢰 +8',record:withName(name)+' 물속의 우리에게 인사했다.',apply:()=>trust(8)},
        {title:'조용히 기다려 본다',note:'스스로 발견할 기회 · 생명 에너지 +2',record:subject(name)+' 물결이 멎을 때까지 기다려 샘 밑의 돌을 찾았다.',apply:()=>{w.ore+=2;trust(who?.dna.personality===3?12:3)}},
      ]}
      if(index===1)return single('이름나무',w.beings.map(b=>b.name).join(', ')+'. 우리는 당신을 뭐라고 부를까요?',
        '“아직 이름이 없어. 같이 찾아 줄래?”','나무껍질에 세 이름과 빈칸 하나를 남겼다.')
      return single('우리가 돌아올 곳','불을 꺼도 될까요? 어두워지면 누가 제일 먼저 빛날지 궁금해요.','불을 덮고 세 빛을 헤아린다','첫 집의 지붕은 유난히 별이 많았다.')
    }
    case 2:{
      const order=melody(w)
      const singer=who&&(who.dna.personality===3||who.dna.genes.gift||bond(who)>=15)
      const harmony:Option={
        title:singer?name+'의 화음으로 숲을 깨운다':'숲의 새들에게 빵을 나눈다',
        note:singer?'합주 · 한 번에 완성 · 신뢰 +6':'식량 −2 · 한 번에 완성',
        record:singer?subject(name)+' 내 목소리 위에 새로운 선율을 얹었다.':'새들이 물과 잎과 별의 화음을 완성했다.',
        apply:()=>{if(singer)trust(6);else w.food-=2;order.forEach(v=>nodes.add(v))},
      }
      if(index!==order[n]){
        const retry=again('다음은 '+forest[order[n]]+' 소리다. 함께 부르면 어떨까?')
        if(singer||w.food>=2)retry.options.push(harmony)
        return retry
      }
      const note=forest[index]
      if(n===2)return single('숲이 기억한 세 박자','제 목소리가 조금 낮아졌어요. 내일도 제가 저일까요?','“그럼. 네가 들려준 노래를 내가 기억할게.”','숲과 함께 '+order.map(i=>forest[i]).join(' · ')+'의 노래를 완성했다.')
      return {title:note+'의 음',who,line:['엎드려 보세요. 흙 밑에서 심장이 뛰어요.','작은 빗방울 하나에도 하늘이 있어요.','빛은 사라진 뒤에도 한동안 눈에 남아요.'][index],options:[
        {title:name+'에게 화음을 맡긴다',note:speaker+' · 신뢰 +6',record:withName(name)+' '+note+' 소리를 흉내 냈다.',apply:()=>trust(6)},
        {title:'돌의 생명 에너지를 거둔다',note:'생명 에너지 +3 · 신뢰 −4',record:'빛을 거두자 '+note+' 소리가 멎었다.',apply:()=>{w.ore+=3;trust(-4)}},
        ...(singer||w.food>=2?[harmony]:[]),
      ]}
    }
    case 3:{
      if(index===0&&w.echoes.includes(3))return {title:'두 개의 인장',line:'영수증을 장부에 대니 왕좌의 문장이 떠오른다. “생명의 수집가.”',options:[
        {title:'두 인장을 겹쳐 본다',note:'숨은 기억 · 결전 시작 충전 +10%',record:'상인의 인장과 왕좌의 문장은 같은 흠집까지 닮았다.',apply:()=>{w.merchantSeal=true;w.resolve+=10}},
        {title:'장부를 덮는다',note:'동료 신뢰 +4',record:'아이들에게 장부를 보여 주지 않았다.',apply:()=>{for(const b of w.party)b.trust=Math.min(100,b.trust+4)}},
      ]}
      if(index===0)return {title:'등불 아래의 장부',who,line:'우리 이름이 벌써 적혀 있어요. 숫자도요. 왜 다 똑같이 열여섯일까요?',options:[
        {title:'등불로 장부의 뒷면을 비춘다',note:'결전 시작 충전 +6%',record:'등불 아래서 읽은 문장. “별에서 꺼낸 빛은 두 번 쓸 수 없다.”',apply:()=>{w.resolve+=6}},
        {title:'장부에서 이름을 지우려 해 본다',note:'모두 신뢰 +4',record:'잉크는 지워지지 않았다. 세 아이가 내 손에 묻은 검댕을 닦아 주었다.',apply:()=>{for(const child of w.party)child.trust=Math.min(100,child.trust+4)}},
      ]}
      return {title:'등불을 빌려 준 남자',line:w.merchantSeal?'“수집가라니. 그 이름으로 날 부른 건 자네가 두 번째야. 첫 번째는 이 별이었지.”':'“밤마다 별을 깎아 아이들을 키우는군. 내게 맡겨. 자네가 살아남을 힘을 주지.”',options:[
        {title:'“아이들 앞에서 얘기해.”',note:'거래 여부는 직접 결정합니다',record:'상인은 아이들의 이름 대신 값을 불렀다.'},
      ]}
    }
    case 4:{
      if(index===0){
        if(n)return single('뒤늦게 읽은 비문','“죽음을 막았지만 삶도 멈췄다.” 비문의 뒷면에 상인의 문장이 새겨져 있다.','첫 봉인의 위치를 기억한다','두 문은 하나의 자물쇠였다.')
        const skilled=who&&(who.dna.genes.talent==='miner'||who.dna.personality===3||appearance(who.dna).element==='stone')
        return {title:'먼저 살았던 이들',who,line:(w.sold.length?w.sold.map(b=>b.name).join(', ')+'의 이름 위로 사슬 자국이 겹친다. ':'')+'“우리는 모든 생명을 살리려 했다. 마침내 아무도 죽을 수 없게 되었다.”',options:[
          {title:'비문의 뒷줄을 해독한다',note:'두 문을 순서대로 연다',record:'선대 창조주는 죽음과 함께 자유까지 봉인했다.'},
          {title:skilled?subject(name)+' 발견한 열쇠를 쓴다':'비문에 내 기억을 새긴다',note:skilled?'두 문 해제 · 신뢰 +8':'두 문 해제 · 결전 시작 충전 −10%',record:skilled?subject(name)+' 돌 틈에 숨은 열쇠로 두 문을 열었다.':'첫 기억의 온기를 비문에 남겼다.',apply:()=>{nodes.add(1);nodes.add(2);if(skilled)trust(8);else w.resolve=Math.max(-20,w.resolve-10)}},
          {title:'별의 열로 첫 자물쇠를 녹인다',note:'코어 −5%',record:'자물쇠를 녹이자 산등성이의 나무가 말라 갔다.',blocked:w.core<5,apply:()=>{w.core-=5;nodes.add(sunFirst(w)?2:1)}},
        ]}
      }
      if(!nodes.has(0)||index!==((n===1)===sunFirst(w)?2:1)){
        const scout=who&&(who.dna.personality===2||who.dna.personality===3||who.dna.genes.talent==='miner')
        return {title:index===1?'그림자 문':'태양 문',who,line:index===1?'그림자 속에서 낮은 목소리가 흘러나온다. “내가 너를 놓아주면 혼자가 되잖아.”':'햇살을 등진 창조주의 손에 상인의 등불이 들려 있다. 문에 난 손자국이 아직 따뜻하다.',options:[
          ...(scout?[{title:withName(name)+' 함께 숨은 쇠핀을 누른다',note:'관찰 · 신뢰 +6',record:subject(name)+(index===1?' 그림자 속에 숨은 쇠핀을 뽑았다.':' 햇살에 비친 작은 홈을 찾아냈다.'),apply:()=>trust(6)}]:[]),
          {title:'손자국에 기억을 흘려보낸다',note:'결전 시작 충전 −5%',record:index===1?'그림자 문 뒤에서 상인의 첫 이름을 들었다.':'태양 문에는 상인이 창조주였던 시절의 얼굴이 새겨져 있었다.',apply:()=>{w.resolve=Math.max(-20,w.resolve-5)}},
          {title:'다른 길을 찾는다',note:'문을 그대로 둔다',record:'',retry:true},
        ]}
      }
      return {title:index===1?'그림자의 기록':'태양의 기록',line:n===1?'“두려워서 가두었다. 사라지지 않았으면 해서.”':'수많은 빛의 이름 아래, 등불을 든 상인의 서명이 보인다.',options:[
        {title:n===1?'기록을 따라간다':'서명을 베껴 둔다',note:'봉인 해제',record:n===1?'두려움도 사랑의 얼굴을 하고 있었다.':'상인은 이 별에 먼저 온 창조주였다.'},
      ]}
    }
    case 5:{
      if(index===1)return {title:'마지막 낮',line:'수평선이 무너진다. 이 별을 살리려면 남은 빛을 모두 돌려줘야 한다.',options:[
        {title:'마지막 빛을 따라 걷는다',note:'별의 심장으로',record:'다시 피어나지 못할 들판을 기억했다.'},
      ]}
      const helps=who&&who.trust>=58&&(who.dna.genes.trait==='protective'||who.dna.personality===1||bond(who)>=30)
      return {title:'날지 못하는 새',who,line:who?(helps?'제가 바위를 붙잡을게요. 얼른 꺼내 주세요!':'무서워요. 저도 놓고 가버릴까 봐. 저기까진 못 가겠어요.'):'둥지 밑에서 심장이 하나 더 뛴다. 함께 바위를 들어 줄 이가 없다.',options:[
        {title:'별빛을 나눠 둥지를 띄운다',note:'코어 −10% · 모두 신뢰 +10',record:'날개가 마를 때까지 작은 새를 품었다.',blocked:w.core<10,apply:()=>{w.core-=10;for(const b of w.party)b.trust=Math.min(100,b.trust+10)}},
        ...(helps?[{title:name+'의 도움을 받아 구조한다',note:'코어 보존 · 신뢰 +12',record:subject(name)+' 처음으로 내게 지시했다. 새를 살리기 위해.',apply:()=>trust(12)}]:[]),
        {title:'둥지를 지나 무너진 보급로로 간다',note:'생명 에너지 +5 · 신뢰 −8',record:'뒤돌아보지 않았다. 새의 울음도 멎었다.',apply:()=>{w.ore+=5;trust(-8)}},
      ]}
    }
    default:{
      if(index===0)return {title:'빈칸 하나',who,line:who?(w.sold.length?'빈자리에 그 애들 몫도 남겨 둘까요? 돌아올 때 길을 잃지 않게.':'처음 나무에 남긴 빈칸, 그냥 비워 둘래요. 그 자리에 매일 다른 말을 써도 되잖아요.'):'불 옆에 세 자리를 비운다. 내가 부른다면 그 애들은 고개를 돌릴까?',options:[
        {title:'마지막 불씨를 가슴에 넣는다',note:'코어 −8% · 공명 각성',blocked:w.core<8,record:'마지막 불씨가 심장 옆에서 뛰었다.',apply:()=>{w.core-=8;w.awakened=true}},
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
  if(w.visiting||w.phase!=='field'||!room?.nodes[index]||nodes.has(index)||who?.sold)return false
  const answer=conversation(w,nodes,index,who).options[option]
  if(!answer||answer.blocked||answer.retry)return false
  answer.apply?.()
  if(!w.discoveries.includes(w.day))w.discoveries.push(w.day)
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
      '짐을 풀다 작은 돌을 발견했다. '+subject(name)+' 내 눈동자와 같은 색이라며 주워 온 돌이다.',
      '그 애가 나를 부르는 꿈을 꿨다. 눈을 뜨니 나도 모르게 '+name+'의 이름을 부르고 있었다.',
      '처음 샘에 비친 얼굴은 넷이었다. 마지막 불씨가 꺼지기 전에 한 번만 더 물을 들여다본다.',
    ][w.day-4],options:[
      {title:'이름을 기억하며 빵을 묻는다',note:'식량 −2 · 결전 시작 충전 +10%',blocked:w.food<2,record:name+'의 몫을 땅에 묻었다.',apply:()=>{w.food-=2;w.resolve+=10}},
      {title:'돌아올 길에 표식을 남긴다',note:'새벽의 돌 · 생명 에너지 +1',record:subject(name)+' 알아볼 만한 모양으로 돌을 쌓았다.',apply:()=>{w.ore++}},
    ]}
  }
  const name=who.name
  const line=[
    ['제가 앞장설게요. 넘어져도 웃지 마세요.','우리 불빛에 벌레들이 몰려와요. 오늘은 조금 나눠 줘도 될까요?','잘 때 눈을 감으면요, 제가 사라지는 건 아니죠?','왜 이름은 다 다른데 우릴 부를 때는 늘 “얘들아”예요?','…불이 꺼질 때까지만 옆에 있어도 돼요?'][who.dna.personality],
    second?second.name+'의 노래는 끝까지 들어 줬잖아요. 제 것도 아직 한 소절 남았는데.':'숲에선 혼자 불러도 누군가 따라 불러 줬어요.',
    '상인이 저더러 가방에 들어가 보래요. 거기선 별이 안 보이는데.',
    w.sold.length?'어제는 '+subject(w.sold[0].name)+' 맨 뒤에서 걸었는데, 오늘은 자꾸 뒤를 보게 돼요.':'저 문을 잠근 사람도 처음엔 우리처럼 모닥불을 피웠겠죠?',
    '제가 부서져도 별의 힘으로 다시 만들 수 있어요? 그때도 그게 저일까요?',
    '내일은 제가 지켜 줄게요. 그러니까 오늘만은 제 이름을 한 번 더 불러 주세요.',
  ][w.day-1]
  const worry=w.sold.length>0&&who.trust<50
  return {title:'둘만의 시간',who,line,options:[
    {title:'“'+name+', 네 이야기를 더 듣고 싶어.”',note:'식량 −2 · 신뢰 +12',blocked:w.food<2,
      record:withName(name)+' 마지막 빵 조각까지 반으로 나눴다.',apply:()=>{w.food-=2;who.trust=Math.min(100,who.trust+12)}},
    {title:second?'다른 동료도 불러 함께 듣는다':'함께 별을 세며 밤을 지킨다',note:worry?'불안한 마음 · 신뢰 +2':'남은 동료 신뢰 +5',
      record:subject(name)+' 불가의 침묵을 깨고 이야기를 시작했다.',apply:()=>{for(const b of w.party)b.trust=Math.min(100,b.trust+(worry?2:5))}},
    {title:'“내일을 위해 경계를 서 줄래?”',note:worry?'경계 거절 · 신뢰 −3':'결전 시작 충전 +10% · 신뢰 −3',
      record:subject(name)+(worry?' 처음으로 명령을 거절했다.':' 첫 새벽별이 뜰 때까지 망을 봤다.'),apply:()=>{if(!worry)w.resolve+=10;who.trust=Math.max(0,who.trust-3)}},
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
