import { ActionRun, type Event } from './action.ts'
import { World } from './engine.ts'

// Keep the actual checkpoint and the entire simulation (including allies'
// cooldowns, positions and memories) untouched while practising.
export class Lesson {
  run:ActionRun
  origin:{x:number,y:number}
  moved=false
  attacked=false
  dodged=false
  cast=false
  helped=false

  readonly field:ActionRun
  constructor(field:ActionRun, emit:(e:Event)=>void){
    this.field=field
    const copy=World.restore(structuredClone(field.world.snapshot()))
    copy.fieldSave=undefined
    copy.expeditionLife=undefined
    this.run=new ActionRun(copy,emit,true)
    this.origin={x:this.run.active.x,y:this.run.active.y}
  }
  update(){
    const a=this.run.active
    if(!this.moved&&Math.hypot(a.x-this.origin.x,a.y-this.origin.y)>75){
      this.moved=true
      this.run.spawnPractice()
    }
    if(!this.moved)return
    this.attacked ||= a.cooldown>0
    if(!this.dodged&&a.dash>0&&!this.cast)this.run.spawnPractice()
    this.dodged ||= a.dash>0
    this.cast ||= a.skills.q>0
    this.helped ||= a.skills.dna>0
  }
  get done(){return this.attacked&&this.dodged&&this.cast&&this.helped&&!this.run.enemiesLeft}
  get hint(){
    const keys=this.run.world.wasd
    if(!this.moved)return [1,'앞으로 걸어 보세요',keys?'WASD로 이동':'바닥을 클릭해 이동하세요']
    if(!this.attacked)return [2,'기본 공격',this.run.enemiesLeft?'적을 클릭해 추적 · 멈추면 자동 연격':'동료가 먼저 막았어요 · ' + (keys?'J':'Q') + '로 검 휘두르기']
    if(!this.dodged)return [3,'회피로 거리 벌리기',keys?'이동 방향으로 Space':'피할 곳을 가리키고 Space']
    if(!this.cast)return [4,'빛살 돌진',keys?'그림자를 향해 Q':'W로 돌진 · 재사용 3초']
    if(!this.helped)return [5,'동료에게 도움 청하기','1 · 2 · 3 중 한 명을 선택하고 '+(keys?'K':'E')+'로 동료 기술 · 재사용 5초']
    return this.done?[6,'호흡이 맞았어요','F로 본편에 돌아가기']:[5,'그림자를 막아 주세요','가까이에서 좌클릭 · 동료가 함께 싸웁니다']
  }
}
