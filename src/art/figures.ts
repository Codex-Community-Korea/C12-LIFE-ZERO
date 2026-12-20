import { type Job, randomStream } from '../engine.ts'
import { canvas, ellipse, glow, gradient, path, poly, star, tau, type Pen } from './paint.ts'

const gold = '#e2ae65'
const light = '#fff2ba'
const dark = '#090b22'

export function halo(c:Pen,x:number,y:number,r:number,ink:string) {
  c.save()
  c.translate(x,y)
  for(const d of [r*.86,r*.91,r]) ellipse(c,0,0,d,d,undefined,ink,1.3)
  for(let i=0;i<32;i++) {
    c.rotate(tau/32)
    poly(c,[0,r*.79,0,r*.98],undefined,ink)
    if(i%4===0) star(c,0,r,r*.14,ink)
  }
  c.restore()
}

export function creator() {
  const c=canvas(660,460)
  c.translate(242,415)
  const cloak=gradient(c,-222,4,['#8d3348','#511630','#250e2a','#110c23'])
  const fabric=gradient(c,-205,0,['#3e3758','#191633','#09091c'])
  ellipse(c,0,-6,123,15,'#08091ec9')
  // Boots, layered robes, and the mantle blowing across the precipice.
  path(c,'M-30 -103L-44 -19 -63 -4 -13 -4 1 -94 19 -13 10 -2 61 -3 38 -21 38 -99Z',dark)
  path(c,'M-30 -169 Q-14 -91 -71 -23 L-48 -31 -56 -18 -15 -30 19 -10 87 -40 45 -165Z',fabric,'#b88962',2)
  for(let i=0;i<7;i++){
    path(c,'M-4 -125 Q'+(i*5-14)+' -80 '+(i*17-56)+' -29 L'+(i*15-40)+' -39Z','#06091cab')
  }
  path(c,'M-17 -207 Q-49 -218 -57 -157 L-91 -175 -102 -157 -67 -111 -19 -130Z',fabric,'#e4ba82',2)
  path(c,'M-89 -162 L-113 -176 -118 -189 -106 -182 -106 -195 -96 -179 -83 -172Z',dark,light,1.5)
  path(c,'M-81 -172 L-95 -151 -80 -136 -64 -161Z','#514162',gold,3)
  path(c,'M-36 -209 C-16 -235 31 -228 65 -204 Q103 -178 181 -190 C255 -197 266 -127 369 -168 Q333 -127 271 -138 C198 -152 213 -74 321 -106 Q265 -68 222 -83 C186 -98 169 -33 264 -43 Q198 -19 135 -56 Q104 -75 74 -36 L21 -13 Q-13 -60 1 -133Z',cloak,'#ed9364',2)
  path(c,'M22 -208C116 -148 175 -212 231 -164Q268 -136 325 -154Q255 -128 193 -158Q165 -168 96 -153Z','#cc5053')
  path(c,'M24 -198C111 -117 157 -182 212 -157Q163 -155 214 -114C98 -189 128 -49 24 -198','#360e2c')
  path(c,'M21 -183Q126 -92 155 -131Q189 -75 251 -86C185 -80 111 -84 21 -183','#882239')
  path(c,'M7 -173 Q53 -88 166 -81 Q103 -88 74 -48 Q31 -40 7 -173','#210b26')
  path(c,'M-10 -195 Q29 -154 21 -34 Q51 -57 116 -66 Q39 -97 19 -202','#3c1733',gold,2)
  path(c,'M-18 -196Q6 -158 12 -118L26 -146 38 -165 22 -212Z','#22192e',gold,2)
  star(c,10,-165,20)
  path(c,'M-39 -209Q-20 -255 -29 -268Q1 -329 38 -250L49 -221 92 -204 25 -199 -12 -186Z',fabric,'#cfa771',2)
  path(c,'M-33 -230Q-47 -238 -42 -263L-26 -278Q-32 -247 -19 -230Z','#130f26',gold,1.3)
  path(c,'M-32 -267Q-7 -318 27 -270Q0 -287 -14 -260L-26 -232Z','#a79aba')
  for(let i=0;i<13;i++){
    const y=-257+i*2
    path(c,`M7 ${y} Q32 ${y+31} 67 ${y+24} T${134+i*4} ${y+8} Q90 ${y+9} 68 ${y+20} Q39 ${y+27} 7 ${y-10}`,i%3?'#9985a0':'#efe0c2')
  }
  path(c,'M-31 -253Q-48 -279 -47 -308Q-29 -275 -8 -276L3 -301 14 -276Q43 -284 54 -319Q55 -267 17 -248L-1 -236Z','#4d3042',gold,3)
  path(c,'M-20 -266L-1 -282 17 -263 -1 -248Z','#120f26',light,1.6)
  star(c,-1,-265,10)
  path(c,'M-39 -225Q-46 -201 10 -195Q53 -198 59 -210Q35 -210 8 -232Z','#8d2c40','#f6a05b',2)
  path(c,'M14 -219C106 -270 162 -190 234 -239Q199 -199 153 -213C108 -223 68 -195 14 -219','#9c2b45','#ffae63',1.5)
  glow(c,-119,-221,118,'#ffa9328c')
  halo(c,-119,-222,27,'#ffd176')
  glow(c,-119,-221,34,'#ffbf2c')
  star(c,-119,-222,26,'#fff7cd')
  ellipse(c,-119,-222,5,6,'#ffffff')
  return c.canvas
}

function tool(c:Pen,job:Job,tint:string) {
  c.save()
  c.translate(78,46)
  c.rotate(.33)
  if(job==='warrior'){
    path(c,'M-6 48L-8 3 -17 -14 -10 -126 0 -159 10 -126 17 -14 8 3 6 48Z',gradient(c,-161,10,['#ffffff',tint,'#644967']),light,2)
    poly(c,[0,-150,13,-15,0,0],'#1d245670')
    path(c,'M-38 -14L0 -5 38 -14 24 4 0 9 -24 4Z','#43304b',gold,4)
  } else {
    poly(c,[0,58,0,-129],undefined,'#422542',12)
    poly(c,[-4,58,-4,-129],undefined,gold,3)
    if(job==='miner'){
      path(c,'M-69 -79Q0 -170 74 -79Q8 -112 -69 -79Z',tint,light,3)
      path(c,'M-15 -116L0 -136 15 -116 0 -86Z','#262039',gold,4)
    } else {
      path(c,'M0 -65Q-44 -64 -40 -106Q-10 -103 0 -65 M0 -85Q39 -125 42 -109Q43 -82 0 -85','#54ac87',light,2)
      halo(c,0,-126,27,gold)
      star(c,0,-126,24,light)
      glow(c,0,-126,32,'#ffcf4e99')
    }
  }
  c.restore()
}

export function spirit(job:Job,s:number,tint:string) {
  const c=canvas(360,400)
  c.translate(180,208)
  glow(c,0,-17,173,tint+'64')
  if(!s){
    halo(c,0,34,56,tint)
    glow(c,0,34,79,tint)
    path(c,'M0 -31Q6 1 37 34Q30 68 0 82Q-39 74 -35 30Z',tint,light,3)
    star(c,0,30,46,'#ffffed')
    return c.canvas
  }
  if(s===3)halo(c,0,-38,114,tint)
  const cloth=gradient(c,-72,130,[tint,'#362f59','#17112d',tint])
  const metal=gradient(c,-135,-35,[light,gold,'#825362'])
  path(c,'M-42 -7Q-58 69 -115 124L-46 109 0 142 44 117 97 125Q64 81 49 -4Z',cloth,gold,3)
  path(c,'M-17 17Q-11 95 -50 118L-4 142 39 121Q14 86 15 9Z','#11142f',tint,2)
  for(const side of [-1,1]){
    c.save(); c.scale(side,1)
    path(c,'M39 -19Q98 -4 78 68Q53 79 33 56L32 31Z',cloth,gold,2)
    path(c,'M30 5Q59 -23 84 12L64 36 42 33Z',job==='warrior'?metal:cloth,gold,3)
    ellipse(c,67,55,15,15,dark,gold,2)
    c.restore()
  }
  if(s>=2) tool(c,job,tint)
  path(c,'M-89 -13Q-75 -102 -7 -125Q75 -114 88 -16L66 13Q-6 61 -89 -13Z',cloth,tint,4)
  path(c,'M-70 -15 Q-48 -67 -2 -84 Q63 -51 67 -12 Q19 39 -36 17Z',dark,gold,2.8)
  for(const side of [-1,1]){
    glow(c,side*26,-21,25,tint+'99')
    ellipse(c,side*26,-21,5.5,13,light)
    if(s===3){
      c.save();c.scale(side,1)
      path(c,'M37 -84Q87 -91 102 -138Q105 -71 60 -47Z',metal,light,2)
      c.restore()
    }
  }
  if(job==='warrior')path(c,'M-68 -59L-84 -117 -27 -83 0 -140 27 -83 84 -117 68 -59 0 -77Z',metal,light,2)
  if(job==='miner')path(c,'M-89 -34Q-84 -128 0 -128Q85 -123 89 -34L48 -48 0 -65 -56 -46Z',cloth,gold,5)
  if(job==='farmer')path(c,'M-109 -44Q-78 -72 -19 -126L0 -140 97 -51Q-23 -79 -109 -44Z',gradient(c,-134,-42,['#734b3d','#d5a454','#745356']),light,3)
  path(c,'M-20 -77L0 -109 20 -77 0 -53Z',dark,gold,3)
  star(c,0,-79,18,tint)
  path(c,'M-64 8L0 30 62 5 25 43 0 54 -49 33Z',cloth,light,2)
  star(c,0,49,21,light)
  return c.canvas
}

export function sovereign(merchant:boolean) {
  const c=canvas(780,620)
  c.translate(390,302)
  const rnd=randomStream(240)
  const fire=merchant?'#ffcb77':'#ff607b'
  glow(c,0,-62,291,fire+'78')
  halo(c,0,-59,196,fire)
  halo(c,0,-59,215,'#ffc28499')
  const cloth=gradient(c,-160,260,['#1a1635','#342147','#0d1027','#160c23','#0a081600'])
  for(const side of [-1,1]) {
    c.save();c.scale(side,1)
    if(!merchant) {
      for(let i=0;i<16;i++){
        const y=-289+i*28, x=271+Math.sin(i*.26)*100
        path(c,`M71 -23 Q225 ${y+93} ${x} ${y} Q${x-40} ${y+140} 74 155Z`,cloth,'#9f5568',2)
        poly(c,[109,24,x-11,y+21,x-70,y+86],'#0b0b23')
      }
    }
    for(let i=0;i<28;i++) {
      const u=46+i*4
      poly(c,[u,60,u+9,130,u+rnd()*97,120+rnd()*193],cloth)
    }
    path(c,'M-9 -4 Q96 -44 157 5Q197 95 251 184L150 163 82 256 -12 208Z',cloth)
    path(c,'M74 -20L139 -26 194 -56 169 28 100 84Z','#332032',gold,3)
    path(c,'M38 48Q112 106 156 43L116 159Z','#0e0b23',gold,2)
    path(c,'M35 -103Q108 -141 127 -211Q140 -119 74 -68Z',dark,gold,4)
    for(let k=0;k<19;k++)ellipse(c,177+k*7,17+Math.sin(k*.17)*62,5,8,undefined,gold,2)
    c.restore()
  }
  path(c,'M-152 44Q-131 -144 -41 -180L0 -211 82 -149Q125 -78 151 55L0 135Z',cloth,gold,3)
  path(c,'M-98 -5Q-74 -100 0 -131Q83 -80 98 -5L0 84Z','#05071a','#945061',4)
  path(c,'M-88 -66L-92 -137 -40 -99 0 -204 40 -99 92 -137 88 -66 0 -97Z','#412442',gold,4)
  star(c,0,-108,33,fire)
  for(const side of [-1,1]) {
    c.save(); c.scale(side,1)
    glow(c,34,-17,49,fire+'aa')
    poly(c,[14,-18,61,-33,39,-11,22,-10],'#fff4b9')
    path(c,'M0 107L68 79 0 213Z',dark,gold,3)
    c.restore()
  }
  halo(c,0,115,49,gold)
  glow(c,0,115,55,fire)
  star(c,0,115,37,light)
  return c.canvas
}
