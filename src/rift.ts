import { bond, type Being, type World } from './engine.ts'
import type { Point } from './expeditions.ts'
import type { SceneChoice } from './journey.ts'
import { subject, withName } from './korean.ts'

export const riftTitle='생명의 균열'

// The same volunteer takes a physical position on the field and shares the memory.
// Someone who recently lost a companion will not volunteer until trust recovers.
function holdingBack(b:Being){
  return b.trust<40||b.trust<70&&b.memories.slice(-3).some(m=>m.event==='loss')
}
function partner(w:World,who:Being){
  if(holdingBack(who))return
  const rank=(b:Being)=>bond(who,w.beings.indexOf(b))+Number(b.dna.genes.trait==='protective')*5+b.trust*.1
  return w.party.filter(b=>b!==who&&!holdingBack(b)).sort((a,b)=>rank(b)-rank(a))[0]
}

export function riftGoal(w:World,b:Being,who:Being|undefined,creator:Point,site:Point){
  if(!who||who.sold||b.sold||Math.hypot(site.x-creator.x,site.y-creator.y)>180)return
  const lead=b===who
  if(!lead&&partner(w,who)!==b)return
  const shy=holdingBack(b)
  const bold=b.dna.personality===0||b.dna.genes.trait==='fierce'
  const distance=shy?144:bold?70:96
  return {x:site.x+(lead?-distance:distance),y:site.y+(shy?90:22),behavior:shy?'망설임':lead?'균열 감지':'빛 잇기'}
}

export function riftChoice(w:World,who?:Being):SceneChoice{
  const other=who&&partner(w,who)
  const together=who&&other&&bond(who,w.beings.indexOf(other))>0
  const shy=who&&holdingBack(who)
  const clever=who&&!shy&&(who.dna.personality===3||who.dna.genes.talent==='miner')
  const careful=who&&!shy&&(who.dna.personality===2||who.dna.genes.trait==='protective')
  const gain=together?12:8
  const core=clever?4:6
  const line=!who?'별의 상처가 벌어졌다. 아직 내 손으로 닫을 수 있다.':
    shy?'또 누군가를 잃을까 봐 무서워요. 여기서 지켜볼게요.':
    together?withName(other.name)+' 함께했던 그날처럼, 양쪽에서 붙잡을게요.':
    clever?'틈이 보여요. 저쪽으로 빛을 꺼내면 별이 덜 아플 거예요.':
    careful?'들리세요? 별이 울고 있어요. 제가 감싸 줄게요.':
    '양쪽에서 새어 나오는 빛을 이으면 상처가 닫힐 거예요.'
  const stable=who?(other?withName(who.name)+' '+subject(other.name)+' 양쪽에서 빛을 이었다.':
    withName(who.name)+' 함께 별의 상처를 닫았다.'):'홀로 균열을 닫았다. 손끝에 작은 맥박이 남았다.'
  return {title:riftTitle,line,who,options:[
    {title:'균열을 안정시킨다',note:who?(other?'두 동료 ':'')+'신뢰 +'+gain+' · 유대 +15':'결전 시작 충전 +8%',
      record:stable,apply:()=>{
        if(!who){w.resolve+=8;return}
        for(const b of other?[who,other]:[who]){
          b.trust=Math.min(100,b.trust+gain)
          const friend=b===who?other:who
          b.memories.push({day:w.day,event:'talk',line:stable,shared:true,
            ...(friend?{companion:w.beings.indexOf(friend)}:{})})
        }
      }},
    {title:'생명 에너지를 추출한다',note:'생명 에너지 +8 · 코어 −'+core+'%'+(careful?' · 신뢰 −5':''),
      blocked:w.core<core,record:careful&&who?subject(who.name)+' 빛을 잃은 땅에서 한참 떠나지 못했다.':'별의 맥박이 가늘어졌다.',
      apply:()=>{
        w.core-=core
        w.ore+=8
        if(careful&&who)who.trust=Math.max(0,who.trust-5)
      }},
    {title:'그대로 떠난다',note:'나중에 다시 조사',record:'',retry:true},
  ]}
}
