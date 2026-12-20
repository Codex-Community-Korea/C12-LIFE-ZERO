import { Math as PhaserMath, type GameObjects, type Scene } from 'phaser'
import { canvas, glow, path, turbulence } from './art/paint.ts'
import { foeName, type ActionRun, type Enemy, type Event, type Strike } from './action.ts'
import { appearance } from './dna-appearance.ts'
import { drawCreator } from './art/creator.ts'
import { drawFamiliar, familiarWidth, familiarHeight } from './art/familiars.ts'
import { sanctuary } from './art/sanctuary.ts'
import { stage, randomStream, type Being } from './engine.ts'
import { camp, ceiling, floor, span, type Point } from './expeditions.ts'

type Sprite = GameObjects.Image
type Actor = { body: Sprite; floor: Sprite }
type Sheet = { sprite: Sprite; name: GameObjects.Text }
type Effect = { event: Event; age: number; label?: GameObjects.Text; baseline:number }

const hues = { stalker:0xd48bff, archer:0x9fedff, warden:0xf6b978, shade:0xde8bc5, sovereign:0xffcf81 }
const colorOf = (color: string) => parseInt(color.slice(1),16)
const tau=Math.PI*2
const vectors=(points:Point[])=>points.map(({x,y})=>new PhaserMath.Vector2(x,y))
const bound=(n:number, min:number, max:number)=>Math.min(Math.max(n,min),max)

function stoneTexture(scene:Scene,index:number){
  const key='action-stone-'+index
  if(scene.textures.exists(key))return key
  const c=canvas(214,174)
  glow(c,105,146,99,'#09090ecf',23)
  const contour=[
    'M22 133L37 104 41 88 65 65 73 43 106 33 133 43 147 64 165 70 172 94 191 118 188 137 165 149 130 151 90 154 53 148Z',
    'M17 128L32 111 34 86 54 81 68 59 91 46 120 50 143 64 163 86 172 112 194 131 177 148 153 152 113 148 79 153 40 145Z',
    'M21 138L42 113 48 88 69 82 79 53 101 48 118 58 129 54 152 74 169 100 177 109 189 133 166 149 139 152 112 147 90 151 44 147Z',
  ][index]
  const face=new Path2D(contour)
  c.save()
  c.clip(face)
  const material=canvas(214,174)
  const data=material.createImageData(214,174)
  for(let y=25;y<155;y++)for(let x=14;x<198;x++){
    const n=turbulence(x*.090+index*24,y*.106)
    const broad=turbulence(x*.029+4,y*.036+index*27)
    const value=29+40*n+26*broad-18*(y/174)+8*(1-x/214)
    const moss=Math.max(0,broad-.58)*34*(y>95?1:.65)
    const i=(y*214+x)*4
    data.data[i]=value+3
    data.data[i+1]=value+3+moss
    data.data[i+2]=value+8-moss*.22
    data.data[i+3]=255
  }
  material.putImageData(data,0,0)
  c.drawImage(material.canvas,0,0)
  path(c,'M27 113L62 72 96 68 116 84 99 111 61 129Z','#968f7e22')
  path(c,'M109 36L126 86 114 104 153 134 193 132 168 76Z','#19203379')
  path(c,'M55 115L103 117 143 141 178 138 182 153 37 150Z','#1b211e83')
  path(c,'M54 89L73 78 96 72 112 78 135 78 152 89M57 120L74 109 91 108 119 123 139 125 156 139',
    undefined,'#1417218a',1.6)
  path(c,'M53 85L72 75 95 69 109 76M72 108L89 105 104 113M130 85L150 94',
    undefined,'#a4a29a4d',1)
  c.restore()
  for(const [x,y,r] of [[24,143,9],[181,151,7],[51,151,6],[159,155,4]]){
    path(c,`M${x-r} ${y}l${r*.7} ${-r*.7} ${r*.85} ${r*.15} ${r*.31} ${r*.71}Z`,'#4b4945','#737066',.5)
  }
  scene.textures.addCanvas(key,c.canvas)
  return key
}

export class ActionStage {
  private scene: Scene
  private run: ActionRun
  private reduced: boolean
  private texture: (key:string)=>string
  private actors: Actor[]
  private soldArt:(Actor & {name:GameObjects.Text})[]=[]
  private hero?:Sprite
  private labels:GameObjects.Text[]=[]
  private lights:Sprite[]=[]
  private canvases=new Map<Sprite,CanvasRenderingContext2D>()
  private keys:string[]=[]
  private finishedAt?:number
  private lastFrame=-1
  private repaint=true
  private terrain: GameObjects.Graphics
  private layer: GameObjects.Graphics
  private overlay: GameObjects.Graphics
  private objects: GameObjects.GameObject[]=[]
  private foes = new Map<number, Sheet>()
  private fx: Effect[]=[]
  private panorama: Sprite[]=[]
  private fog: Sprite[]=[]
  private cameraX: number
  private cameraY=473
  private time=0

  constructor(scene:Scene,run:ActionRun,texture:(key:string)=>string,actor:(b:Being)=>Actor,reduced:boolean) {
    this.scene=scene
    this.run=run
    this.texture=texture
    this.reduced=reduced
    this.cameraX=this.focus()
    const camera=scene.cameras.main
    camera.setZoom(run.world.adventure?1.30:run.lastBattle?1.36:1.22).centerOn(this.cameraX,473)
    const art=texture(run.chapter.art)
    const firstPanel=run.lastBattle?0:-1
    const lastPanel=run.lastBattle?0:run.chapter.rooms.length
    if(run.world.adventure){
      const source=(key:string)=>scene.textures.get(key).getSourceImage() as HTMLCanvasElement|HTMLImageElement
      const matte=sanctuary(run,source(art),source(texture('field')))
      this.keys.push('sanctuary')
      scene.textures.addCanvas('sanctuary',matte)
      this.panorama.push(scene.add.image(480,473,'sanctuary').setScale(1/1.3).setDepth(-8))
      this.labels=run.markerPositions.map(({x,y},i)=>{
        const name=run.room.labels?.[i]??''
        return this.text(x,y+30,name,16,0xffebb9).setDepth(9)
      })
      this.lights=run.markerPositions.map(({x,y},i)=>{
        const hot=(run.world.day===1&&i===2)||run.world.day===3||(run.world.day===6&&i===0)
        return scene.add.image(x,y-34,hot?'ash':'moon').setScale(.76,.63).setAlpha(.43).setDepth(-2.5)
      })
      this.objects.push(...this.labels,...this.lights)
      if(run.world.day===3&&!run.lastBattle){
        const p=run.markerPositions[1]
        this.objects.push(scene.add.image(p.x,p.y,this.texture('merchant')).setOrigin(.5,.82).setDisplaySize(136,117).setDepth(1))
      }
      this.hero=scene.add.image(0,0,'spark')
      this.dynamic(this.hero,'creator-rig',480,426)
      this.hero.setScale(.334).setOrigin(.5,356/426)
      this.objects.push(this.hero)
    }else for(let i=firstPanel;i<=lastPanel;i++){
      const panel=scene.add.image((i+.5)*span,450,art).setFlipX(i%2!==0).setDepth(-8)
      const scale=Math.max(990/panel.height,(span+(run.lastBattle?320:1))/panel.width)
      if(!run.lastBattle){
        const width=(span+1)/scale
        panel.setCrop((panel.width-width)/2,0,width,panel.height)
      }
      panel.setScale(scale)
      this.panorama.push(panel)
      const tint=run.chapter.art==='field'?'sun':run.chapter.art==='signal'?'moon':'ash'
      const light=scene.add.image((i+.48)*span,345,tint).setScale(3.4,1.8).setDepth(-6).setAlpha(.19)
      this.objects.push(light)
    }
    this.terrain=scene.add.graphics().setDepth(-4)
    this.layer=scene.add.graphics().setDepth(-2)
    this.overlay=scene.add.graphics().setDepth(7)
    this.objects.push(this.terrain,this.layer,this.overlay,...this.panorama)
    const create=(being:Being)=>{
      const result=actor(being)
      if(run.world.adventure){
        const age=stage(being)
        this.dynamic(result.body,'familiar-'+being.dna.id,familiarWidth,familiarHeight)
        result.body.setScale([.39,.46,.53,.61][age]).setOrigin(.5,.92)
        result.floor.setScale(.23+.03*age)
      }
      this.objects.push(result.body,result.floor)
      return result
    }
    this.actors=run.roster.map(a=>create(a.being))
    this.soldArt=run.soldActors.map(sold=>{
      const name=this.text(sold.x,sold.y,sold.being.name,16,0xffceb1).setDepth(11)
      this.objects.push(name)
      return {...create(sold.being),name}
    })
    const random=randomStream(306)
    if(!reduced){
      for(let i=0;i<25;i++){
        const cloud=scene.add.image(random()*run.edge,ceiling+random()*(floor-ceiling),'moon').setScale(1+random()*1.3,.19+random()*.16)
          .setAlpha(.09+random()*.044).setDepth(-3)
        this.fog.push(cloud)
      }
      this.objects.push(...this.fog)
    }
    if(!run.lastBattle&&!run.world.adventure){
      this.objects.push(scene.add.image(camp.x,camp.y-69,this.texture('merchant'))
        .setOrigin(.5,1).setDisplaySize(103,104).setDepth(1))
      this.objects.push(this.text(camp.x,camp.y-31,'별빛 대장간',17,0xffe7b9).setDepth(5))
    }
    this.drawTerrain()
    this.update(0)
    if(!reduced)camera.fadeIn(360,8,11,26)
  }

  // Phaser Canvas draws from the source directly. Each actor reuses a single
  // bounded surface, independent of how long the player stays in this room.
  private dynamic(body:Sprite,key:string,w:number,h:number){
    const c=canvas(w,h)
    this.keys.push(key)
    this.scene.textures.addCanvas(key,c.canvas)
    body.setTexture(key)
    this.canvases.set(body,c)
  }

  private drawHero(body:Sprite,dt:number){
    const h=this.run.active
    if(!this.run.finished)this.finishedAt=undefined
    const speed=dt?Math.hypot(body.x-h.x,body.y-h.y)/dt:0
    const c=this.canvases.get(body)!
    if(this.repaint){
      c.clearRect(0,0,c.canvas.width,c.canvas.height)
      c.save()
      c.translate(240,356)
      c.scale(2,2)
      const result=this.finishedAt===undefined?undefined:this.run.hp>0?'victory':'defeat'
      drawCreator(c,this.run.world.creator,h,this.reduced?0:this.time,speed,result,this.time-(this.finishedAt??0))
      c.restore()
    }
    body.setPosition(h.x,h.y).setDepth(2.1+h.y/220).setFlipX(Math.cos(h.angle)<0)
      .setAlpha(h.flash>0?.66:h.dash>0?.78:1)
    const g=this.layer
    g.fillStyle(0x03031a,.49).fillEllipse(h.x,h.y,58,20)
    g.lineStyle(1.6,0xffd790,.9).strokeEllipse(h.x,h.y,57,19)
    this.gem(g,h.x+Math.cos(h.angle)*37,h.y+Math.sin(h.angle)*15,5,0xffdfaa)
    if(h.guarding)this.overlay.lineStyle(h.parry>0?5:2.5,h.parry>0?0xffdd92:0xa8e4ff,.84)
      .beginPath().arc(h.x,h.y-31,45,h.angle-1,h.angle+1).strokePath()
  }

  private drawAnimal(actor:Actor,b:Being,x:number,y:number,angle:number,moving:boolean,active:boolean,i:number){
    const {body,floor}=actor
    const c=this.canvases.get(body)
    const t=this.reduced?0:this.time+i*.7
    const flying=stage(b)===0||!['fox','stag','dragon'].includes(appearance(b.dna).species)
    if(c&&this.repaint){
      c.clearRect(0,0,c.canvas.width,c.canvas.height)
      c.save()
      c.translate(c.canvas.width/2,c.canvas.height)
      drawFamiliar(c,b,t,moving?1:0,active?1:0)
      c.restore()
    }
    const hover=flying?10+Math.sin(t*3)*4:moving?Math.abs(Math.sin(t*8))*3:0
    this.layer.fillStyle(0x070519,.58).fillEllipse(x,y,body.displayWidth*.58,15)
    floor.setPosition(x,y).setDepth(.5).setAlpha(.58)
    body.setPosition(x,y-hover).setDepth(2+y/220).setFlipX(Math.cos(angle)<0).setAngle(active?5:0)
  }

  private landmarks(){
    const {run,layer:g}=this
    const t=this.reduced?0:this.time
    if(run.targetPoint){
      const {x,y}=run.targetPoint
      const pulse=1+Math.sin(t*8)*.14
      g.lineStyle(1.8,0x95fdeb,.86).strokeEllipse(x,y,41*pulse,20*pulse)
      this.gem(g,x,y,6,0xbcffec)
    }
    run.markerPositions.forEach(({x,y},i)=>{
      const done=run.nodes.has(i)
      const occupied=run.enemies.some(e=>e.hp>0&&Math.abs(e.x-x)<85&&Math.abs(e.y-y)<105)
      this.labels[i].setVisible(!done&&!occupied)
      const lit=done?0x9ef7bd:run.objectiveOpen?0xffdc91:0xdf9cfa
      const pulse=.62+.19*Math.sin(t*3.5+i)
      this.lights[i].setAlpha(done?.09:pulse*.56).setScale(.64+.10*pulse,.49+.20*pulse)
      g.lineStyle(1.5,lit,pulse).strokeEllipse(x,y,101,39)
      if(!done)this.gem(g,x,y-6+Math.sin(t*3)*3,7.4,lit)
      if(this.reduced)return
      if(run.world.day===1&&i===0){
        const phase=(t*.7)%1
        g.lineStyle(1.8,0xa2ffff,1-phase).strokeEllipse(x,y,104*phase,42*phase)
      }
      for(let j=0;j<11;j++){
        const p=(t*.35+j*.195)%1
        const u=x+Math.sin(1.2*j+t*1.8)*33
        this.gem(g,u,y-10-p*79,1.8+(j%2),lit,1-p)
      }
    })
    if(!this.reduced&&!run.lastBattle){
      const life=run.world.core/100
      for(const {x,y,r} of run.solids){
        for(let j=0;j<18;j++){
          const u=x+Math.cos(j*2.4)*r,v=y+r*.43+4*Math.sin(j*3)
          const dx=Math.sin(t*2.6+j*3)*6
          g.lineStyle(1.4,life>.4?0x84ae84:0xc47764,.38)
            .lineBetween(u,v,u+dx,v-5-4*Math.sin(j*3))
        }
      }
    }
  }

  private text(x:number,y:number,label:string,size:number,color:number) {
    return this.scene.add.text(x,y,label,{fontFamily:'Apple SD Gothic Neo, Malgun Gothic, sans-serif',fontSize:size,
      fontStyle:'bold',color:'#'+color.toString(16).padStart(6,'0'),stroke:'#080d20',strokeThickness:4})
      .setOrigin(.5,.5)
  }

  private focus() {
    const {run}=this
    // At 1.30 zoom the matte has 34.6 × 28.8 world units of overscan per
    // side. Keep at least 14 units in reserve for Phaser's impact shake.
    if(run.world.adventure)return this.reduced?480:480+bound((run.active.x-480)*.055,-20,20)
    if(run.lastBattle)return span/2
    return bound(run.active.x+run.active.vx*.14+145,508,run.edge-510)
  }

  private drawTerrain(){
    const {run,terrain:g}=this
    g.clear()
    if(!run.world.adventure){
      const width=run.edge+2*span
      const origin=-span
      g.fillStyle(0x091423,.31).fillRect(origin,ceiling,width,floor-ceiling)
      g.fillStyle(0x070c1b,.31).fillRect(origin,0,width,ceiling)
      g.fillStyle(0x060d21,.65).fillRect(origin,floor,width,310)
      for(const y of [ceiling,floor]){
        g.fillStyle(0xbcae9d,.32).fillRect(origin,y,width,2)
        g.fillStyle(0x121425,.63).fillRect(origin,y===ceiling?y-15:y+3,width,12)
      }
      for(let x=0;x<run.edge;x+=71){
        g.lineStyle(1,0xb5aa8f,.13).lineBetween(x,ceiling+8,x-16,ceiling+27)
        g.lineBetween(x,floor-12,x+14,floor-27)
      }
    }
    if(run.lastBattle){
      const x=span/2,y=586
      g.lineStyle(2,0xf0b172,.52).strokeEllipse(x,y,678,284)
      g.lineStyle(1,0xf0b172,.31).strokeEllipse(x,y,627,254)
      g.strokeEllipse(x,y,329,125)
      for(let i=0;i<12;i++){
        const angle=i*tau/12
        this.gem(g,x+Math.cos(angle)*325,y+Math.sin(angle)*134,6,0xf8c78b,.65)
      }
    }
    run.solids.forEach((s,i)=>{
      const rock=this.scene.add.image(s.x,s.y,stoneTexture(this.scene,i%3))
        .setOrigin(.5,run.world.adventure?.66:.83).setScale(s.r/86).setFlipX(i%2===1).setDepth(-3)
      this.objects.push(rock)
    })
  }

  private gem(g:GameObjects.Graphics,x:number,y:number,size:number,color:number,alpha=1){
    g.fillStyle(color,alpha).fillPoints(vectors([{x,y:y-size},{x:x+size*.72,y},{x,y:y+size},{x:x-size*.72,y}]),true)
  }

  private foeSprite(e:Enemy){
    if(this.foes.has(e.id))return this.foes.get(e.id)!
    const boss=e.type==='sovereign'
    const sprite=this.scene.add.image(e.x,e.y,boss?this.texture('sovereign'):'warrior').setOrigin(.5,.83)
    const name=this.text(e.x,e.y,foeName(e.type),boss?18:13,0xffe6cd)
    if(boss)sprite.setDisplaySize(315,260)
    else sprite.setVisible(false)
    this.foes.set(e.id,{sprite,name})
    return {sprite,name}
  }

  private tell(t:Strike){
    const g=this.layer
    const glow=.22+.14*Math.sin(this.time*16)**2
    const color=t.parryable===false?(t.time<.2?0xffab9d:0xff544f):(t.time<.2?0xffde9a:0x8ddcff)
    if(t.shape==='ray'){
      const right={x:Math.cos(t.angle),y:Math.sin(t.angle)}
      const width=t.width??43
      const across={x:right.y*width,y:-right.x*width}
      const a={x:t.x+across.x,y:t.y+across.y}
      const b={x:t.x-across.x,y:t.y-across.y}
      const c={x:b.x+right.x*t.range,y:b.y+right.y*t.range}
      const d={x:a.x+right.x*t.range,y:a.y+right.y*t.range}
      const corners=vectors([a,b,c,d])
      g.fillStyle(color,glow).fillPoints(corners,true)
      g.lineStyle(2,color,.91).strokePoints(corners,true)
      g.lineStyle(2,color,.46).lineBetween(t.x,t.y,t.x+right.x*t.range,t.y+right.y*t.range)
    }else if(t.shape==='ring'){
      const band=t.range-(t.inner??t.range*.58)
      g.lineStyle(band,color,glow).strokeCircle(t.x,t.y,t.range-band/2)
      g.lineStyle(2,color,.84).strokeCircle(t.x,t.y,t.range).strokeCircle(t.x,t.y,t.range-band)
    }else{
      g.fillStyle(color,glow).fillCircle(t.x,t.y,t.range)
      g.lineStyle(2,color,.84).strokeCircle(t.x,t.y,t.range)
    }
  }

  private drawFoe(e:Enemy){
    const g=this.overlay
    const {sprite,name}=this.foeSprite(e)
    const boss=e.type==='sovereign'
    const visible=this.run.enemies.includes(e)&&e.hp>0&&!this.run.confronting
    sprite.setVisible(visible&&boss)
    name.setVisible(visible&&!boss)
    if(!visible)return
    if(boss){
      const stage=this.run.bossPhase
      const texture=this.texture(stage===1?'merchant':'sovereign')
      if(sprite.texture.key!==texture)sprite.setTexture(texture)
      sprite.setDisplaySize(276+stage*26,228+stage*22)
      const hue=[0,0xb795ff,0x83e9e6,0xf4ac87][stage]
      g.lineStyle(1.8,hue,.62).strokeEllipse(e.x,e.y-95,130+stage*34,168+stage*25)
      if(stage>1)g.lineStyle(2,hue,.33).strokeEllipse(e.x,e.y-98,188+stage*33,232+stage*17)
      if(stage>1&&this.run.world.adventure){
        const t=this.reduced?0:this.time
        for(let i=0;i<8;i++){
          const a=t*.4+i*tau/8
          const x=e.x+Math.cos(a)*129,y=e.y-106+Math.sin(a)*114
          this.gem(this.layer,x,y,7,hue,.88)
          if(stage===3){
            const r=169+Math.sin(t*3+i)*13
            const tx=e.x+Math.cos(a)*r,ty=e.y-106+Math.sin(a)*r
            this.layer.lineStyle(1.7,hue,.73).lineBetween(x,y,tx,ty)
            this.gem(this.layer,tx,ty,11,hue,.78)
          }
        }
      }
    }
    const color=e.exposed>0?0xfff3c2:e.marked>0?0x93efcc:hues[e.type]
    const height=boss?177:e.radius*(e.type==='warden'?2.7:2.9)
    const bob=this.reduced?0:Math.sin(this.time*(e.state==='추격'?10:2.6)+e.id)*(e.state==='추격'?4:2.5)
    const x=e.x,y=e.y+bob
    g.fillStyle(0x050410,.72).fillEllipse(x,e.y,e.radius*2.3,e.radius*.56)
    g.lineStyle(1.4,color,e.tell?.91:.46).strokeEllipse(x,e.y,e.radius*2.2,e.radius*.64)
    sprite.setPosition(x,y+2).setDepth(2+y/220).setAlpha(e.flash>0 ? .68:1).setAngle(e.tell?-4:0)
    if(!boss){
      const facing=Math.cos(e.angle)>0?1:-1
      const top=y-height
      const spark=e.flash>0?0xfff0d3:color
      const darkness=e.type==='warden'?0x33263b:0x171933
      const mantle=vectors([
        {x,y:top-6},{x:x+facing*e.radius*.78,y:top+height*.23},
        {x:x+facing*e.radius*.95,y:y-height*.25},{x:x+facing*e.radius*.49,y},
        {x:x-facing*e.radius*.22, y:y-height*.12},{x:x-facing*e.radius*.88,y},{x:x-facing*e.radius,y:top+height*.44},
      ])
      g.fillStyle(darkness,.96).fillPoints(mantle,true)
      g.lineStyle(2.3,spark,.81).strokePoints(mantle,true)
      g.fillStyle(color,.19).fillTriangle(x,top-4,x-facing*e.radius,y-14,x+facing*8,y-26)
      g.fillStyle(0x0b0815,1).fillEllipse(x+facing*2,top+height*.29,e.radius*1.03,e.radius*.85)
      this.gem(g,x+facing*6,top+height*.29,e.radius*.26,spark)
      this.gem(g,x,top+height*.58,e.radius*.29,color,.76)
      if(e.type==='archer'){
        const arcX=x+facing*e.radius*1.15
        g.lineStyle(2.4,color,.88).strokeEllipse(arcX,y-height*.48,16,height*.79)
        g.lineStyle(1,0xf2dada,.85).lineBetween(arcX,y-height*.85,arcX,y-height*.1)
      }
      if(e.type==='warden'){
        g.fillStyle(0x765638,.85).fillEllipse(x-facing*20,y-height*.47,25,43)
        g.lineStyle(1.8,color,.9).strokeEllipse(x-facing*20,y-height*.47,25,43)
      }
      g.fillStyle(0x140d26,.94).fillRect(x-25,top-15,50,4)
      g.fillStyle(color,.92).fillRect(x-25,top-15,50*e.hp/e.max,4)
    }
    name.setPosition(x,y-height-26).setDepth(8).setAlpha(e.state==='순찰'?.67:.94)
    if(e.tell)this.tell(e.tell)
  }

  private drawProps(){
    const {run,layer:g}=this
    if(run.world.adventure){
      this.landmarks()
      return
    }
    for(let i=1;i<run.chapter.rooms.length;i++){
      const x=i*span
      const open=run.roomIndex>=i||run.world.expeditionRoom>=i
      const color=open?0x92ead0:0xdeb37a
      g.fillStyle(0x0a0c1c,.77).fillRect(x-13,ceiling-36,26,63).fillRect(x-13,floor-26,26,60)
      if(!open){
        g.fillStyle(color,.13).fillRect(x-12,ceiling+25,24,floor-ceiling-50)
        g.lineStyle(2,color,.62).lineBetween(x,ceiling+16,x,floor-16)
        for(let y=ceiling+38;y<floor-28;y+=38)this.gem(g,x,y,6,color,.79)
      }else g.lineStyle(1,color,.45).lineBetween(x,ceiling+25,x,floor-25)
    }
    if(!run.lastBattle){
      g.fillStyle(0xffce87,.10).fillCircle(camp.x,camp.y-22,58)
      g.lineStyle(1,0xffce87,.45).strokeEllipse(camp.x,camp.y+4,94,30)
    }
    run.markerPositions.forEach((p,i)=>{
      const done=run.nodes.has(i)
      const color=done?0xa4f5d0:run.objectiveOpen?0xffe6ad:0xb59fe2
      const pulse=this.reduced?1:.82+Math.sin(this.time*3.7+i)*.18
      g.fillStyle(color,.10*pulse).fillCircle(p.x,p.y-25,46)
      g.fillStyle(0x111529,.89).fillEllipse(p.x,p.y+3,61,26)
      g.lineStyle(2,color,.74).strokeEllipse(p.x,p.y+3,61,26)
      g.lineStyle(1,color,.39).strokeEllipse(p.x,p.y+3,80,41)
      this.gem(g,p.x,p.y-25,16,color,.9*pulse)
      this.gem(g,p.x,p.y-26,8,0xfff2db,.86)
    })
  }

  effect(event:Event){
    const colors={swing:0xffdb9e,dash:0x9fe9ff,hit:0xffaf9a,critical:0xffedac,parry:0x9efde9,guard:0xb8e9ff,
      heal:0xabffd6,node:0xffe1a4,phase:0xffcc9f,defeat:0xef9195,victory:0xc7ffb9}
    const critical=event.kind==='critical'||event.kind==='parry'
    const discovery=event.kind==='node'&&event.text&&this.run.room.labels?.includes(event.text)
    const shownInHud=this.run.world.adventure&&(event.kind==='phase'||discovery)
    const label=event.text&&!shownInHud?this.text(event.x,event.y-66,event.text,critical?26:19,colors[event.kind]).setDepth(12):undefined
    let baseline=event.y-66
    if(label&&this.run.world.adventure){
      // Reserve a row for each nearby hit. Simultaneous parries, breaks and
      // damage are emitted from a single simulation tick, before the draw pass.
      const rows=[-76,-118,-160,17,-202].map(d=>event.y+d).filter(y=>y>=278&&y<=701)
      const free=rows.find(y=>!this.fx.some(other=>other.label&&
        Math.abs(other.label.x-event.x)<(label.width+other.label.width)/2+8&&
        Math.abs(other.baseline-y)<39))
      if(free===undefined)label.setVisible(false)
      baseline=free??baseline
      label.setY(baseline)
    }
    this.fx.push({event,age:0,label,baseline})
    if(event.kind==='defeat'||event.kind==='victory')this.finishedAt=this.time
    if(!this.reduced&&this.run.world.shake&&(critical||event.kind==='phase'))
      this.scene.cameras.main.shake(critical?130:260,critical?.0035:.006)
    if(!this.reduced&&event.kind==='phase')this.scene.cameras.main.flash(350,255,175,111,true)
  }

  private drawEffects(dt:number){
    const g=this.overlay
    this.fx=this.fx.filter(effect=>{
      const {event:e,label}=effect
      const elapsed=effect.age+=dt
      const t=elapsed/(label?.85:.43)
      if(t>=1){label?.destroy();return false}
      const alpha=Math.min(1,(1-t)*2)
      label?.setPosition(e.x,effect.baseline-(this.reduced?0:t*(this.run.world.adventure?12:40))).setAlpha(alpha)
      if(this.reduced)return true
      if(e.kind==='swing'){
        const angle=(e.angle??0)-.92+t*1.2
        const arc=(y:number,r:number,weight:number,color:number)=>{
          g.lineStyle(weight,color,alpha*.84).beginPath().arc(e.x,e.y-y,r,angle,angle+1.12).strokePath()
        }
        arc(17,86+25*t,7*(1-t),e.hue===undefined?0xffbc76:e.hue)
        arc(17,93+25*t,2,0xfff1b8)
      }else if(e.kind==='dash'){
        const angle=e.angle??0
        for(let i=0;i<3;i++){
          const l=(t+.24*i)*95
          g.lineStyle(2,0x9bddff,alpha*.47).lineBetween(e.x+Math.cos(angle)*l,e.y-17+i*9+Math.sin(angle)*l,e.x,e.y-17+i*9)
        }
      }else{
        const color=e.kind==='heal'||e.kind==='node'||e.kind==='parry'?0xa6ffd4:e.kind==='guard'?0xa6deff:0xffd98f
        g.lineStyle(1.5,color,alpha*.62).strokeEllipse(e.x,e.y,24+t*205,12+t*94)
        for(let i=0;i<9;i++){
          const angle=(i*.97)+(e.angle??0)
          this.gem(g,e.x+Math.cos(angle)*(24+t*100),e.y-21+Math.sin(angle)*(13+t*64)-t*32,2+3*alpha,color,alpha)
        }
      }
      return true
    })
  }

  update(dt:number){
    this.time+=Math.min(dt,.06)
    const {run}=this
    this.cameraX+=(this.focus()-this.cameraX)*(this.reduced?1:1-Math.exp(-dt*4.4))
    if(run.world.adventure&&!this.reduced){
      const targetY=473+bound((run.active.y-485)*.056,-12,12)
      this.cameraY+=(targetY-this.cameraY)*(1-Math.exp(-dt*4.4))
    }
    this.scene.cameras.main.centerOn(this.cameraX,this.cameraY)
    this.layer.clear()
    this.overlay.clear()
    const frame=Math.floor(this.time*24)
    this.repaint=frame!==this.lastFrame
    this.lastFrame=frame
    this.drawProps()
    if(this.hero)this.drawHero(this.hero,dt)
    for(let i=0;i<this.actors.length;i++){
      const {body,floor:aura}=this.actors[i]
      const c=run.roster[i]
      const active=c===run.active
      const moving=Math.hypot(aura.x-c.x,aura.y-c.y)>dt*70
      const motion=this.reduced?0:Math.sin(this.time*(moving?15:4)+i*2)*(moving?4:1.8)
      if(run.world.adventure){
        this.drawAnimal(this.actors[i],c.being,c.x,c.y,c.angle,moving,c.action>0,i)
        if(c===run.selected){
          const color=colorOf(appearance(c.being.dna).auraColor)
          this.gem(this.overlay,c.x,c.y-body.displayHeight-10,4.6,color)
        }
        if(c.behavior==='엄호')this.overlay.lineStyle(2,0xa8e4ff,.84).beginPath()
          .arc(c.x,c.y-17,39,c.angle-.95,c.angle+.95).strokePath()
        continue
      }
      const isLight=c.being.xp===0
      const color=colorOf(appearance(c.being.dna).auraColor)
      aura.setPosition(c.x,c.y).setAlpha(active?.79:.42).setDepth(.5)
      body.setPosition(c.x,c.y-(isLight?27:7)+motion).setDepth(2+c.y/220)
        .setFlipX(Math.cos(c.angle)<0).setAngle(this.reduced?0:c.dash>0?Math.cos(c.angle)*13:c.action>0?Math.cos(c.angle)*7:0)
        .setAlpha(c.flash>0?.56:c.dash>0?.74:1)
      if(active){
        this.layer.lineStyle(1.7,color,.85).strokeEllipse(c.x,c.y,53,19)
        const edge={x:c.x+Math.cos(c.angle)*37,y:c.y+Math.sin(c.angle)*15}
        this.gem(this.layer,edge.x,edge.y,5,color)
      }
      if(c.guarding||(!active&&c.behavior==='엄호')){
        this.overlay.lineStyle(c.parry>0?5:2.5,c.parry>0?0xffdd92:0xa8e4ff,.84).beginPath()
          .arc(c.x,c.y-17,39,c.angle-.95,c.angle+.95).strokePath()
      }
    }
    run.soldActors.forEach((sold,i)=>{
      const result=this.soldArt[i]
      const {body,floor:aura,name}=result
      const y=sold.y-(sold.being.xp===0?27:7)
      if(run.world.adventure){
        const moving=Math.hypot(aura.x-sold.x,aura.y-sold.y)>dt*70
        this.drawAnimal(result,sold.being,sold.x,sold.y,sold.angle,moving,!!sold.tell,i)
        body.setAlpha(sold.resolved?.48:1)
        const line=sold.vulnerable>0?0xffeda6:0xff968a
        name.setText(sold.being.name+' · '+sold.label).setColor(sold.vulnerable>0?'#fff6ab':'#ffd3bc')
        name.setPosition(sold.x,sold.y-body.displayHeight-23).setVisible(!sold.resolved)
        if(sold.resolved)return
        for(let n=0;n<sold.maxChains;n++){
          this.gem(this.overlay,sold.x+(n-(sold.maxChains-1)/2)*10,sold.y-body.displayHeight-9,4.6,n<sold.chains?line:0x413243)
        }
        this.layer.lineStyle(sold.vulnerable>0?4:1.4,line,.91).strokeEllipse(sold.x,sold.y,66,23)
      }else{
        aura.setPosition(sold.x,sold.y).setAlpha(sold.hostile?.45:.75).setDepth(.5)
        body.setPosition(sold.x,y).setFlipX(Math.cos(sold.angle)<0).setDepth(2+y/220)
          .setAngle(this.reduced?0:sold.tell?-7:0).setAlpha(sold.hostile?.93:1)
        name.setPosition(sold.x,y-body.displayHeight-19)
        const color=sold.hostile?0xff9282:sold.state==='rescued'?0xb0ffe0:0xe3c0ff
        this.layer.lineStyle(2,color,.76).strokeEllipse(sold.x,sold.y,66,24)
        if(sold.warding&&run.boss)this.overlay.lineStyle(1.4,0xbfacff,.58).lineBetween(sold.x,y-24,run.boss.x,run.boss.y-90)
      }
      if(sold.tell)this.tell(sold.tell)
    })
    for(const e of run.enemies)this.drawFoe(e)
    for(const [id, sheet] of this.foes){
      if(run.enemies.some(e=>e.id===id))continue
      sheet.sprite.destroy()
      sheet.name.destroy()
      this.foes.delete(id)
    }
    if(!this.reduced){
      const center:Point=run.active
      this.fog.forEach((cloud,i)=>{
        cloud.x=((cloud.x+(6+i%8)*dt)%run.edge+run.edge)%run.edge
        cloud.alpha=.07+.035*Math.sin(this.time*.4+i)
      })
      for(let i=0;i<48;i++){
        const x=Math.floor(center.x/240)*240-720+(i*107.41+this.time*(5+i%5))%1480
        const y=ceiling+((i*53.3-this.time*(7+i%7))%(floor-ceiling)+(floor-ceiling))%(floor-ceiling)
        this.gem(this.overlay,x,y,i%9===0?2.2:1.3,0xffddba,.17+.20*(1+Math.sin(this.time+i))*.5)
      }
    }
    this.drawEffects(dt)
  }

  destroy(){
    for(const obj of this.objects)obj.destroy()
    for(const {sprite,name} of this.foes.values()){sprite.destroy();name.destroy()}
    for(const effect of this.fx)effect.label?.destroy()
    for(const key of this.keys)this.scene.textures.remove(key)
    this.scene.cameras.main.setZoom(1).setScroll(0,0)
  }
}
