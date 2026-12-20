import { drawCollector } from './art/collector.ts'
import { drawSovereign } from './art/figures.ts'
import { Math as PhaserMath, type GameObjects, type Scene } from 'phaser'
import { canvas, glow, path, turbulence } from './art/paint.ts'
import { foeName, type ActionRun, type Companion, type Enemy, type Event, type Strike } from './action.ts'
import { appearance } from './dna-appearance.ts'
import { drawCreator } from './art/creator.ts'
import { drawFamiliar, familiarWidth, familiarHeight } from './art/familiars.ts'
import { sanctuary } from './art/sanctuary.ts'
import { stage, randomStream, type Being } from './engine.ts'
import { camp, ceiling, floor, span, type Point } from './expeditions.ts'

type Sprite = GameObjects.Image
type Actor = { body: Sprite; floor: Sprite; stride?:number; pace?:number }
type Sheet = { sprite: Sprite; name: GameObjects.Text }
type Effect = { event: Event; age: number; label?: GameObjects.Text; baseline:number; element?:ReturnType<typeof appearance>['element'] }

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
  private steps=0
  private pace=0
  private echoes:Sprite[]=[]
  private trail:Point[]=[]
  private siteName?:GameObjects.Text
  private siteGlow?:Sprite
  private sunset?:Sprite
  private phaseAt=0
  private impactAt=-1
  private strokeAt=-1
  private backlight?:Sprite
  private lightPhase=-1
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
        const hot=(run.region===1&&i===2)||run.region===3||(run.region===6&&i===0)
        return scene.add.image(x,y-34,hot?'ash':'moon').setScale(.76,.63).setAlpha(.43).setDepth(-2.5)
      })
      this.objects.push(...this.labels,...this.lights)
      if(run.region===3&&!run.lastBattle&&run.region===run.world.day){
        const p=run.markerPositions[1]
        this.objects.push(scene.add.image(p.x,p.y,this.texture('merchant')).setOrigin(.5,.82).setDisplaySize(136,117).setDepth(1))
      }
      this.hero=scene.add.image(0,0,'spark')
      this.dynamic(this.hero,'creator-rig',480,426)
      this.hero.setScale(.334).setOrigin(.5,356/426)
      this.objects.push(this.hero)
      const site=run.optionalSite
      if(site&&!run.lastBattle){
        this.siteName=this.text(site.x,site.y+22,site.label,15,0xc6fff2).setDepth(10)
        this.siteGlow=scene.add.image(site.x,site.y-21,'moon').setScale(.55,.47).setDepth(-2.8)
        this.objects.push(this.siteName,this.siteGlow)
      }
      if(!reduced){
        for(let j=0;j<3;j++){
          const echo=scene.add.image(0,0,'creator-rig').setOrigin(.5,356/426).setScale(.334).setVisible(false)
          this.echoes.push(echo)
          this.objects.push(echo)
        }
        const moon=run.region===4||run.region===6
        this.sunset=scene.add.image(490,235,run.lastBattle||run.region===5?'ash':moon?'moon':'sun')
          .setScale(4.3,1.8).setDepth(-5)
        this.objects.push(this.sunset)
      }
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
    if(run.world.adventure&&run.lastBattle){
      this.backlight=scene.add.image(480,473,'spark').setDepth(-5.5)
      this.dynamic(this.backlight,'judgment-sky',650,375)
      this.backlight.setScale(2)
      this.objects.push(this.backlight)
      if(!run.reveal)this.phaseAt=-5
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
    const distance=dt?Math.min(42,Math.hypot(body.x-h.x,body.y-h.y)):0
    if(!this.reduced&&dt){
      this.steps+=distance*tau/79
      this.pace+=(Math.min(distance/dt,250)-this.pace)*(1-Math.exp(-dt*19))
      if(h.dash>0){
        this.trail.unshift({x:body.x,y:body.y})
        this.trail.length=Math.min(this.trail.length,10)
      }else this.trail.splice(-2,2)
      this.echoes.forEach((shadow,i)=>{
        const past=this.trail[i*3]
        shadow.setVisible(!!past)
        if(past)shadow.setPosition(past.x,past.y).setFlipX(Math.cos(h.angle)<0)
          .setAlpha((3-i)*.115).setDepth(1.8-i*.01)
      })
    }
    const c=this.canvases.get(body)!
    if(this.repaint){
      c.clearRect(0,0,c.canvas.width,c.canvas.height)
      c.save()
      c.translate(240,356)
      c.scale(2,2)
      const result=this.finishedAt===undefined?undefined:this.run.hp>0?'victory':'defeat'
      drawCreator(c,this.run.world.creator,h,this.reduced?0:this.time,this.pace,result,this.time-(this.finishedAt??0),this.steps)
      c.restore()
    }
    if(Math.abs(Math.cos(h.angle))>.08)body.setFlipX(Math.cos(h.angle)<0)
    // The tall boss can cover the entire player when a lunge crosses their
    // feet. Keep the Creator under warnings but above combatants in the finale.
    const finale=this.run.lastBattle
    body.setPosition(h.x,h.y).setDepth(finale?6.5:2.1+h.y/220)
      .setAlpha(h.flash>0?.66:h.dash>0?.78:1)
    const g=finale?this.overlay:this.layer
    this.layer.fillStyle(0x03031a,.49).fillEllipse(h.x,h.y,58,20)
    if(finale)g.lineStyle(4,0x140f26,.85).strokeEllipse(h.x,h.y,57,19)
    g.lineStyle(1.6,0xffd790,.9).strokeEllipse(h.x,h.y,57,19)
    this.gem(g,h.x+Math.cos(h.angle)*37,h.y+Math.sin(h.angle)*15,5,0xffdfaa)
    if(h.guarding)this.overlay.lineStyle(h.parry>0?5:2.5,h.parry>0?0xffdd92:0xa8e4ff,.84)
      .beginPath().arc(h.x,h.y-31,45,h.angle-1,h.angle+1).strokePath()
  }

  private drawAnimal(actor:Actor,b:Being,x:number,y:number,angle:number,dt:number,active:boolean,i:number){
    const {body,floor}=actor
    const c=this.canvases.get(body)
    const t=this.reduced?0:this.time+i*.7
    const moved=this.reduced||!dt?0:Math.min(42,Math.hypot(floor.x-x,floor.y-y))
    const pace=actor.pace=dt?(actor.pace??0)*.58+Math.min(1,moved/dt/120)*.42:0
    const stride=actor.stride=(actor.stride??i)+moved*tau/62
    const flying=stage(b)===0||!['fox','stag','dragon'].includes(appearance(b.dna).species)
    if(c&&this.repaint){
      c.clearRect(0,0,c.canvas.width,c.canvas.height)
      c.save()
      c.translate(c.canvas.width/2,c.canvas.height)
      drawFamiliar(c,b,t,pace,active?1:0,stride)
      c.restore()
    }
    const hover=flying?10+Math.sin(t*3)*4:0
    this.layer.fillStyle(0x070519,.58).fillEllipse(x,y,body.displayWidth*.58,15)
    floor.setPosition(x,y).setDepth(.5).setAlpha(.58)
    if(Math.abs(Math.cos(angle))>.08)body.setFlipX(Math.cos(angle)<0)
    body.setPosition(x,y-hover).setDepth(2+y/220).setAngle(flying?pace*7*Math.sin(angle):0)
  }

  private lifeRift(x:number,y:number,t:number){
    const g=this.layer,cy=y-56+3*Math.sin(t*2.4)
    const gap=15+3*Math.cos(t*2.4)
    const left=0x78ffec,right=0xe7a5ff
    g.fillStyle(0x10091e,.65).fillEllipse(x,y,97,23)
    g.lineStyle(1.6,left,.85).strokeEllipse(x,y,95,22)
    for(const side of [-1,1]){
      const hue=side<0?left:right
      // Interlocking, tilted arcs surround the fracture. The ground is
      // reserved for the warning pulse and the player's movement marker.
      const orbit=Array.from({length:33},(_,i)=>{
        const a=i*tau/32
        return {x:x+38*Math.cos(a)+side*12*Math.sin(a),y:cy+34*Math.sin(a)}
      })
      g.lineStyle(1.35,hue,.56).strokePoints(vectors(orbit),true)
      for(let j=0;j<5;j++){
        const a=t*side+j*tau/5
        this.gem(g,x+38*Math.cos(a)+side*12*Math.sin(a),cy+34*Math.sin(a),3.7,hue)
      }
      const rim=vectors([
        {x:x+11,y:cy-51},{x:x+side*gap-3,y:cy-15},
        {x:x+side*(gap+6)+2,y:cy-8},{x:x+side*(gap-3),y:cy+14},
        {x:x+side*(gap-5)+3,y:cy+23},{x:x-9,y:cy+49},
      ])
      g.fillStyle(0x160f36,.96).fillPoints(rim,true)
      g.lineStyle(9,hue,.16).strokePoints(rim)
      g.lineStyle(2.5,hue,.98).strokePoints(rim)
      for(let j=0;j<9;j++){
        const u=(j*.117+t*.31)%1
        const px=x+side*(23+u*33+Math.sin(j*3+t)*10)
        this.gem(g,px,cy+45-u*83,1.5+j%3,hue,Math.sin(u*Math.PI)*.87)
      }
    }
    this.gem(g,x,cy,13+Math.sin(t*3)*3,0xaab6ff)
    this.gem(g,x,cy,9,0xffffff)
    g.lineStyle(1,0xfafcfe,.86).lineBetween(x-13,cy,x+13,cy)
    for(const b of this.run.roster){
      if(b.behavior!=='빛 잇기'&&b.behavior!=='균열 감지')continue
      const hue=colorOf(appearance(b.being.dna).auraColor)
      const lift=b.behavior==='빛 잇기'?21:13
      for(let n=0;n<13;n++){
        const u=(n/13+t*.54)%1
        const py=(1-u)*(b.y-28)+u*cy-lift*Math.sin(u*Math.PI)
        this.gem(g,b.x+(x-b.x)*u,py,2.6,hue,Math.sin(u*Math.PI))
      }
    }
  }

  private landmarks(){
    const {run,layer:g}=this
    const t=this.reduced?0:this.time
    const site=run.optionalSite
    this.siteName?.setVisible(false)
    this.siteGlow?.setVisible(!!site?.available)
    if(site?.available){
      const seal=run.seal
      const {x,y}=seal??site
      if(seal){
        const tone=seal.ready?0xffdf8c:0x9ee4fb
        for(const radius of [31,42]){
          g.lineStyle(2,tone,.77).strokeEllipse(site.x,site.y,radius*2,radius*.84)
          for(let i=0;i<8;i++){
            const angle=i*Math.PI/4+t*(radius===31?1:-1)
            this.gem(g,site.x+radius*Math.cos(angle),site.y+radius*.42*Math.sin(angle),3,tone)
          }
        }
        if(!seal.keeper){
          g.lineStyle(2,tone,.76).strokeCircle(site.x,site.y-56,10)
          g.fillStyle(tone,.4).fillTriangle(site.x,site.y-48,site.x-17,site.y-8,site.x+17,site.y-8)
        }
        // A string of motes marks the second plate without drawing a wall.
        for(let i=0;i<19;i++){
          const u=(i/19+t*.16)%1
          this.gem(g,site.x+(x-site.x)*u,site.y+(y-site.y)*u-28*Math.sin(u*Math.PI),2.7,tone,.76)
        }
      }
      this.siteGlow?.setPosition(x,y-21)
      this.siteName?.setPosition(x,y+25)
      const distance=Math.hypot(x-run.active.x,y-run.active.y)
      const near=distance<200
      const zone=run.hazard
      const color=zone?.danger?0xff523e:zone?.warning?0xffb455:0x87ffed
      const lift=y-28+Math.sin(t*2.6)*4
      // At interaction range the F prompt already names the site. Keep the
      // Creator's silhouette unobstructed and leave the warning ring visible.
      if(near&&distance>=77)this.siteName?.setText(zone?.danger?'침식':zone?.warning?'맥동':seal?'두 번째 별':site.label)
        .setColor(zone?.danger?'#ffb295':zone?.warning?'#ffcf8e':'#c6fff2').setVisible(true)
      this.siteGlow?.setAlpha(.54+.18*Math.sin(t*2.6))
      if(zone){
        const {r,danger,warning}=zone
        g.fillStyle(color,danger?.37:warning?.17:.03).fillCircle(x,y,r)
        g.lineStyle(danger?4:2,color,danger||warning?.98:.28).strokeCircle(x,y,r)
        if(warning){
          const progress=bound((run.clock%4.5-2.87)/1.15,0,1)
          g.lineStyle(4,color,.88).strokeCircle(x,y,progress*r)
        }
        if(danger)for(let j=0;j<9;j++){
          const a=tau*j/9
          const cx=x+Math.cos(a)*r*.8,cy=y+Math.sin(a)*r*.8
          g.fillStyle(0xff6a49,.72).fillTriangle(cx-6,cy,cx+6,cy,cx,cy-32-8*Math.sin(j))
        }
      }
      if(run.region===3){
        this.siteGlow?.setPosition(x,y-55).setScale(1.02,.92)
        this.lifeRift(x,y,t)
      }else{
        g.fillStyle(0x030a1b,.68).fillEllipse(x,y,47,16)
        g.lineStyle(1.25,color,.77).strokeEllipse(x,y,48,16)
        for(let j=0;j<6;j++){
          const a=j*tau/6+t
          this.gem(g,x+Math.cos(a)*26,lift+Math.sin(a)*8,3,color,.72)
        }
        this.gem(g,x,lift,16,0x101e3b)
        this.gem(g,x,lift,13,color)
        g.fillStyle(0x0e3559,.67).fillTriangle(x,lift-12,x+8,lift,x,lift+13)
        this.gem(g,x-2,lift-5,5,0xf5fff2)
      }
    }
    if(run.targetPoint){
      const {x,y}=run.targetPoint
      const pulse=1+Math.sin(t*8)*.14
      g.lineStyle(1.8,0x95fdeb,.86).strokeEllipse(x,y,41*pulse,20*pulse)
      this.gem(g,x,y,6,0xbcffec)
      for(const side of [-1,1]){
        const edge=x+side*27*pulse
        this.overlay.fillStyle(0xbdffec,.86).fillTriangle(edge,y-6,edge,y+6,edge-side*7,y)
      }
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
      if(run.region===1&&i===0){
        const phase=(t*.7)%1
        g.lineStyle(1.8,0xa2ffff,1-phase).strokeEllipse(x,y,104*phase,42*phase)
        for(let j=0;j<11;j++){
          const dx=Math.sin(j*2.3+t)*34,dy=Math.cos(j*3.5+t*.7)*12
          g.lineStyle(1,0xe6fffa,.25+.21*Math.sin(t*4+j)).lineBetween(x+dx,y+dy,x+dx+10,y+dy)
        }
      }
      if(done) return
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
    const name=this.text(e.x,e.y,this.run.rehearsal?"그림자":foeName(e.type),boss?18:13,0xffe6cd)
    if(boss&&this.run.world.adventure){
      this.dynamic(sprite,'judgment-body',920,720)
      sprite.setScale(.5).setOrigin(.5,.78)
    }else if(boss)sprite.setDisplaySize(315,260)
    else sprite.setVisible(false)
    this.foes.set(e.id,{sprite,name})
    return {sprite,name}
  }

  private tell(t:Strike){
    const g=this.layer
    const glow=this.reduced?.3:.22+.14*Math.sin(this.time*12)**2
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
      if(this.run.world.adventure){
        for(let n=0;n<5;n++){
          const d=t.range*(n+(this.reduced?.5:(this.time*1.7)%1))*.2
          const x=t.x+right.x*d,y=t.y+right.y*d
          for(const s of [-1,1])
            g.lineStyle(2.6,color,.92).lineBetween(x,y,x-right.x*12+s*across.x*.31,y-right.y*12+s*across.y*.31)
        }
      }
    }else if(t.shape==='ring'){
      const band=t.range-(t.inner??t.range*.58)
      g.lineStyle(band,color,glow).strokeCircle(t.x,t.y,t.range-band/2)
      g.lineStyle(2,color,.84).strokeCircle(t.x,t.y,t.range).strokeCircle(t.x,t.y,t.range-band)
    }else{
      g.fillStyle(color,glow).fillCircle(t.x,t.y,t.range)
      g.lineStyle(2,color,.84).strokeCircle(t.x,t.y,t.range)
    }
    if(this.run.world.adventure){
      // Independent timing dial at the attack origin. Gold marks the parry window.
      const p=bound(1-t.time,0,1)
      const dial=this.overlay
      dial.lineStyle(4,0x141227,.68).strokeCircle(t.x,t.y,24)
      if(p>0)dial.lineStyle(3,color,.96).beginPath().arc(t.x,t.y,24,-Math.PI/2,tau*p-Math.PI/2).strokePath()
      this.gem(dial,t.x,t.y-24,t.time<.2?7:4,color)
    }
  }

  private judgmentLight(){
    const {run,backlight:light}=this
    if(!light)return
    const won=run.world.phase==='choice'
    const phase=won?4:run.confronting?0:run.bossPhase
    if(phase!==this.lightPhase){
      this.lightPhase=phase
      const c=this.canvases.get(light)!
      const ink=['#b194ff','#ffbc53','#47ffdd','#ff534e','#fff5b8'][phase]
      c.clearRect(0,0,650,375)
      c.fillStyle=['#160b3638','#35102830','#04273782','#400f3280','#fff2c228'][phase]
      c.fillRect(0,0,650,375)
      glow(c,325,48,322,ink+'78',162)
      glow(c,325,266,261,ink+'39',97)
      const mask=c.createRadialGradient(325,191,100,325,191,360)
      mask.addColorStop(0,'#0a032300')
      mask.addColorStop(1,'#04041ecc')
      c.fillStyle=mask
      c.fillRect(0,0,650,375)
      for(const side of [-1,1]){
        for(let i=0;i<9;i++){
          const x=325+side*(80+100*Math.sin(i*7.1))
          const dest=x+side*(160+75*Math.cos(i*4))
          const beam=c.createLinearGradient(0,0,0,265)
          beam.addColorStop(0,ink+'1c')
          beam.addColorStop(1,ink+'00')
          c.fillStyle=beam
          c.beginPath()
          c.moveTo(x,0);c.lineTo(x+side*12,0);c.lineTo(dest+side*36,270);c.lineTo(dest,270);c.fill()
        }
      }
    }
    if(this.reduced)return
    const duration=phase===1?1.1:.9
    const swell=run.reveal>0?Math.sin(Math.PI*run.reveal/duration):0
    const hit=run.world.shake?Math.max(0,1-(this.time-this.impactAt)/.17):0
    const camera=this.scene.cameras.main
    camera.setZoom(1.3+swell*.085+hit*.014+(won?.052:0))
    if(run.boss&&swell)this.cameraX+=bound(run.boss.x-this.cameraX,-60,60)*swell*.025
    this.cameraX=bound(this.cameraX,-20+480-16*swell,480+20+16*swell)
    light.setAlpha(.78+.16*swell+.045*Math.sin(this.time*2))
  }

  private paintBoss(e:Enemy,sprite:Sprite){
    const {run,layer:g}=this
    const phase=run.bossPhase
    const t=this.reduced?0:this.time
    const won=run.world.phase==='choice'
    const finish=won?bound((this.time-(this.finishedAt??this.time))/1.7,0,1):0
    const p=this.reduced?1:bound((this.time-this.phaseAt)/.75,0,1)
    const wind=e.tell?this.reduced?.38:bound(1-e.tell.time/1.2,0,1):0
    const strike=this.reduced?0:bound(1-(t-this.strokeAt)/.34,0,1)
    const open=Number(e.exposed>0)
    const color=[0,0xffc978,0x7effdf,0xff746c][phase]
    const lift=phase===2?2:5
    const y=e.y+Math.sin(t*2.6)*lift-wind*6+strike*7+open*9
    const sweep=1-Math.pow(1-p,3)
    const recoil=this.reduced?0:Math.max(0,e.flash)
    const fade=1-bound(finish*2,0,1)
    sprite.setPosition(e.x,y-55*finish).setScale(.5*(.6+.4*sweep)*(1+recoil*.32))
      .setAlpha(fade*(.16+.84*sweep)*(1-recoil*2))
      .setDepth(2+e.y/220).setAngle((strike*8-wind*5+recoil*22)*Math.cos(e.angle))
    if(this.repaint){
      const c=this.canvases.get(sprite)!
      c.clearRect(0,0,c.canvas.width,c.canvas.height)
      c.save()
      c.translate(460,720*.78)
      c.scale(2,2)
      if(phase===2)drawCollector(c,t,wind,strike,!!open,run.world.core)
      else{
        c.translate(0,phase===1?-101:-115)
        const size=phase===1?.39:.433
        c.scale(size,size)
        drawSovereign(c,phase===1,{t,wind,strike,open})
      }
      c.restore()
    }
    g.fillStyle(0x040619,.48*fade).fillEllipse(e.x,e.y+3,190-wind*38,44-wind*9)
    g.lineStyle(1.8,open?0xaaffed:color,fade*(.44+wind*.47)).strokeEllipse(e.x,e.y,174+wind*52,53+wind*20)
    if(!won&&!this.reduced&&run.reveal>0){
      const a=run.reveal/(phase===1?1.1:.9)
      for(let i=0;i<32;i++){
        const angle=i*2.4+t*1.6
        const radius=(42+250*a)*(.72+.1*(i%4))
        const x=e.x+Math.cos(angle)*radius,y=e.y-194*(1-a)+Math.sin(angle)*radius*.38
        this.gem(g,x,y,3+i%5,color,Math.sin(a*Math.PI))
      }
    }
    if(won&&!this.reduced){
      const flash=1-Math.abs(finish-.24)*1.32
      const mist=0xffeabd
      const beam=70*Math.sin(finish*Math.PI)
      for(const width of [2,1,.45,.1]){
        g.lineStyle(beam*width,mist,.13*flash/(1+width)).lineBetween(e.x,e.y,e.x,0)
      }
      for(let i=-1;i<=1;i++){
        const x=e.x+i*beam*.82,y=e.y-finish*(i?450:615)
        g.lineStyle(1.5,0xfffbe1,flash*.6).lineBetween(e.x,e.y,x,y)
        this.gem(this.overlay,x,y,9,0xfffbe1,flash)
      }
      g.lineStyle(3,mist,flash).strokeEllipse(e.x,e.y,970*finish,360*finish)
      for(let i=0;i<63;i++){
        const angle=i*2.4+finish*.47
        const radius=finish*(122+(i*79)%324)
        const x=e.x+Math.cos(angle)*radius,y=e.y-77+Math.sin(angle)*radius*.58-finish*110
        this.gem(this.overlay,x,y,(2+i%6)*flash,i%4?mist:0xafffec,1-finish**3)
      }
    }
  }

  private drawFoe(e:Enemy){
    const g=this.overlay
    const {sprite,name}=this.foeSprite(e)
    const boss=e.type==='sovereign'
    const finale=boss&&this.run.world.adventure
    const won=finale&&this.run.world.phase==='choice'
    const visible=this.run.enemies.includes(e)&&(this.run.world.phase==='choice'?won:e.hp>0)&&!this.run.confronting
    sprite.setVisible(visible&&boss)
    name.setVisible(visible&&!boss)
    if(!visible)return
    if(boss){
      const stage=this.run.bossPhase
      const texture=this.texture(stage===1?'merchant':'sovereign')
      if(finale)this.paintBoss(e,sprite)
      else if(sprite.texture.key!==texture)sprite.setTexture(texture)
      const rise=this.run.world.adventure&&!this.reduced?bound((this.time-this.phaseAt)/.78,0,1):1
      const wave=Math.sin(rise*Math.PI)
      const windup=e.tell&&!this.reduced?Math.min(1,e.tell.time*4):0
      if(!finale)sprite.setDisplaySize((276+stage*26)*(1-.13*wave+.044*windup),(228+stage*22)*(1+.15*wave-.06*windup))
      const hue=[0,0xb795ff,0x83e9e6,0xf4ac87][stage]
      if(rise<1){
        this.layer.lineStyle(2.5,hue,1-rise).strokeEllipse(e.x,e.y,40+530*rise,22+204*rise)
        for(let n=0;n<14;n++){
          const a=n*tau/14+rise*.75
          const x=e.x+Math.cos(a)*(110+rise*94),y=e.y-97+Math.sin(a)*(103+rise*104)
          this.layer.lineStyle(4,hue,wave*.77).lineBetween(x,y,x-Math.cos(a)*56*wave,y-Math.sin(a)*56*wave)
          this.gem(this.layer,x,y,10,hue,wave)
        }
      }
      if(!finale)g.lineStyle(1.8,hue,.62).strokeEllipse(e.x,e.y-95,130+stage*34,168+stage*25)
      if(stage>1&&!finale)g.lineStyle(2,hue,.33).strokeEllipse(e.x,e.y-98,188+stage*33,232+stage*17)
      if(stage===3&&finale&&!won){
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
    if(won)return
    const color=e.exposed>0?0xfff3c2:e.marked>0?0x93efcc:hues[e.type]
    const height=boss?177:e.radius*(e.type==='warden'?2.7:2.9)
    const bob=this.reduced?0:Math.sin(this.time*(e.state==='추격'?10:2.6)+e.id)*(e.state==='추격'?4:2.5)
    const x=e.x,y=e.y+bob
    g.fillStyle(0x050410,.72).fillEllipse(x,e.y,e.radius*2.3,e.radius*.56)
    g.lineStyle(1.4,color,e.tell?.91:.46).strokeEllipse(x,e.y,e.radius*2.2,e.radius*.64)
    const turn=this.reduced?0:e.exposed>0?4:e.tell?-6*Math.min(1,e.tell.time*5):Math.sin(this.time)*1.5
    if(!finale)sprite.setPosition(x,y+2).setDepth(2+y/220).setAlpha(e.flash>0 ? .68:1).setAngle(turn)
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
    const colors={wave:0xffe2a6,swing:0xffdb9e,dash:0x9fe9ff,hit:0xffaf9a,critical:0xffedac,parry:0x9efde9,guard:0xb8e9ff,
      heal:0xabffd6,node:0xffe1a4,phase:0xffcc9f,defeat:0xef9195,victory:0xc7ffb9}
    const critical=event.kind==='critical'||event.kind==='parry'
    const discovery=event.kind==='node'&&event.text&&this.run.room.labels?.includes(event.text)
    // The chain diamonds and actor name already show this state. Floating
    // the same message over the name hid the face and the parry countdown.
    const chainFeedback=event.text?.startsWith('사슬 ')&&this.run.soldActors.length>0
    const shownInHud=this.run.world.adventure&&(event.kind==='phase'||discovery||chainFeedback)
    const label=event.text&&!shownInHud?this.text(event.x,event.y-66,event.text,critical?26:19,colors[event.kind]).setDepth(12):undefined
    let baseline=event.y-66
    if(label&&this.run.world.adventure){
      // Reserve a row for each nearby hit. Simultaneous parries, breaks and
      // damage are emitted from a single simulation tick, before the draw pass.
      const rows=[-76,-118,-160,17,-202].map(d=>event.y+d).filter(y=>y>=278&&y<=701)
      const free=rows.find(y=>!this.soldArt.some(({name})=>name.visible&&
        Math.abs(name.x-event.x)<(name.width+label.width)/2+8&&Math.abs(name.y-y)<40)
        &&!this.fx.some(other=>other.label&&
        Math.abs(other.label.x-event.x)<(label.width+other.label.width)/2+8&&
        Math.abs(other.baseline-y)<39))
      if(free===undefined)label.setVisible(false)
      baseline=free??baseline
      label.setY(baseline)
    }
    if(event.kind==='phase')this.phaseAt=this.time
    if(event.kind==='wave'&&!this.run.confronting)this.strokeAt=this.time
    if(this.run.lastBattle&&this.run.world.adventure&&
      (critical||event.kind==='hit'&&event.x===this.run.boss?.x))this.impactAt=this.time
    const source=event as Event & Partial<Companion>
    const partner=source.casting==='dna'?this.run.selected?.being:undefined
    this.fx.push({event,age:0,label,baseline,element:partner&&appearance(partner.dna).element})
    if(event.kind==='defeat'||event.kind==='victory')this.finishedAt=this.time
    if(!this.reduced&&this.run.world.shake&&(critical||event.kind==='phase'))
      this.scene.cameras.main.shake(critical?130:260,critical?.0035:.006)
    if(!this.reduced&&event.kind==='phase'&&!this.run.world.adventure)this.scene.cameras.main.flash(350,255,175,111,true)
  }

  private flourish(effect:Effect,t:number){
    const {element}=effect
    const e=effect.event as Event & Partial<Companion>
    const a=e.angle??0,x=e.x,y=e.y-29
    const hero=e.slot===-1
    const skill=hero?e.casting:'attack'
    const color=skill==='r'?0xffd584:skill==='q'?0x85dfff:skill==='e'?0xb1ffc3:e.hue??0xffd79e
    const s=Math.min(1,t*1.65),opacity=(1-t*t)*(hero?.9:.64)
    const g=this.overlay
    if(skill==='q'||skill==='dna'){
      const dx=Math.cos(a),dy=Math.sin(a)
      const d=(skill==='q'?220:181)*(1-(1-s)**2)
      const u=x+d*dx,v=y+d*dy
      const length=Math.min(d,76)
      for(const side of [-1,1]){
        const width=side*12
        g.fillStyle(color,.41*opacity).fillTriangle(u+dx*8,v+dy*8,u-dy*width-dx*18,v+dx*width-dy*18,u-dx*length,v-dy*length)
      }
      g.lineStyle(3,0xfffce5,opacity).lineBetween(u,v,u-dx*length,v-dy*length)
      this.gem(g,u,v,13,color,opacity)
      this.gem(g,u,v,8,0xfffeea,opacity)
      if(element){
        for(let i=0;i<8;i++){
          const side=i%2?1:-1
          const l=i*23+5
          const xx=x+dx*l-dy*side*(16+30*s),yy=y+dy*l+dx*side*(16+30*s)
          if(element==='ember'||element==='stone'){
            const h=element==='stone'?16+26*s:42-33*s
            const w=element==='stone'?10:5
            g.fillStyle(color,opacity*.78).fillTriangle(xx-w,yy,xx+w,yy,xx+side*6,yy-h)
            g.lineStyle(1.6,0xfffbea,opacity).lineBetween(xx-w,yy,xx+side*6,yy-h)
          }else if(element==='tide'||element==='bloom'){
            if(element==='tide')g.lineStyle(1.7,color,opacity).strokeEllipse(xx,yy,s*38,s*19)
            else for(let n=0;n<4;n++)
              this.gem(g,xx+Math.cos(n*1.57+s)*8,yy+Math.sin(n*1.57+s)*8,6,color,opacity)
          }else if(element==='gale'){
            g.lineStyle(2,color,opacity).beginPath().arc(xx,yy,27,a-1+s,a+1+s).strokePath()
          }else{
            this.gem(g,xx,yy,8,color,opacity)
            g.lineStyle(1.3,color,opacity*.57).lineBetween(xx,yy,u,v)
          }
        }
      }
    }
    if(skill==='r'||skill==='e'){
      const radius=(skill==='r'?274:145)*(1-(1-s)**3)
      this.layer.lineStyle(9,color,.22*opacity).strokeCircle(x,e.y,radius)
      this.layer.lineStyle(2,color,opacity).strokeCircle(x,e.y,radius)
      if(skill==='r'){
        for(let i=0;i<14;i++){
          const theta=i*tau/14+.14*s
          const u=x+Math.cos(theta)*radius,v=e.y+Math.sin(theta)*radius
          const len=104*Math.sin(t*Math.PI)
          this.layer.lineStyle(2.3,color,opacity).lineBetween(u,v,u,v-len)
          this.gem(this.layer,u,v-len,9,color,opacity)
        }
      }
    }
    // The return cut reverses the blade. The finisher adds a second edge.
    const dir=hero&&e.combo===2?-1:1
    const finishing=hero&&skill==='attack'&&!e.combo
    const radius=(hero?finishing?124:100:61)+s*13
    const reach=finishing?1.54:1.04
    const head=a+dir*reach*(2*Math.min(1,s*1.53)-1)
    for(let i=0;i<12;i++){
      const trail=.13*i*dir,theta=head-trail
      const width=(1-i/12)*(hero?9:6)
      const stroke=(r:number,size:number,c:number,ink:number)=>{
        const start=dir===1?theta-.147:theta
        g.lineStyle(size,c,opacity*ink).beginPath().arc(x,y,r,start,start+.15).strokePath()
      }
      stroke(radius,width+6,color,.15)
      stroke(radius,width,color,.85)
      stroke(radius+width*.5,1.75,0xfffdea,.98)
      if(finishing)stroke(radius-13,2.6,0xffd38e,.78)
    }
    this.gem(g,x+Math.cos(head)*radius,y+Math.sin(head)*radius,10,color,opacity)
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
      if(e.kind==='wave'&&e.strike){
        const q=e.strike
        const ink=e.hue??(q.parryable===false?0xff7856:0xb4eaff)
        const p=1-(1-t)**3
        const k=1-p
        if(q.shape==='ray'){
          const dx=Math.cos(q.angle),dy=Math.sin(q.angle)
          for(const n of [-1,0,1]){
            const offset=n*(q.width??43)*p
            const u=q.x-dy*offset,v=q.y+dx*offset
            this.layer.lineStyle(n?3:14,ink,k*.95).lineBetween(u,v,u+dx*q.range,v+dy*q.range)
          }
        }else{
          const r=q.inner??0
          this.layer.lineStyle(3+12*k,ink,.8*k).strokeCircle(q.x,q.y,r+(q.range-r)*p)
          for(let i=0;i<15;i++){
            const a=i*tau/15,d=r+(q.range-r)*(.7+.1*(i%4))*p
            this.gem(this.layer,q.x+Math.cos(a)*d,q.y+Math.sin(a)*d,9*k,ink,k)
          }
        }
        return true
      }
      if(e.kind==='swing'){
        if(this.run.world.adventure){
          this.flourish(effect,t)
          return true
        }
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
        if(this.run.world.adventure&&(e.kind==='critical'||e.kind==='parry'||e.kind==='guard'||e.kind==='hit')){
          if(e.kind==='guard'&&e.text==='사슬 잠김'){
            // A single ripple at the feet leaves the original silhouette clear.
            g.lineStyle(2,color,alpha*.8).strokeEllipse(e.x,e.y,60+t*54,19+t*21)
            return true
          }
          const x=e.x,y=e.y-45
          const power=Math.max(0,1-elapsed/.36)
          if(power>0){
            const impact=e.kind==='critical'||e.kind==='parry'
            if(e.kind==='parry'||e.kind==='guard'){
              g.lineStyle(4*power,color,power).strokeCircle(x,y,36+28*(1-power))
              g.lineStyle(1.4,0xfffbe9,power).strokeCircle(x,y,43+28*(1-power))
            }
            this.gem(g,x,y,(impact?44:27)*power,0xffffe5,power)
            for(let i=0;i<(impact?14:7);i++){
              const angle=i*2.399+(e.angle??0)
              const dx=Math.cos(angle),dy=Math.sin(angle)
              const d=19+(1-power)*(50+13*(i%4))
              g.lineStyle(i%2?2:3,i%3?color:0xfffffa,power).lineBetween(x+dx*d,y+dy*d,x+dx*(d+25*power),y+dy*(d+25*power))
            }
          }
          return true
        }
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
    if(this.backlight)this.judgmentLight()
    this.scene.cameras.main.centerOn(this.cameraX,this.cameraY)
    this.layer.clear()
    this.overlay.clear()
    const frame=Math.floor(this.time*30)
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
        this.drawAnimal(this.actors[i],c.being,c.x,c.y,c.angle,dt,c.action>0,i)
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
        this.drawAnimal(result,sold.being,sold.x,sold.y,sold.angle,dt,!!sold.tell,i)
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
    const focus=run.lockedTarget
    if(focus&&!run.finished){
      const width=2*(focus.radius+14)+Math.sin(this.time*5)*4
      this.layer.lineStyle(2.6,0xffef99,.97).strokeEllipse(focus.x,focus.y,width,width*.44)
      this.gem(this.overlay,focus.x,focus.y+width*.22,5,0xffef99,.98)
    }
    for(const e of run.enemies)this.drawFoe(e)
    for(const [id, sheet] of this.foes){
      if(run.enemies.some(e=>e.id===id))continue
      sheet.sprite.destroy()
      sheet.name.destroy()
      this.foes.delete(id)
    }
    if(!this.reduced){
      if(this.sunset){
        const day=run.world.core/100
        this.sunset.setAlpha(.09+day*.27+Math.sin(this.time*.63)*.06)
          .setPosition(480+Math.sin(this.time*.27)*63,242+29*Math.sin(this.time*.23))
      }
      const center:Point=run.active
      this.fog.forEach((cloud,i)=>{
        cloud.x=((cloud.x+(6+i%8)*dt)%run.edge+run.edge)%run.edge
        cloud.alpha=.07+.035*Math.sin(this.time*.4+i)
      })
      for(let i=0;i<48;i++){
        const x=(run.world.adventure?480:Math.floor(center.x/240)*240)-720+(i*107.41+this.time*(5+i%5))%1480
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
