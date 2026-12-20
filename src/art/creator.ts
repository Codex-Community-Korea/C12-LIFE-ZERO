// All poses share the same rig, pigments and foot anchor, including the selector close-up.
import { canvas, ellipse, glow, gradient, path, poly, star, type Pen } from './paint.ts'
import { halo } from './figures.ts'
import type { Companion } from '../action.ts'

type Form = 'female'|'male'
const ink='#151127', gold='#ffd393', rim='#fff5d8'
const portraits = new Map<Form,string>()

function crown(c:Pen, female:boolean, back:boolean, wind:number) {
  const aurora=gradient(c,-29,18,female?['#fff7dc','#a0acde','#5e5180']:['#fff4d6','#deb482','#95606a'])
  const skin=gradient(c,-9,13,['#bc7160','#ffdbb7','#ffedcf'])
  const brass=gradient(c,-36,0,['#fff9dc','#ffd890','#af604a','#5e2838'])
  c.save()
  c.lineJoin='round'
  if(female){
    for(let i=0;i<5;i++){
      c.save()
      c.translate(-10-i*1.6,4-i*2.7)
      c.rotate(.05+i*.095+wind*.08)
      path(c,'M0 -7Q-11 24 -47 35Q-8 35 6 5L11 -9Z',aurora,'#52517e',.5)
      path(c,'M0 1Q-10 30 -46 35Q-12 32 3 4',rim)
      c.restore()
    }
  }
  path(c,'M-15 5L-7 11 -8 20 9 18 8 9 17 3 18 -9 -16 -11Z','#ac6150',ink,.7)
  path(c,female?'M-12 -10C-14 0 -5 11 6 15Q14 14 17 6L18 -10Z':
    'M-13 -10L-8 7 3 15 11 14 17 6 17 -9Z',skin,ink,.7)
  if(!back){
    for(const x of [4,15]){
      c.save(); c.translate(x,1)
      if(x>12)c.scale(-.53,1)
      path(c,'M-5 -1Q0 -3 4 0L2 3Q-1 4 -4 1Z','#fffef1')
      ellipse(c,1,.9,2.15,2.66,'#175c73')
      ellipse(c,1,.45,1,1.74,ink)
      ellipse(c,1.8,.6,.71,.8,rim)
      path(c,'M-6 -2Q-1 -3 4 0Q-1 -1 -4 1Z',ink)
      path(c,'M-5 -5L4 -3 4 -2 -4 -4Z','#5d3039')
      c.restore()
    }
    path(c,'M10 3L11 6 9 6M6 9L10 9',undefined,'#bd725a',.55)
  }
  path(c,'M-16 5L-24 -2 -10 -2 -8 8Z','#eaaa89',ink,.6)
  path(c,'M-15 10L-23 10 -21 3 -27 5 -21 -7 -25 -4Q-23 -30 -2 -25Q17 -27 21 -12L23 -3 19 -5 14 -11 13 -4 8 -9Q2 -5 -3 -4L0 -9Q-6 -3 -6 7L-12 1Z',aurora,ink,1)
  if(back)path(c,'M-20 -10L17 -9 20 7 14 6 12 14 7 12 2 17 -6 11 -14 14Z',aurora)
  for(const x of [-15,-9,-3,3,9]){
    path(c,'M'+x+' -20q3 9 -6 15q7 -3 9 -13Z','#fff9e3a9')
  }
  if(female&&!back)path(c,'M-12 -10Q-14 8 -1 19L-7 16 -4 23Q-17 14 -16 -6',aurora,ink,.45)
  // The broken ring and four-pointed star repeat on the cloak clasp and blade.
  path(c,'M-19 -3Q-27 -14 -27 -30L-13 -16 -10 -28 1 -17 9 -34 14 -18 21 -26 18 -10 8 -6 -8 -12Z',brass,ink,.8)
  path(c,'M-24 -23L-13 -12 -10 -20 1 -13 8 -26 10 -13 16 -17 16 -13 7 -9 -7 -15 -17 -10Z','#592841')
  path(c,'M-25 -28Q-22 -12 -15 -7M-10 -26L-10 -19M9 -30L8 -20',undefined,rim,.95)
  star(c,7,-13,6,rim)
  star(c,-16,-7,4.5,gold)
  ellipse(c,-13,5,1.5,1.5,gold)
  star(c,-13,10,3.6,'#87ffff')
  c.restore()
}

function mantle(c:Pen, female:boolean, back:boolean, wind:number) {
  const cloak=gradient(c,-64,55,female?['#45548b','#302851','#160f2e']:['#552541','#351630','#140e22'])
  const lapel=gradient(c,-58,23,['#f7d49d','#f4ecdc','#8b7898','#322540'])
  const metal=gradient(c,-67,-42,['#ffebbc','#ad654a','#50213d','#18213d'])
  c.save()
  c.translate(0,2)
  c.rotate(wind*.08)
  path(c,'M-17 -51Q-37 5 -76 8L-49 8 -69 21 -52 19Q-59 35 -78 40Q-36 40 -3 28L27 37Q13 12 19 -47Z',cloak,gold,1.35)
  path(c,'M-19 -37Q-20 -2 -66 23Q-34 17 -9 -8L-23 19Q-4 10 -1 -3Z','#090f28a6')
  path(c,'M-33 21Q-54 37 -69 37M-39 27L-44 34 -29 28',undefined,gold,1.55)
  c.restore()
  path(c,'M-17 -55L14 -54 12 -20 27 18 10 9 3 31 -12 15 -34 26 -15 -12Z',cloak,gold,1)
  path(c,'M-12 -56L14 -52 7 -32 24 17 3 -3 -15 11 -6 -24 -16 -47Z',lapel,ink,1)
  path(c,'M-15 -51L5 -36 15 -46 13 -31 7 -23 13 -15 -14 -9 -10 -21Z',metal,gold,1.15)
  path(c,'M-10 -56L5 -49 13 -53 7 -33Z','#253054',gold,.85)
  path(c,'M-15 -17L13 -23 15 -19 -14 -10Z',ink,gold,.9)
  if(back)path(c,'M-18 -52L17 -54Q13 -23 19 22L3 10 -35 24 -13 -13Z',cloak,gold,1.2)
  path(c,'M-12 -65Q-6 -55 13 -60L17 -64 18 -53Q5 -43 -23 -53Z',female?'#547dac':'#bf384f',gold,1)
  star(c,back?0:6,-44,8,gold)
  star(c,back?0:6,-44,5,'#d9ffff')
  c.save(); c.translate(0,-76); crown(c,female,back,wind); c.restore()
}

function arm(c:Pen,x:number,tilt:number,near:boolean) {
  c.save()
  c.translate(x,-48)
  c.rotate(tilt)
  path(c,'M-7 -3L8 -2 5 18 8 29 3 36 -4 33 -8 18Z',gradient(c,-9,33,['#574d70','#13182c','#312442']),ink,1.4)
  path(c,'M-8 13L6 18 7 28 -6 24Z','#564355',gold,.9)
  path(c,'M-11 6Q-10 -14 7 -8L10 -3 9 6 -3 3 -12 12Z',gradient(c,-10,9,[rim,gold,'#8e4b3f',ink]),ink,1)
  if(near)star(c,-2,-3,4,rim)
  c.restore()
}

function sword(c:Pen,tilt:number,blade:number,lit:boolean) {
  c.save()
  c.translate(-14,-48)
  c.rotate(tilt)
  c.translate(0,30)
  c.rotate(blade-tilt)
  path(c,'M-2 18L-2 -11 2 -11 2 18Z',ink,gold,1)
  if(lit)glow(c,0,-48,18,'#90dfffc9',64)
  path(c,'M0 -92L6 -63 5 -17 0 -7 -5 -17 -6 -63Z',gradient(c,-91,-12,[rim,'#93fcff','#2989b8',ink]),rim,1)
  path(c,'M0 -85L0 -12 -5 -29Z',rim)
  path(c,'M-16 -17L0 -11 16 -17 9 -9 0 -5 -10 -9Z',gold,ink,1)
  star(c,0,-11,6,rim)
  c.restore()
}

export function creatorPortrait(gender:Form) {
  const found=portraits.get(gender)
  if(found)return found
  const c=canvas(480,560)
  c.translate(240,193)
  glow(c,0,0,225,'#ffaf6b61')
  halo(c,0,0,160,'#ffde9fba')
  c.scale(4.8,4.8); c.translate(0,76)
  arm(c,16,-.44,false)
  mantle(c,gender==='female',false,.5)
  arm(c,-14,.14,true)
  const url=c.canvas.toDataURL()
  portraits.set(gender,url)
  return url
}

// Two-link legs solve for planted ankles. Each half stride has a planted
// phase and a rounded recovery phase. Feet are drawn parallel to the ground.
function leg(c:Pen,side:number,hipY:number,step:number,lift:number,vertical:number) {
  const hip=side*7
  const ankle=side*12+step*(1-.65*Math.abs(vertical))
  const sole=step*vertical*.19-lift
  const dx=ankle-hip,dy=sole-9-hipY
  const stretch=Math.hypot(dx,dy)
  const bend=Math.sqrt(Math.max(0,27**2-(stretch*.5)**2))/Math.max(1,stretch)
  const knee=hip+dx/2+dy*bend,kneeY=hipY+dy/2-dx*bend
  c.save()
  c.lineCap='round'
  for(const [color,width] of [[ink,14],[side<0?'#443b58':'#261e40',11]] as const)
    poly(c,[hip,hipY,knee,kneeY,ankle,sole-8],undefined,color,width)
  poly(c,[knee-6,kneeY-5,knee+6,kneeY-1,ankle+4,sole-7,ankle-5,sole-10],'#573c54',gold,1)
  c.translate(ankle,sole)
  c.rotate(lift*.016)
  path(c,'M-6 -11L4 -10Q6 -5 14 -5L16 0 -6 0Z','#23162e',ink,1.4)
  path(c,'M-6 -1L15 -1M-6 -9L5 -7',undefined,gold,1)
  c.restore()
}

export function drawCreator(c:Pen, gender:Form, hero:Companion, time:number, speed:number, result:'victory'|'defeat'|undefined, elapsed:number, stride=0) {
  const back=Math.sin(hero.angle)<-.62
  const wind=Math.sin(time*3)
  const pace=Math.min(speed/180,1)
  const scissor=Math.sin(stride)
  const step=pace*scissor
  const attack=hero.action>0&&!hero.guarding&&hero.dash<=0
  const interacting=attack&&hero.casting==='interact'
  const casting=attack&&hero.casting!=='attack'
  const combo=hero.combo
  const strike=1-Math.min(1,hero.action/.22)
  const swing=boundStrike(strike)
  const hit=hero.flash>0?hero.flash*4:0
  const fall=result==='defeat'?Math.min(elapsed*2.4,1):0
  const victory=result==='victory'?Math.min(elapsed*2.8,1):0
  const lean=hero.dash>0?.57:hero.guarding?.18:attack?.31*Math.sin(strike*Math.PI)-.13*(1-swing):pace*.2
  const waist=-46+wind*1.2+Math.cos(stride*2)*pace*3+(hero.guarding?7:0)+(hero.dash>0?9:0)+fall*35
  c.save()
  for(const side of [1,-1])
    leg(c,side,waist-3,side*step*23,Math.max(0,side*Math.cos(stride))*pace*17,Math.sin(hero.angle))
  c.translate(0,waist)
  c.rotate(-fall*1.16)
  c.rotate(lean-hit*.28)
  const tilt=hero.guarding?-1.38:casting?-.68:attack?.24-1.82*Math.sin(strike*2.6):.52*step+.05
  const blade=hero.guarding?.15:victory>0?1.9-2.1*victory:attack&&!casting?
    (combo===2?2.8-swing*3:combo===0?-.85+swing*3.54:-.56+swing*2.9):1.98+wind*.085-.42*step
  arm(c,15,interacting?-1.1:casting?-2.2:-.45-.52*step,false)
  mantle(c,gender==='female',back,wind+pace*2.75+step*1.25)
  arm(c,-14,tilt,true)
  sword(c,tilt,blade,attack||hero.guarding||victory>0)
  if(casting){
    const x=interacting?42:50,y=interacting?-37:-66
    glow(c,x,y,45,'#8cffffdf')
    star(c,x,y,13,rim)
  }
  c.restore()
}

function boundStrike(t:number) {
  const u=Math.min(1,Math.max(0,(t-.13)/.61))
  return u*u*(3-2*u)
}
