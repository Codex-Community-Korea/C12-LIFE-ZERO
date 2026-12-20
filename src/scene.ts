import { Scene, type GameObjects } from 'phaser'
import { type World, type Being, stage, randomStream } from './engine.ts'
import { lineages, pictures } from './assets.ts'
import { growthFrames } from './art/growth.ts'
import { canvas, ellipse, glow, path, star } from './art/paint.ts'
import { halo } from './art/figures.ts'
import { appearance } from './dna-appearance.ts'
import { dnaPortrait } from './dna-portrait.ts'
import { ActionStage } from './action-stage.ts'
import { type ActionRun, type Event as ActionEvent } from './action.ts'

const W=1600, H=900
const motion = matchMedia('(prefers-reduced-motion: reduce)')
type Sprite = GameObjects.Image

export class Vista extends Scene {
  private art:(Sprite|GameObjects.Rectangle)[]=[]
  private actionStage?:ActionStage
  private actionRun?:ActionRun
  private actionTime?:number
  actionTick?: (delta:number)=>void
  private actors=new Map<Being,Sprite>()
  private boss?:Sprite
  private sky?:Sprite
  private lighting?:Sprite
  private motes:Sprite[]=[]
  private phase?:World['phase']
  private sceneVersion=0
  private reduced=false
  private urls=new Map<string,string>()
  private geneTextures=new Set<string>()
  private geneSeed?:number
  private lastSale=0
  private readonly onReady:()=>void
  constructor(ready:()=>void) {
    super('Vista')
    this.onReady=ready
  }
  preload(){
    for (const [key,item] of Object.entries(pictures)) {
      if (!item.url) continue
      if(!this.urls.has(item.url)) {
        this.urls.set(item.url,key)
        this.load.image(key,item.url)
      }
    }
  }
  create(){
    for(const id of lineages)if(this.textures.exists(id))growthFrames(this.textures.get(id))
    const spark=canvas(60,60)
    glow(spark,30,30,30,'#ffbe528c')
    star(spark,30,30,13,'#fff8cd')
    ellipse(spark,30,30,3,3,'#fffceb')
    this.textures.addCanvas('spark',spark.canvas)
    for(const [key,color] of [['birth-wheel','#94fff2'],['contract-wheel','#ff8875']]){
      const c=canvas(512,512)
      glow(c,256,256,252,color+'43')
      halo(c,256,256,221,color+'c2')
      c.translate(256,256)
      for(let i=0;i<12;i++){
        c.rotate(Math.PI/6)
        path(c,'M0 -204L8 -177 0 -154 -8 -177Z','#2c223b',color,1.8)
        star(c,0,-181,9,'#fff2cb')
        path(c,'M0 -161Q0 -128 80 -139',undefined,color+'bf',1.2)
        if(i%2===0)path(c,'M0 -212L184 106',undefined,'#ffe1a484',1.6)
      }
      this.textures.addCanvas(key,c.canvas)
    }
    for(const [key,color] of Object.entries({sun:'#ffe3a1',moon:'#93b5ff',ash:'#ff996e',ring:'#b3f9ff',gift:'#8ff7c4'})){
      const light=canvas(320,320)
      glow(light,160,160,160,color+'a0')
      if(key==='ring'||key==='gift'){
        ellipse(light,160,160,116,116,undefined,color+'cc',2)
        ellipse(light,160,160,106,106,undefined,color+'75',1)
      }
      this.textures.addCanvas(key,light.canvas)
    }
    const shade=canvas(W,H)
    const edges=shade.createRadialGradient(800,425,313,800,425,886)
    edges.addColorStop(0,'#05061700')
    edges.addColorStop(1,'#040419bc')
    shade.fillStyle=edges
    shade.fillRect(0,0,W,H)
    this.textures.addCanvas('edges',shade.canvas)
    for(const [id,tint] of Object.entries({warrior:'#ffce80',miner:'#91e7ff',farmer:'#aff590',heal:'#7dffd4',defend:'#b0d8ff'})){
      const fx=canvas(100,100)
      glow(fx,50,50,50,tint+'a8')
      const shape={
        warrior:'M1 92 Q5 11 99 7 Q26 20 1 92',
        miner:'M50 16L70 50 50 84 30 50Z',
        farmer:'M30 77Q15 34 73 24Q81 64 30 77',
        heal:'M42 21H58V42H79V58H58V79H42V58H21V42H42Z',
        defend:'M50 7L85 23Q85 71 50 93Q15 71 15 23Z',
      }[id]!
      path(fx,shape,id==='defend'?tint+'30':tint,'#fff9ea',2)
      this.textures.addCanvas(id,fx.canvas)
    }
    const random=randomStream(722)
    for(let i=0;i<80;i++){
      const sprite=this.add.image(random()*W,random()*H,'spark').setDepth(8).setScale(.13+random()**3*.73)
      this.motes.push(sprite)
    }
    this.onReady()
  }
  private texture(key:string) {
    const {url,draw}=pictures[key]
    const loaded=url && this.urls.get(url)
    if(loaded && this.textures.exists(loaded)) return loaded
    if(draw && !this.textures.exists(key)) this.textures.addCanvas(key,draw())
    return key
  }
  private picture(key:string,x:number,y:number,w:number,h:number) {
    const sprite=this.add.image(x,y,this.texture(key)).setDisplaySize(w,h)
    this.art.push(sprite)
    return sprite
  }
  private characterArt(b:Being){
    const s=stage(b)
    const id=lineages[b.dna.affinity]
    const key=b.job+'-'+s+'-'+b.dna.affinity
    const sheet=this.textures.exists(id)?this.textures.get(id):undefined
    const framed=!pictures[key].url&&sheet?.has('stage'+s)
    const texture=framed?sheet:this.textures.get(this.texture(key))
    if(!texture)return
    const source=texture.getSourceImage()
    if(!(source instanceof HTMLImageElement||source instanceof HTMLCanvasElement))return
    const frame=texture.get(framed?'stage'+s:undefined)
    return {art:dnaPortrait(source,frame,b),framed,height:source.height}
  }
  portrait(b:Being, surface:HTMLCanvasElement) {
    const result=this.characterArt(b)
    const ctx=surface.getContext('2d')
    if(!ctx||!result)return
    const {art}=result
    const scale=Math.min(surface.width/art.width,surface.height/art.height)
    const width=art.width*scale,height=art.height*scale
    ctx.clearRect(0,0,surface.width,surface.height)
    ctx.drawImage(art,(surface.width-width)/2,surface.height-height,width,height)
  }
  private useSeed(seed:number){
    if(seed===this.geneSeed)return
    for(const key of this.geneTextures)this.textures.remove(key)
    this.geneTextures.clear()
    this.geneSeed=seed
  }
  private bob(sprite:Sprite,amount=6) {
    if(!this.reduced) this.tweens.add({targets:sprite,y:sprite.y-amount,duration:1750+this.art.length*167,yoyo:true,repeat:-1,ease:'Sine.inOut'})
  }
  private being(b:Being,x:number,y:number,scale:number, highlight:boolean=false, live=false) {
    const s=stage(b)
    const size=scale*[.82,.70,.85,1][s]
    const key=b.job+'-'+s+'-'+b.dna.affinity
    const look=appearance(b.dna)
    const hue=look.auraHue
    const aura='aura'+hue+'-'+look.aura
    if(!this.textures.exists(aura)){
      const c=canvas(384,180)
      glow(c,192,90,190,`hsl(${hue} 95% 73% / .72)`,82)
      ellipse(c,192,90,115,27,undefined,`hsl(${hue} 95% 78%)`,2)
      ellipse(c,192,90,127,32,undefined,`hsl(${hue} 95% 78% / .6)`,1)
      if(look.aura==='sigil'||look.aura==='spark'){
        for(let i=0;i<(look.aura==='sigil'?6:10);i++){
          const angle=i*Math.PI/(look.aura==='sigil'?3:5)
          star(c,192+Math.cos(angle)*132,90+Math.sin(angle)*33,look.aura==='sigil'?7:4,look.auraColor)
        }
      }
      this.textures.addCanvas(aura,c.canvas)
      this.geneTextures.add(aura)
    }
    const floor=this.add.image(x,y-15,aura).setScale(scale).setAlpha(highlight?1:.52)
    if(!live)this.art.push(floor)
    const generated=this.characterArt(b)
    const composite=(b.adventure?'summon-':'person-')+b.dna.id+'-'+b.job+'-'+s
    let body:Sprite
    if(generated){
      if(!this.textures.exists(composite)){
        this.textures.addCanvas(composite,generated.art)
        this.geneTextures.add(composite)
      }
      if(generated.framed){
        body=this.add.image(x,y-(s?7:52)*scale,composite).setOrigin(.5,1)
        body.setScale(scale*(s?333/generated.height:149/body.height))
      }else{
        body=this.add.image(x,y-(live?0:(s===0?138:170)*size),composite).setDisplaySize(360*size,400*size)
        if(live)body.setOrigin(.5,.84)
      }
      if(!live)this.art.push(body)
    }else if(live){
      body=this.add.image(x,y,this.texture(key)).setDisplaySize(360*size,400*size).setOrigin(.5,.84)
    }else body=this.picture(key,x,y-(s===0?138:170)*size,360*size,400*size)
    if(!live)this.actors.set(b,body)
    body.setDepth(3)
    if(!live)this.bob(body,s?8:16)
    if(highlight&&!this.reduced){
      this.tweens.add({targets:body,angle:{from:-3,to:4},duration:450,ease:'Sine.inOut',repeat:1,yoyo:true})
    }
    return {body,floor}
  }
  private clearArt(){
    for(const sprite of this.art){
      this.tweens.killTweensOf(sprite)
      sprite.destroy()
    }
    this.art=[]
    this.actors.clear()
    this.boss=undefined
    this.sky=undefined
    this.lighting=undefined
  }
  showAction(run:ActionRun){
    if(this.actionRun===run)return
    this.actionStage?.destroy()
    this.clearArt()
    this.useSeed(run.world.seed)
    this.sceneVersion++
    this.reduced=motion.matches
    const camera=this.cameras.main
    this.tweens.killTweensOf(camera)
    this.motes.forEach(sprite=>sprite.setVisible(false))
    this.actionRun=run
    this.actionTime=undefined
    this.actionStage=new ActionStage(this,run,key=>this.texture(key),b=>this.being(b,0,0,.52,false,true),this.reduced)
    if(!this.reduced)camera.fadeIn(run.world.adventure?280:470,6,8,20)
  }
  actionEffect(event:ActionEvent){this.actionStage?.effect(event)}
  actionPoint(x:number,y:number){return this.cameras.main.getWorldPoint(x,y)}
  private ritual(x:number,y:number,size:number,contract=false){
    const key=contract?'contract-wheel':'birth-wheel'
    for(const direction of [-1,1]){
      const scale=size*(direction===1?1:.84)
      const seal=this.add.image(x,y,key).setScale(scale).setAlpha(direction===1?.82:.45).setDepth(2)
      this.art.push(seal)
      if(this.reduced)continue
      this.tweens.add({targets:seal,angle:360*direction,duration:direction===1?41000:26000,repeat:-1})
      this.tweens.add({targets:seal,scale:{from:scale*(contract?1.45:.5),to:scale},
        alpha:{from:0,to:seal.alpha},duration:650,ease:'Cubic.out'})
    }
  }
  evolve(w:World){
    if(this.reduced)return
    for(const {being,gain} of w.results){
      if(!gain.grew)continue
      const actor=this.actors.get(being)
      if(!actor)continue
      const x=actor.x
      const y=actor.y-actor.displayHeight*.35
      if(w.adventure)this.ritual(x,y,.87)
      this.pulse('ring',x,y,2.35,170)
      this.pulse('gift',x,y,2.06,300)
      this.burst('spark',x,y+55,285)
      this.tweens.add({targets:actor,alpha:{from:.15,to:1},delay:170,duration:570,ease:'Cubic.out'})
    }
  }
  show(w:World,selected:number[],preview?:Being) {
    this.sceneVersion++
    this.actionStage?.destroy()
    this.actionStage=undefined
    this.actionRun=undefined
    this.clearArt()
    this.useSeed(w.seed)
    this.reduced=motion.matches
    const p=w.phase
    const changed=p!==this.phase
    this.phase=p
    const camera=this.cameras.main
    this.tweens.killTweensOf(camera)
    camera.setZoom(1)
    if(changed&&!this.reduced){
      camera.fadeIn(p==='battle'?440:310,7,10,28)
      if(p==='battle'||p==='merchant'||p==='ending'){
        camera.setZoom(1.043)
        this.tweens.add({targets:camera,zoom:1,duration:850,ease:'Cubic.out'})
      }
    }
    const custom=p==='ending' && w.ending && this.textures.exists(w.ending)
    const key=custom?w.ending!:p==='title'||p==='choice'?'title':p==='signal'?'signal':
      p==='battle'||p==='eve'||p==='merchant'||w.ending==='defeat'?'battle':'field'
    this.sky=this.picture(key,800,450,1642,924)
    const night=p==='battle'||p==='merchant'||p==='eve'||w.ending==='defeat'
    if(w.adventure&&p==='dusk'){
      const dusk=this.add.rectangle(800,450,W,H,0x181a55,.57).setDepth(.5)
      this.art.push(dusk)
      if(!this.reduced)this.tweens.add({targets:dusk,alpha:{from:0,to:.57},duration:1250,ease:'Sine.inOut'})
    }
    this.lighting=this.add.image(night?1140:700,night?380:233,night?'ash':p==='dusk'?'moon':'sun')
      .setDisplaySize(night?885:1220,night?800:864).setAlpha(night?.35:.27).setDepth(1)
    this.art.push(this.lighting,this.add.image(800,450,'edges').setDepth(6))
    this.motes.forEach((sprite,i)=>{
      sprite.setTexture(night&&i%3===0?'ash':'spark').setVisible(i<(p==='signal'?80:night?47:67))
    })
    if(custom)return
    if(p==='title'||p==='choice'){
      this.picture('creator',1182,498,660,460)
    }else if(p==='birth' && preview){
      const {body}=this.being(preview,431,645,1.52,true)
      if(w.adventure){
        const y=body.y-body.displayHeight*.5
        this.ritual(body.x,y,.89)
        if(!this.reduced){
          this.pulse('sun',body.x,y,1.52,84)
          this.burst('spark',body.x,y+72,120)
        }
      }
    }else if(p==='field'||p==='dusk'){
      w.beings.forEach((b,i)=>{
        if(b.sold)return
        const active=p==='dusk' && w.results.some(x=>x.being===b)
        const post={warrior:800,farmer:286,miner:1314}[b.job]
        const pair=active?w.results.filter(x=>x.being.job===b.job):[]
        const offset=pair.length>1?(pair[0].being===b?-100:100):0
        const x=active&&w.adventure?(w.results.length===1?800:w.results[0]?.being===b?560:1040):active?post+offset:[315,800,1285][i]
        if(p==='dusk'&&!active)return
        this.being(b,x,active?543:510,active?.88:.80,active||selected.includes(i))
        if(active && !this.reduced){
          const actor=this.actors.get(b)!
          this.tweens.add({targets:actor,x:{from:[315,800,1285][i],to:x},duration:480,ease:'Cubic.out'})
        }
      })
    }else if(p==='merchant'||p==='eve'||p==='battle'||w.ending==='defeat'){
      const battle=p==='battle'
      this.boss=this.picture(p==='merchant'?'merchant':'sovereign',battle?1135:438,battle?373:423,battle?615:779,battle?489:619).setDepth(3)
      this.bob(this.boss,12)
      if(battle) w.allies.forEach((b,i)=>this.being(b, w.allies.length===2?299+i*236:[207,430,640][i],i===1?556:505,.68))
      ;(battle?w.hostile:w.sold).forEach((b,i)=>this.being(b,(battle?1390:658)-i*154,572,.60))
      if(w.adventure&&p==='merchant'){
        const latest=w.sold.at(-1)
        const actor=latest&&this.actors.get(latest)
        if(actor){
          const {x,y}=actor
          this.ritual(x,y-52,.37,true)
          if(!this.reduced&&this.lastSale<w.sold.length){
            this.pulse('ash',x,y-52,1.5,130)
            this.tweens.add({targets:actor,alpha:{from:.23,to:1},duration:680,ease:'Quad.in'})
          }
        }
        this.lastSale=w.sold.length
      }
    }else if(p==='ending'&&!(w.adventure&&w.ending==='freedom')){
      w.party.forEach((b,i)=>this.being(b,246+186*i,615,i===0?.93:.71))
    }
  }
  private pulse(key:string,x:number,y:number,size:number,delay=0) {
    const light=this.add.image(x,y,key).setDepth(5).setScale(.2).setAlpha(0)
    this.art.push(light)
    this.tweens.add({targets:light,scale:size,alpha:{from:.9,to:0},delay,duration:480,ease:'Cubic.out',
      onComplete:()=>{this.art=this.art.filter(sprite=>sprite!==light);light.destroy()}})
  }
  opening(w:World) {
    if(this.reduced||!w.encounter)return
    const actor=this.actors.get(w.beings[w.encounter.slot])
    if(!actor)return
    if(w.encounter.kind==='return'){
      this.tweens.add({targets:actor,x:{from:actor.x+265,to:actor.x},alpha:{from:.35,to:1},duration:610,ease:'Cubic.out'})
      this.pulse('gift',actor.x,actor.y-105,1.3,260)
    }else if(w.encounter.kind==='revenge'){
      this.tweens.add({targets:actor,x:'-=110',duration:170,yoyo:true,ease:'Cubic.out'})
      this.pulse('ash',430,425,2,140)
      this.cameras.main.shake(275,.006)
    }else this.pulse('ring',actor.x,actor.y-165,.96)
  }
  private burst(key:string,x:number,y:number,delay:number) {
    const large=key==='warrior'||key==='defend'
    for(let i=0;i<(large?1:8);i++){
      const dx=large?0:(i%2===0?1:-1)*(46+i*11)
      const fx=this.add.image(x,y,key).setScale(large?2.5:.51).setDepth(7).setAlpha(0)
      this.art.push(fx)
      this.tweens.add({targets:fx,x:x+dx,y:y-(large?16:100+i*11),alpha:{from:1,to:0},
        angle:large?0:dx*.24,delay:delay+i*38,duration:large?440:780,ease:'Quad.out',
        onComplete:()=>{this.art=this.art.filter(sprite=>sprite!==fx);fx.destroy()}})
    }
  }
  impact(w:World) {
    if(this.reduced)return
    const last=w.last
    if(w.phase==='dusk'){
      for(const [b,actor] of this.actors){
        this.burst(b.job,actor.x,actor.y+(0.6-actor.originY)*actor.displayHeight,480)
      }
      return
    }
    if(!last || !this.boss)return
    if(last.move==='attack'){
      this.burst('warrior',this.boss.x,this.boss.y,110)
      this.pulse('sun',this.boss.x,this.boss.y,1.55,105)
      this.burst('spark',this.boss.x,this.boss.y,120)
      this.tweens.add({targets:[...this.actors.values()].filter(s=>s.x<800),x:'+=70',duration:130,yoyo:true})
      this.tweens.add({targets:this.boss,alpha:.35,x:'+=28',delay:105,duration:90,yoyo:true})
      this.cameras.main.shake(234,last.dealt>=100?.008:.004)
    }else{
      this.burst(last.move,430,411,0)
      this.pulse(last.move==='heal'?'gift':'ring',430,398,1.7)
    }
    if(last.protected)this.pulse('ring',420,403,2.6,350)
    if(last.lost){
      const version=this.sceneVersion
      this.time.delayedCall(360,()=>{
        if(!this.boss || version!==this.sceneVersion)return
        this.pulse('ash',430,415,1.7)
        this.burst('spark',430,425,0)
        this.cameras.main.shake(190,last.lost>=35?.007:.003)
        this.tweens.add({targets:this.boss,x:'-=55',duration:110,yoyo:true})
        this.tweens.add({targets:[...this.actors.values()].filter(s=>s.x<800),alpha:.35,delay:100,duration:120,yoyo:true})
      })
    }
  }
  update(time:number,dt:number){
    if(this.actionStage){
      const elapsed= Math.max(0,Math.min(.18,(this.actionTime===undefined?dt:time-this.actionTime)/1000))
      this.actionTime=time
      this.actionTick?.(elapsed)
      this.actionStage?.update(elapsed)
      return
    }
    if(this.reduced)return
    if(this.sky){
      this.sky.x=800+Math.sin(time*.00019)*10
      this.sky.y=450+Math.sin(time*.00028)*4
    }
    if(this.lighting)this.lighting.x+=Math.sin(time*.0008)*dt*.014
    this.motes.forEach((sprite,i)=>{
      sprite.x+=Math.sin(time*.001+i)*dt*.008
      sprite.y-=dt*(.007+.018*sprite.scale)
      if(sprite.y<0)sprite.y=H
      sprite.alpha=.58+Math.sin(time*.0016+i*4.5)*.4
    })
  }
}
