import { drawFamiliar, familiarHeight, familiarWidth } from './art/familiars.ts'
import { appearance } from './dna-appearance.ts'
import { stage, type Being } from './engine.ts'

type Frame = { cutX:number; cutY:number; cutWidth:number; cutHeight:number }
type Look = ReturnType<typeof appearance>
const cache = new WeakMap<CanvasImageSource,Map<string,HTMLCanvasElement>>()

// Face landmarks of the shared amber, cyan and violet growth sheets, after the frame alpha trim.
const faces = [
  [[.56,.133],[.59,.098],[.59,.095]],
  [[.59,.137],[.57,.110],[.61,.107]],
  [[.56,.156],[.61,.126],[.62,.116]],
]

function strand(c:CanvasRenderingContext2D, look:Look, x:number, y:number, unit:number) {
  const styles={
    wave:[-.91,-.63,-.83,.24,-.72,.5],
    braid:[-.78,-.64,-.56,.29,-.57,.95],
    crop:[-.72,-.69,-.56,-.19,-.28,-.01],
    crest:[-.62,-1.08,-.32,-.57,-.55,.07],
    bob:[-.86,-.68,-.99,.27,-.48,.31],
    ponytail:[-.76,-.62,-1.09,.17,-.87,.75],
  }
  const [ax,ay,bx,by,ex,ey]=styles[look.hairShape]
  c.save()
  c.translate(x,y)
  c.scale(unit,unit)
  const pigment=c.createLinearGradient(-1,-.7,.6,.95)
  pigment.addColorStop(0,look.hairAccent)
  pigment.addColorStop(1,look.hair)
  c.strokeStyle=pigment
  c.lineCap='round'
  c.lineWidth=look.hairShape==='bob'?.42:look.hairShape==='crop'?.19:.29
  c.beginPath()
  c.moveTo(-.11,-.58)
  c.bezierCurveTo(ax,ay,bx,by,ex,ey)
  c.stroke()
  if(look.hairShape==='braid'||look.hairShape==='ponytail'){
    c.strokeStyle=look.outfitTrim
    c.lineWidth=.075
    c.beginPath()
    c.moveTo(ex-.13,ey-.2)
    c.lineTo(ex+.13,ey-.15)
    c.stroke()
  }
  c.restore()
}

function feature(c:CanvasRenderingContext2D, look:Look, x:number, y:number, unit:number, age:number) {
  c.save()
  c.translate(x,y)
  c.scale(unit,unit)
  c.fillStyle=look.skin
  c.strokeStyle=look.skinShade
  c.lineWidth=.045
  if(look.race==='elf'){
    c.beginPath()
    c.moveTo(-.36,-.08)
    c.quadraticCurveTo(-.61,-.20,-.87,-.32)
    c.quadraticCurveTo(-.71,.04,-.39,.11)
    c.closePath()
    c.fill()
    c.stroke()
  }else if(look.race==='forged'){
    c.fillStyle=look.outfitAccent
    c.strokeStyle=look.outfitTrim
    c.beginPath()
    c.moveTo(-.67,-.15)
    c.lineTo(-.42,-.26)
    c.lineTo(-.30,-.11)
    c.lineTo(-.39,.20)
    c.lineTo(-.59,.23)
    c.closePath()
    c.fill()
    c.stroke()
  }else if(look.race==='spirit'){
    c.fillStyle=look.auraColor
    c.shadowColor=look.auraColor
    c.shadowBlur=unit*.24
    for(const [dx,dy,r] of [[-.54,.08,.076],[-.72,-.01,.048],[-.78,-.18,.035]]){
      c.beginPath()
      c.arc(dx,dy,r,0,Math.PI*2)
      c.fill()
    }
    c.shadowBlur=0
  }
  c.fillStyle=look.eyes
  c.globalAlpha=age===1?.82:.91
  c.beginPath()
  c.ellipse(.27,.075,.057,.031,-.10,0,Math.PI*2)
  c.ellipse(.47,.061,.037,.023,-.15,0,Math.PI*2)
  c.fill()
  c.restore()
}

function garment(c:CanvasRenderingContext2D, look:Look, x:number, y:number, unit:number, height:number) {
  c.save()
  c.translate(x,y)
  c.scale(unit,unit)
  const length=height/unit
  c.lineCap='round'
  c.lineJoin='round'
  c.strokeStyle=look.outfitTrim
  c.lineWidth=.065
  c.globalAlpha=.87
  c.fillStyle=look.outfitAccent
  if(look.outfit==='armored'){
    c.beginPath()
    c.moveTo(-.51,.15)
    c.lineTo(.05,-.10)
    c.lineTo(.34,.31)
    c.lineTo(.17,.66)
    c.lineTo(-.27,.57)
    c.closePath()
    c.fill()
    c.stroke()
  }else if(look.outfit==='woven'){
    for(let i=0;i<4;i++){
      c.beginPath()
      c.moveTo(-.4,i*.18)
      c.lineTo(-.20,.20+i*.18)
      c.lineTo(.11,i*.18)
      c.stroke()
    }
  }else{
    c.beginPath()
    if(look.outfit==='robed'){
      c.moveTo(-.44,.12)
      c.quadraticCurveTo(-.20,length*.45,-.48,length*.69)
      c.moveTo(-.15,.05)
      c.quadraticCurveTo(.16,length*.45,-.03,length*.64)
    }else{
      c.moveTo(-.55,-.05)
      c.lineTo(.43,.79)
      c.moveTo(-.58,.22)
      c.lineTo(.33,1.01)
    }
    c.stroke()
  }
  c.restore()
}

function aura(c:CanvasRenderingContext2D, look:Look, w:number, h:number, age:number) {
  const x=w*.52, y=age===0?h*.56:h*.61, r=Math.min(w,h)*.46
  c.save()
  c.strokeStyle=look.auraColor
  c.fillStyle=look.auraColor
  c.lineWidth=Math.max(1,w*.009)
  c.globalAlpha=age===0?.75:.36
  c.beginPath()
  if(look.aura==='sigil'){
    c.ellipse(x,y,r,r*(age===0?.9:.48),-.38,0,Math.PI*2)
    c.moveTo(x-r*.96,y)
    c.lineTo(x,y-r*.86)
    c.lineTo(x+r*.96,y)
    c.lineTo(x,y+r*.83)
    c.closePath()
  }else if(look.aura==='ribbon'){
    c.moveTo(x-r,y+r*.45)
    c.bezierCurveTo(x-r*.7,y-r*.96,x+r*.86,y+r*.8,x+r,y-r*.52)
    c.bezierCurveTo(x+r*.87,y+r*.91,x-r*.5,y-r*.69,x-r,y+r*.45)
  }else if(look.aura==='mist'){
    c.ellipse(x,y+r*.18,r,r*.33,-.12,.4,Math.PI*1.53)
    c.moveTo(x+r*.90,y+r*.61)
    c.ellipse(x,y+r*.33,r*.94,r*.27,.11,0,Math.PI*1.3)
  }else{
    for(let i=0;i<5;i++){
      const theta=i*2.39+.5
      const px=x+Math.cos(theta)*r*.88, py=y+Math.sin(theta)*r
      const d=r*(i%2===0?.10:.057)
      c.moveTo(px-d,py)
      c.lineTo(px,py-d*1.5)
      c.lineTo(px+d,py)
      c.lineTo(px,py+d*1.5)
      c.closePath()
    }
  }
  c.stroke()
  c.restore()
}

export function dnaPortrait(source:CanvasImageSource, frame:Frame, being:Being):HTMLCanvasElement {
  const {cutX,cutY,cutWidth:w,cutHeight:h}=frame
  const age=stage(being)
  const key=[being.adventure,being.dna.id,age,cutX,cutY,w,h].join(':')
  const saved=cache.get(source)
  const existing=saved?.get(key)
  if(existing)return existing
  const remember=(art:HTMLCanvasElement)=>{
    const frames=saved??new Map<string,HTMLCanvasElement>()
    if(frames.size>=48){
      const oldest=frames.keys().next().value
      if(oldest!==undefined)frames.delete(oldest)
    }
    frames.set(key,art)
    if(!saved)cache.set(source,frames)
    return art
  }
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  const c=canvas.getContext('2d')!
  const look=appearance(being.dna)
  if(being.adventure){
    const scale=[2,2.25,2.75,3.2][age]
    canvas.width=Math.round(familiarWidth*scale)
    canvas.height=Math.round(familiarHeight*scale)
    c.translate(canvas.width/2,canvas.height)
    c.scale(scale,scale)
    drawFamiliar(c,being)
    return remember(canvas)
  }
  const figure=document.createElement('canvas')
  figure.width=w
  figure.height=h
  const f=figure.getContext('2d')!
  const [fx,fy]=faces[being.dna.affinity][Math.max(0,age-1)]
  const unit=h*(age===1?.145:.119)
  const widthFactor={slender:.91,balanced:1,stout:1.08,towering:.95}[look.silhouette]
  const heightFactor={slender:.97,balanced:1,stout:.952,towering:1}[look.silhouette]
  const drawX=(w-w*widthFactor)/2,drawY=h-h*heightFactor
  const x=drawX+fx*w*widthFactor,y=drawY+fy*h*heightFactor
  f.drawImage(source,cutX,cutY,w,h,drawX,drawY,w*widthFactor,h*heightFactor)
  f.globalCompositeOperation='source-atop'
  if(age===0){
    f.globalAlpha=.37
    f.fillStyle=look.auraColor
    f.fillRect(0,0,w,h)
  }else{
    const cloth=f.createLinearGradient(0,h*.17,w,h*.94)
    cloth.addColorStop(0,'transparent')
    cloth.addColorStop(.24,look.outfitAccent+'55')
    cloth.addColorStop(.64,look.outfitColor+'85')
    cloth.addColorStop(1,'transparent')
    f.fillStyle=cloth
    f.fillRect(0,h*.16,w,h)
    const head=f.createRadialGradient(x-unit*.30,y-unit*.29,unit*.10,x-unit*.30,y-unit*.29,unit*.72)
    head.addColorStop(0,look.hair+'d5')
    head.addColorStop(.65,look.hairAccent+'81')
    head.addColorStop(1,'transparent')
    f.fillStyle=head
    f.fillRect(x-unit,y-unit,unit*1.25,unit*1.58)
    const skin=f.createRadialGradient(x+unit*.24,y+unit*.18,unit*.08,x+unit*.24,y+unit*.18,unit*.36)
    skin.addColorStop(0,look.skin+'8d')
    skin.addColorStop(.57,look.skinShade+'52')
    skin.addColorStop(1,'transparent')
    f.fillStyle=skin
    f.fillRect(x-unit*.29,y-unit*.35,unit*.98,unit*.84)
    garment(f,look,x-unit*.05,y+unit*.73,unit,h*.72)
  }
  aura(c,look,w,h,age)
  if(age>0)strand(c,look,x,y,unit)
  c.drawImage(figure,0,0)
  if(age>0)feature(c,look,x,y,unit,age)
  return remember(canvas)
}
