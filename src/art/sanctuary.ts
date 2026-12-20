import { canvas, ellipse, glow, gradient, path, poly, star, tau, type Pen } from './paint.ts'
import { halo } from './figures.ts'
import type { ActionRun } from '../action.ts'
import { randomStream } from '../engine.ts'

// World-space matte. The same cliff shelf returns at different times of day.
// The playable area is framed by the treeline above and gnarled roots below.
const gold='#eac991', dark='#101124'
type Dice=()=>number
function tree(c:Pen, rnd:Dice, x:number,y:number,size:number,life:number,pink=false) {
  c.save()
  c.translate(x,y)
  c.scale(size,size)
  glow(c,0,0,85,'#010916a8',21)
  const knots=gradient(c,-121,4,['#242134','#342038','#5f4344','#181727'])
  path(c,'M-58 3Q-9 0 -11 -27Q-5 -52 -42 -62L-64 -82 -36 -68 -9 -57 -23 -104 -9 -89 4 -97 14 -132 12 -92 2 -81 -1 -51 34 -82 66 -86 38 -74 52 -63 31 -71Q-17 -30 21 -9L53 0 29 -2 13 -6 23 6 5 -2 -8 2 -24 8 -17 -2Z',knots,dark,1.4)
  path(c,'M-46 1Q-10 0 -6 -23Q-6 1 -46 1M-3 -41L-5 -55 -33 -66 -7 -60 -15 -83 -4 -73ZM42 -2Q-3 -11 7 -43Q2 -21 42 -2','#d19b7166')
  const leaves=pink?['#593054','#805277','#a66e9d','#f6b3bd']:['#101d33','#1c3040','#2e5255','#4f7669']
  for(let i=0;i<18;i++){
    const a=i*2.399, d=rnd()*60, px=Math.cos(a)*d*1.3, py=-95+Math.sin(a)*d*.69
    if(rnd()>.30+life*.8)continue
    for(let j=0;j<68;j++){
      const layer=Math.floor(j/17)
      const r=rnd()*25, b=rnd()*tau
      const u=px+Math.cos(b)*r,v=py+Math.sin(b)*r*.51-layer*3
      c.globalAlpha=.42+rnd()*.43
      ellipse(c,u,v,(6-layer*1.2)*(.4+rnd()),(6-layer*1.4),leaves[layer])
    }
  }
  c.globalAlpha=1
  if(pink){
    glow(c,0,-78,94,'#ff99be5e')
    for(let i=0;i<11;i++){
      const u=rnd()*102-51,v=-74+rnd()*22
      poly(c,[u,v-20,u,v],undefined,gold,.65)
      star(c,u,v,2+rnd()*5)
    }
  }
  c.restore()
}
function spire(c:Pen,x:number,y:number,h:number,tint:string) {
  c.save()
  c.translate(x,y)
  c.scale(h/100,h/100)
  glow(c,0,0,65,'#05051cb3',19)
  path(c,'M-25 3L-29 -9 -14 -20 -14 -81 -5 -96 15 -101 16 -14 32 -7 27 2Z',gradient(c,-100,4,['#604d63','#272236','#563e51','#20192b']),dark,1.25)
  path(c,'M-14 -80L-5 -96 15 -101 5 -72Z','#7d6570')
  path(c,'M5 -72L15 -101 16 -14 32 -7 6 -8Z','#171529')
  path(c,'M-23 -11L-15 -19 17 -14 22 -10M-14 -71L6 -64 14 -74M-9 -61L-8 -19',undefined,'#b68468',1.3)
  glow(c,-3,-46,27,tint+'5d')
  star(c,-3,-46,10,tint)
  c.restore()
}

function fire(c:Pen){
  glow(c,0,0,100,'#ff9f4c88',33)
  for(let j=0;j<7;j++){
    c.save()
    c.translate((j-3)*6,-6)
    c.rotate(j%2?.85:-.7)
    ellipse(c,0,0,5,18,'#301f28','#cd7655',1)
    c.restore()
  }
  glow(c,0,-32,76,'#ff7724cf')
  path(c,'M-9 -4Q-27 -9 -17 -46L-9 -34Q7 -43 -3 -67Q18 -52 9 -36L18 -42Q26 -20 10 -4Z','#ff9652')
  path(c,'M-9 -5Q-16 -12 -5 -33L-3 -17Q11 -24 9 -44Q17 -20 6 -5Z','#fff7ba')
}

function monument(c:Pen,rnd:Dice,day:number,i:number) {
  glow(c,0,0,68,'#090719a8',19)
  if(day===1){
    if(i===0){
      glow(c,0,0,100,'#55d3de82',49)
      ellipse(c,0,0,60,25,gradient(c,-25,20,['#15485f','#39a7a5','#24415a']),'#b4e5d2',1.25)
      for(let j=0;j<36;j++){
        const a=rnd()*tau
        ellipse(c,Math.cos(a)*60,Math.sin(a)*25,4+rnd()*6,3+rnd()*6,'#324553','#677275',.7)
      }
      for(let j=0;j<5;j++)ellipse(c,0,2,j*8+3,j*3+1,undefined,'#a4faffba',.9)
      glow(c,0,-7,31,'#bbfffa',54)
    }else if(i===1)tree(c,rnd,0,0,.85,1,true)
    else fire(c)
  }else if(day===2||day===4){
    const tint=day===2?['#c1f4a0','#83e5ff','#fff2be'][i]:['#f7caaa','#c1a5ff','#ffcc89'][i]
    if(day===4&&i){
      for(const side of [-1,1])spire(c,side*37,0,92,tint)
      glow(c,0,-35,61,tint+'63')
    }
    else spire(c,0,0,99,tint)
    for(let j=0;j<i+1;j++)star(c,(j-i*.5)*14,-72,5,tint)
  } else if(day===3){
    if(i===0){
      path(c,'M-18 4L-10 -5 -11 -91 -17 -95 -8 -105 -4 -90 26 -99 33 -95 -5 -82 -4 -5 8 3Z','#301c30',gold,1.2)
      path(c,'M16 -94L16 -79 4 -69 7 -44 24 -44 28 -69 16 -79Z','#17142a',gold,1.6)
      glow(c,16,-58,47,'#ffba6173')
      star(c,16,-58,11,'#ffb863')
    } else {
      path(c,'M-63 3L-63 -81L0 -115 68 -84 66 3Z','#3e2237a9',gold)
      path(c,'M-75 -79L0 -128 76 -79Q62 -61 42 -73Q19 -59 0 -76Q-20 -58 -43 -73Q-61 -57 -75 -79Z','#42203d',gold)
      for(const side of [-1,1]){
        star(c,52*side,-81,9,gold)
        glow(c,57*side,-58,29,'#ffb52c99')
      }
    }
  } else if(day===5&&i===0){
    for(let j=0;j<20;j++){
      const x=rnd()*93-46
      poly(c,[x-18,-6+rnd()*12,x+18,-3+rnd()*10],undefined,j%2?'#604350':gold,2.6)
    }
    for(const side of [-1,0,1]){
      ellipse(c,19*side,-13,10,15,'#adc8e1',gold)
      glow(c,19*side,-13,25,'#cdefffbf')
      star(c,19*side,-13,6)
    }
  } else if(day===6&&i===0)fire(c)
  else{
    glow(c,0,-62,105,'#86adffaf')
    halo(c,0,-62,60,'#ffe6ad')
    halo(c,0,-62,49,'#abc6fd')
    path(c,'M0 -98L12 -67 0 -26 -12 -63Z','#180e32',gold,1.4)
    star(c,0,-62,22)
    for(const side of [-1,1])spire(c,59*side,0,80,'#cecfff')
  }
}

export function sanctuary(run:ActionRun, source:CanvasImageSource, field:HTMLCanvasElement|HTMLImageElement) {
  const {core}=run.world
  const index=run.lastBattle?7:run.region
  const life=core/100
  const rnd=randomStream(582+index)
  const c=canvas(1690,975)
  c.scale(1.3,1.3)
  c.translate(170,-98)
  c.drawImage(source,-170,98,1300,750)
  if(index<5){
    // Raise the horizon to line up the cliff lip with the playable shelf.
    c.drawImage(field,-170,8,1300,760)
    const width=field.width,height=field.height
    c.drawImage(field,0,height*.53,width,height*.47,-170,411,1300,437)
    const tint=['','#7a4f7807','#0a6a6855','#6831194c','#23245377'][index]
    c.fillStyle=tint
    c.fillRect(-170,98,1300,750)
  }else{
    // Keep a continuous bed of rock under the collapsing shrine.
    const layer=canvas(1300,750)
    layer.drawImage(field,0,field.height*.54,field.width,field.height*.46,0,74,1300,676)
    layer.globalCompositeOperation='destination-in'
    layer.fillStyle=gradient(layer,116,index===5?225:325,['#00000000','#000000ce','#000000fc'])
    layer.fillRect(0,0,1300,750)
    c.drawImage(layer.canvas,-170,98)
    c.fillStyle=index===6?'#1e225052':'#68123535'
    c.fillRect(-170,98,1300,750)
  }
  glow(c,480,252,670,index===6?'#87ceff36':'#ffba6b23',250)
  for(let i=0;i<20;i++){
    const side=i%2===0?-1:1
    const x=480+side*(474+rnd()*175), y=267+rnd()*560
    if(index===4||index>=6)spire(c,x,y,100+rnd()*170,'#ffc075')
    else tree(c,rnd,x,y,1.4+rnd()*.7,life)
  }
  if(index===2||index===4){
    // The ruins grow out of two headlands. Keep the glowing altar visible between them.
    const green=index===2
    for(const side of [-1,1]){
      c.save()
      c.translate(480,0)
      c.scale(side,1)
      const bank=gradient(c,213,356,green?['#264241','#0e252f','#12233400']:['#393249','#2c2943','#29224000'])
      path(c,'M150 337Q215 287 244 267L323 227 378 232 401 218 523 229 549 356 140 356Z',bank)
      for(let i=0;i<102;i++){
        const x=218+rnd()*280,y=252+rnd()*47+13*Math.sin(x*.03)
        ellipse(c,x,y,7+rnd()*18,4+rnd()*8,green?'#11273066':'#26233b77')
      }
      c.restore()
    }
  }
  if(index===2){
    for(let i=0;i<10;i++)tree(c,rnd,i*118-68+rnd()*58,222+rnd()*61,1.1+rnd()*.9,life)
    glow(c,458,260,560,'#80dee54d',150)
    glow(c,480,228,560,'#12313092',76)
  }
  if(index===4){
    for(const x of [129,187,238,726,762,834])spire(c,x,258+rnd()*29,52+rnd()*100,'#d1a8ff')
    glow(c,480,292,620,'#78549867',110)
  }
  if(index===3){
    const shaft=gradient(c,118,550,['#ffc98531','#ff904619','#ffcf9200'])
    for(let i=0;i<8;i++){
      const x=130+rnd()*398
      poly(c,[x,98,x+18+rnd()*34,98,x+511,550,x+383,550],shaft)
    }
    glow(c,367,217,540,'#fd9b333f',256)
  }
  // Moss, roots and seed heads are clustered around the physical rocks.
  for(const {x,y,r} of run.solids){
    glow(c,x,y,r*1.72,'#040a17b7',r*.92)
    for(let j=0;j<26;j++){
      const a=rnd()*tau
      const px=x+Math.sin(a)*r,py=y+Math.cos(a)*r*.49
      ellipse(c,px,py,rnd()*7+3,rnd()*4+2,j%3?'#263240':'#505149','#16182799')
      for(let k=0;k<7;k++){
        const u=px+12*rnd()-6,v=py+rnd()*6
        const d=12*rnd()+3, side=k%2?1:-1
        const hue=life>.45?['#16302d','#486755','#7f9669']:['#2e2933','#614a49','#ae785d']
        path(c,`M${u} ${v}q0 -6 ${d*side} ${-d}q${-d*side*.3} 7 ${-d*side} ${d}`,hue[k%3])
        if(k===5&&j%5===0)star(c,u+d*side,v-d,3,'#ffdbb0')
      }
    }
  }
  // Path worn by passing pilgrims.
  let prev={x:112,y:run.room.y}
  for(const dest of run.markerPositions){
    for(let j=0;j<780;j++){
      const t=rnd()
      const x=prev.x+(dest.x-prev.x)*t+(rnd()+rnd()-1)*58
      const y=prev.y+(dest.y-prev.y)*t+Math.sin(t*tau)*15+(rnd()+rnd()-1)*29
      const size=.5+rnd()**3*13
      ellipse(c,x,y,size,size*.39,j%4===0?'#40334a20':'#ffd79814')
    }
    prev=dest
  }
  // Ash breaks through when the planetary reserve is spent.
  for(let j=0;j<Math.floor((1-life)**2*16);j++){
    let x=rnd()*1150-125,y=rnd()*430+315
    for(let k=0;k<12;k++){
      const u=x+rnd()*37-13,v=y+3+rnd()*8
      poly(c,[x,y,u,v],undefined,'#160a2288',4.8)
      poly(c,[x,y+1,u,v+1],undefined,'#fb7c6490',1)
      x=u; y=v
    }
  }
  if(life<.85){
    c.globalCompositeOperation='saturation'
    c.fillStyle='rgba(42,42,42,'+((1-life)*.54)+')'
    c.fillRect(-170,98,1300,750)
    c.globalCompositeOperation='source-over'
  }
  for(const [i,p] of run.markerPositions.entries()){
    c.save()
    c.translate(p.x,p.y)
    monument(c,rnd,index,i)
    c.restore()
  }
  const vignette=c.createRadialGradient(480,477,238,480,477,690)
  vignette.addColorStop(0,'#02081b00')
  vignette.addColorStop(1,'#050923b8')
  c.fillStyle=vignette
  c.fillRect(-170,98,1300,750)
  return c.canvas
}
