import { randomStream } from '../engine.ts'
import { canvas, ellipse, glow, gradient, grain, noise, path, poly, star, tau, turbulence, type Pen } from './paint.ts'

const W = 1600, H = 900

// A cloud bank illuminated from below, sampled at half resolution.
function clouds(c: Pen, center: number) {
  const layer = canvas(800, 310)
  const img = layer.createImageData(800,310)
  for (let y=0; y<310; y++) for (let x=0; x<800; x++) {
    const u = x/105, v = (y + x*.25)/48
    const bank = turbulence(u+noise(u,v)*.6,v+noise(u+23,v)*.56)
    const lit = Math.max(0, 1-Math.abs(x-center/2)/300)
    const height = y/310
    const depth = bank - .51 + height*.09
    const i=(y*800+x)*4
    img.data[i] = 34+height*81+lit*65+bank*50
    img.data[i+1] = 61+height*33+lit*16+bank*64
    img.data[i+2] = 167+bank*80
    img.data[i+3] = Math.max(0, depth)*(470+lit*165)
  }
  layer.putImageData(img,0,0)
  c.drawImage(layer.canvas,0,0,1600,620)
}

function moon(c: Pen, x: number, y: number, r: number, eclipse: boolean) {
  const rnd = randomStream(429)
  c.save()
  c.translate(x,y)
  glow(c,0,0,r*2.45,eclipse?'#ff496da0':'#9be6ff84')
  glow(c,-r*.55,r*.55,r*1.3,eclipse?'#ff714d':'#b9ebff')
  const circ = new Path2D()
  circ.arc(0,0,r,0,tau)
  c.save()
  c.clip(circ)
  const g = c.createRadialGradient(r*.26,-r*.3,r*.52, r*.26,-r*.3,r*1.37)
  const colors = eclipse ? ['#170f30','#220f32','#3c1637','#c54d54','#ffe494'] :
    ['#272765','#3a4397','#5f83ce','#a4e4ff','#fffbe9']
  colors.forEach((color,i)=>g.addColorStop([0,.48,.68,.83,1][i],color))
  c.fillStyle=g
  c.fillRect(-r,-r,2*r,2*r)
  for(let i=0;i<6000;i++){
    const a=rnd()*tau, d=r*Math.sqrt(rnd()), size=rnd()**4*12+.3
    const px=Math.cos(a)*d, py=Math.sin(a)*d
    ellipse(c,px,py,size,size*.65,noise(px/26,py/26)>.5?'#0609320d':'#d9faff0d')
  }
  c.restore()
  ellipse(c,0,0,r,r,undefined,'#ffeacdd0',1.6)
  for (const radius of [r+11,r+15,r+58,r+115]) ellipse(c,0,0,radius,radius,undefined,'#ffe9b461')
  for(let i=0;i<96;i++) {
    c.rotate(tau/96)
    poly(c,[0,r+15,0,r+(i%8===0?32:19)],undefined,'#ffeebc9a')
    if(i%8===0) star(c,0,r+36,5)
  }
  c.rotate(-.31)
  for(const h of [31,35,43]){
    c.beginPath()
    c.ellipse(0,0,2.42*r,h,0,-1.08,4.22)
    c.strokeStyle = '#fff0c997'
    c.lineWidth = h===35?1.6:.7
    c.stroke()
  }
  for (let i=0;i<440;i++){
    const a=rnd()*5.2-1.04
    ellipse(c,Math.cos(a)*r*2.42, Math.sin(a)*38+rnd()*10-5,rnd()*1.65,.8,'#ffeccd9a')
  }
  const bx=-r*1.45, by=29
  glow(c,bx,by,46,'#fedf75ac')
  star(c,bx,by,12,'#fffcee')
  c.restore()
}

function sky(c: Pen, center: number, battle: boolean, title: boolean) {
  const rnd = randomStream(870)
  c.fillStyle = gradient(c,0,580,battle ?
    ['#05071d','#231640','#5f2555','#b94b61','#ff9b72']:
    ['#03081e','#101853','#333391','#8c67bc','#ffb594'])
  c.fillRect(0,0,W,H)
  glow(c,center,535,660,battle?'#f34755b3':'#ffd5aa99',360)
  glow(c,center-510,243,450,'#0861ad71',355)
  clouds(c,center)
  for(let i=0;i<3300;i++){
    const x=rnd()*W, y=rnd()*530, size=.14+rnd()**7*1.45
    ellipse(c,x,y,size,size,i%3===0?'#ffebbe99':'#e5f4ffb0')
    if (i%42===0) {
      glow(c,x,y,size*20,'#83ceff70')
      star(c,x,y,3+6*rnd(),'#fff6ddde')
    }
  }
  moon(c,center,title?232:216,title?132:91,battle)
  for(let i=0;i<9;i++){
    const x=rnd()*W,y=80+rnd()*300, l=30+150*rnd()
    const g=c.createLinearGradient(x,y,x+l,y-l*.5)
    g.addColorStop(0,'#ffffeddf'); g.addColorStop(1,'#bbdfff00')
    poly(c,[x,y,x+l,y-l*.5,x+5,y],g)
    glow(c,x,y,9,'#ffdca196')
  }
}

function castle(c: Pen, x: number, y: number, s: number, ink: string) {
  const rnd=randomStream(100)
  c.save()
  c.translate(x,y)
  c.scale(s,s)
  for(let i=0;i<42;i++){
    const px=rnd()*176-88
    const w=4+rnd()*18, h=(98-Math.abs(px))*(rnd()+.4)+8
    const tip=h*(.22+rnd()*.58)
    c.fillStyle=ink
    c.fillRect(px-w/2,-h,w,h+32)
    poly(c,[px-w*.84,-h,px,-h-tip,px+w*.84,-h],ink)
    c.fillRect(px-1,-h-tip-18,1.5,22)
    c.fillStyle='#080e344a'
    c.fillRect(px,-h,w/2,h+5)
    c.fillStyle='#ffc9aea6'
    c.fillRect(px-w/2,-h,1,h*.8)
    for(let j=0;j<h*.06;j++) {
      c.fillStyle='#ffda95'
      c.fillRect(px-w/3+rnd()*w*.6,-h+rnd()*h,1.4,3+rnd()*6)
    }
  }
  c.restore()
}

function mountains(c: Pen, center: number, title: boolean) {
  const rnd = randomStream(823)
  const colors = ['#745b98','#514680','#333368','#202251','#131736']
  for(let k=0;k<5;k++){
    const base=510+46*k, hue=colors[k]
    const ridge=(x:number)=> {
      const far=Math.min(1.4,Math.abs(x-center)/510)
      const h=turbulence(x/213,k*7.12)
      return base - (h-.25)*(116+far*350) - far*(20+k*16)
    }
    const g=gradient(c,base-200,base+30,[hue,hue,k<3?'#9e80af':hue])
    c.fillStyle=g
    for(let x=0;x<W;x+=2) {
      const y=ridge(x)
      c.fillStyle=g
      c.fillRect(x,y,2,H-y)
      const slope=ridge(x+3)-y
      if(slope>1){
        const d=rnd()*80
        poly(c,[x,y,x+4,y+4,x+8+d*.6,y+d,x+1,y+9], '#f0bce019')
      }
      if(k>1 && rnd()<.32) {
        const h=(k-1)*rnd()*16
        poly(c,[x-h*.21,y+6,x,y-h,x+h*.21,y+6],hue)
      }
    }
    if (k===1) castle(c,title?1340:790,ridge(title?1340:790),title?.92:.81,hue)
    if(k===2) castle(c,title?590:340,ridge(title?590:340),.57,hue)
    glow(c,center,base,640,k<3?'#ffc7b4a1':'#acc2ff5a',93)
    for(let i=0;i<24;i++){
      glow(c,rnd()*W,base-rnd()*85,80+rnd()*230,'#b7caff28',4+rnd()*14)
    }
  }
  for (let i=0;i<38;i++){
    const x=rnd()*W, y=110+rnd()*390, s=1+rnd()**5*26
    if(Math.abs(x-center)<170) continue
    poly(c,[x-s,y,x-s*.2,y-s*.25,x+s,y,x+s*.2,y+s*1.5,x-s*.55,y+s*.56],'#28245bcf')
    poly(c,[x-s,y,x+s*.3,y-s*.25,x+s,y,x,y+s*.2],'#b899c8')
    if(s>15) {
      c.fillStyle='#2c2a60'
      c.fillRect(x-s*.3,y-s,6,s*.9)
      glow(c,x+s*.36,y+s,3,'#a2ecffc0',140)
    }
  }
}

function pillar(c:Pen,x:number,y:number,w:number,h:number) {
  c.save()
  c.translate(x,y)
  c.scale(w/100,h/550)
  const rnd=randomStream(Math.round(x))
  const stone = gradient(c,0,550,['#141435','#161737','#0b102b','#080b1c'])
  poly(c,[-50,-16,-25,2,-8,-4,30,18,50,8,50,550,-50,550],stone)
  for(let i=0;i<9;i++){
    const u=-48+i*11
    c.fillStyle=i%2?'#8170a427':'#02031472'
    c.fillRect(u,24,7,504)
  }
  for(const top of [61,75,114,433,455,486,515]){
    c.fillStyle='#080d20'
    c.fillRect(-60,top,120,14)
    c.fillStyle='#715876'
    c.fillRect(-60,top,120,2)
    c.fillStyle='#b7926680'
    c.fillRect(-60,top+4,120,1)
  }
  poly(c,[-48,15,-48,544],undefined,'#ffd8a590',3)
  for(let i=0;i<44;i++){
    const u=rnd()*100-50, v=rnd()*400
    poly(c,[u,v,u+9*rnd(),v+11,u-rnd()*13,v+rnd()*110],'#00002243')
  }
  poly(c,[0,134,27,246,0,360,-27,246,0,134], '#111125','#645478',3)
  star(c,0,246,25,'#c4945b')
  c.restore()
}

function rock(c:Pen,x:number,y:number,w:number,h:number) {
  const rnd=randomStream(w)
  c.save()
  c.translate(x,y)
  const top=(i:number)=>noise(i/60,12)*30 + noise(i/11,0)*7 - i*.07
  for(let i=0; i<w;) {
    const u=top(i), l=13+rnd()*65, d=h*(.4+rnd())
    const color=gradient(c,u,u+d*.6,['#706085','#262344','#13152d','#090c21'])
    poly(c,[i,u,i+l,top(i+l),i+l*1.3,u+d,i+l*.23,u+d*1.1,i-l*.3,u+45],color)
    poly(c,[i,u,i+l*.21,u+9,i+l*.44,u+d*.8,i-l*.3,u+45],'#050b21bf')
    poly(c,[i,u,i+l*.6,u+33,i,u+13],'#b8879195')
    i+=l*.74
  }
  for(let i=0;i<2300;i++) {
    const u=rnd()*w, v=top(u)+rnd()*32-14
    const l=rnd()**3*41, drift=rnd()*l*.76
    poly(c,[u-2,v,u+drift,v-l,u+2,v],['#181534','#41315b','#0c122c','#242043','#936074'][i%5])
    if(i%11===0) {
      const a=1+rnd()*2.5
      ellipse(c,u+drift,v-l,a,a*.65,i%3?'#f5a673':'#ffd390')
    }
  }
  c.restore()
}

function wheat(c:Pen) {
  const rnd=randomStream(694)
  c.fillStyle='#14132c'
  c.fillRect(0,525,506,208)
  // Windmill and lantern-lit granary.
  poly(c,[120,540,154,378,201,378,235,540],'#201832')
  poly(c,[130,389,178,325,222,389],'#23172e','#9a6575',3)
  for(const x of [154,187]){
    c.fillStyle='#ffce77';c.fillRect(x,465,10,24)
    glow(c,x,477,30,'#ff8c1dba')
  }
  c.save()
  c.translate(179,400)
  c.rotate(.53)
  for(let i=0;i<4;i++) {
    poly(c,[0,0,0,-109],undefined,'#231c33',5)
    poly(c,[0,-105,24,-105,13,-27,0,-27],'#935d53','#f8bc7b',2)
    for(let j=0;j<5;j++) poly(c,[0,-35-j*14,13+j*2,-35-j*14],undefined,'#2f213a',3)
    c.rotate(Math.PI/2)
  }
  c.restore()
  for(let i=0;i<1500;i++){
    const x=rnd()*500, y=504+i/10+Math.sin(x/72)*17
    const h=15+rnd()*38
    poly(c,[x,y,x+10,y-h],undefined,'#9b6542')
    poly(c,[x+5,y-h*.67,x+14,y-h-13,x+11,y-h*.7],['#b6793b','#ffcf70','#805254','#efac55'][i%4])
  }
  glow(c,235,510,272,'#ffae3844',94)
}
function crystals(c:Pen) {
  const rnd=randomStream(542)
  path(c,'M1130 620 L1310 429 1430 362 1600 245V735H1140Z','#121331')
  path(c,'M1320 549Q1450 260 1550 555','#03091b','#27244b',30)
  for(let i=0;i<53;i++){
    const x=1150+rnd()*475,y=521+i*2.9, h=36+rnd()**3*147, dx=(rnd()-.47)*h
    if(x>1371&&x<1515&&y<584)continue
    const w=h*.22
    poly(c,[x-w,y,x+dx-w,y-h*.7,x+dx,y-h,x+dx+w*.66,y-h*.64,x+w,y],gradient(c,y-h,y,['#d8fcff','#636bd9','#131b4b']),'#9daffb')
    poly(c,[x+dx,y-h,x+dx-w*.5,y-h*.6,x,y,x-w,y,x+dx-w,y-h*.7],'#22195c88')
    poly(c,[x+dx,y-h,x+dx+w*.66,y-h*.64,x+dx-w*.5,y-h*.6],'#affaff83')
    if(i%3===0)glow(c,x+dx,y-h,w*2,'#70e7ff85')
  }
}
function altar(c: Pen) {
  for(let i=0;i<6;i++){
    const y=664-23*i, w=628-55*i
    ellipse(c,800,y,w,82,'#111128','#887395',3)
    ellipse(c,800,y-11,w,82,gradient(c,y-50,y+85,['#161735','#525076','#292348']),'#e1ab76',2)
  }
  for(const r of [68,96,170,282,292,332]) ellipse(c,800,538,r,r*.213,undefined,'#ffd686a3',2)
  for(let i=0;i<32;i++){
    const a=i*tau/32
    star(c,800+Math.cos(a)*310,538+Math.sin(a)*66,8)
  }
  glow(c,800,538,246,'#ffebbf87',71)
}

export function landscape(kind:'title'|'field'|'battle'|'signal') {
  const c = canvas(W,H)
  const title=kind==='title', battle=kind==='battle'
  if(kind==='signal'){
    c.fillStyle='#05061c'
    c.fillRect(0,0,W,H)
    clouds(c,1030)
    const rnd = randomStream(87)
    for(let i=0;i<2100;i++) {
      ellipse(c,rnd()*W,rnd()*H,rnd(),rnd(),'#ffeccb')
    }
    moon(c,1150,980,592,false)
  } else {
    const center=title?1070:battle?1110:800
    sky(c,center,battle,title)
    mountains(c,center,title)
    if(title) {
      pillar(c,1515,148,89,560)
      pillar(c,1428,384,52,307)
      path(c,'M1490 223Q1479 74 1610 24 L1610 -39 Q1450 16 1460 218','#0a0f2a','#524168',5)
      pillar(c,108,-6,162,760)
      pillar(c,252,242,64,404)
      rock(c,920,675,749,620)
      rock(c,-20,712,718,550)
    } else {
      for(const x of [91,546,1054,1509]) pillar(c,x,x===91||x===1509?64:254,86,368)
      if(!battle){
        for(const x of [623,976]){
          c.fillStyle='#14142e';c.fillRect(x,337,5,190)
          poly(c,[x+3,347,x+45,347,x+45,439,x+24,416,x+3,439],'#64264c','#e2b678',2)
          star(c,x+24,379,15)
        }
        wheat(c)
        crystals(c)
      }
      altar(c)
      rock(c,0,692,1600,580)
    }
  }
  const v=c.createRadialGradient(800,393,310,800,450,926)
  v.addColorStop(0,'#01041a00');v.addColorStop(1,'#01031ada')
  c.fillStyle=v;c.fillRect(0,0,W,H)
  grain(c)
  return c.canvas
}
