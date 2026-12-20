import { ellipse, glow, gradient, path, poly, star, type Pen } from './paint.ts'

const ink = '#090e22', pearl = '#fff8d8', mint = '#86ffec', brass = '#edc98a'
const silk = ['#0e1830','#295465','#0a182d','#116267','#5bf0c680']
const ivory = ['#fffce4','#efd4a7','#74535d','#ffedad']

function sleeve(c: Pen, x: number, y: number, drift: number, hit: number) {
  const tip = 94 + drift*7 - hit*30
  const cloth = gradient(c,-143,-33,silk)
  path(c,`M26 -140 Q46 -145 ${x} ${y-8} L${x+4} ${y+8}
    Q${x-8} -64 ${tip} -34 Q${x-14} -42 51 -87 Q43 -61 48 -51 L24 -94Z`,cloth,ink,2)
  path(c,`M35 -128 Q42 -95 ${x} ${y} Q43 -79 35 -128`,'#487c83')
  path(c,`M${x-3} ${y} Q${x-16} -68 ${tip-2} -36 Q${x-22} -61 ${x-3} ${y}`,brass)
}

function scythe(c: Pen, edge: string) {
  const metal = gradient(c,-85,43,['#fffad6','#71eee3','#2d8c9d','#142340','#7277a1','#fffce4'])
  // Outer tooth and inset cutting bevel
  path(c,'M-9 -80 Q9 -73 18 -77 C67 -59 77 7 33 48 C54 9 40 -47 0 -50 L-14 -58 L-3 -61Z',metal,ink,2)
  path(c,'M8 -69 C60 -52 66 9 33 48 C54 9 40 -47 0 -50 L-10 -57Z',edge)
  path(c,'M-10 -57 Q33 -51 45 -10 Q39 -49 -10 -57 M47 -6 Q54 18 33 48 Q49 18 47 -6',pearl)
  path(c,'M9 -74 Q45 -58 56 -14 Q45 -47 25 -50 L31 -51 L7 -62Z','#152438',brass,.9)
  path(c,'M-3 -84 L3 -75 L3 49 L0 64 L-4 51Z','#453549',ink,1.5)
  path(c,'M-2 -81 L0 61 L2 -77Z',brass)
  for (const h of [-63,-18,15,48]) {
    const size = h===-63 ? 12 : 5
    poly(c,[0,h-size*1.5,size,h,0,h+size*1.5,-size,h],gradient(c,h-size,h+size,ivory),ink)
  }
  ellipse(c,0,-63,6,10,ink,brass)
  glow(c,0,-63,20,edge+'99')
  star(c,0,-63,9,edge)
  path(c,'M-14 -4 Q-9 -17 6 -9 L7 6 Q-1 16 -14 7Z',ink,brass)
  for(let i=0;i<4;i++){
    c.save()
    c.translate(1-i*.9,i*4-8)
    path(c,'M-8 1 L-4 -2 L5 -2 L9 4 L4 1 L-5 3Z',pearl,'#5a4055',.8)
    c.restore()
  }
}

function robes(c: Pen, t: number, open: number) {
  const ripple = Math.sin(t*2.8)*5
  const hem = 40 + 13*Math.sin(t*2) + open*27
  const cloth = gradient(c,-138,0,silk)
  path(c,`M0 -133 L34 -121 C37 -77 22 -61 ${hem} -11
    Q27 -23 23 -38 Q25 -23 ${13+ripple} -7 Q0 -18 -5 -52 L-4 -120Z`,cloth,ink,1.6)
  path(c,`M6 -102 Q11 -42 ${hem-3} -14 Q18 -37 22 -117Z`,'#070e22')
  path(c,`M24 -114 Q21 -50 ${hem-3} -14 Q14 -40 24 -114`,brass)
  path(c,`M7 -97 Q17 -45 ${12+ripple} -8 Q-1 -25 1 -70`,'#4ecac847')
  path(c,`M30 -110 C14 -70 ${78+ripple} -47 ${48+ripple} -16
    C63 -46 10 -60 30 -110`,gradient(c,-102,-18,['#f5d79c','#804d5d','#fff7bb','#70e2dc']))
  // Carved mantle with fluted pauldrons and a chain of suspended beads
  path(c,'M0 -148 Q41 -136 58 -155 L54 -139 L67 -130 Q39 -117 30 -104 L8 -125Z',cloth,ink,2)
  path(c,'M7 -143 Q41 -127 57 -154 Q53 -134 31 -132 L44 -130 L17 -126Z',gradient(c,-150,-122,ivory),ink)
  path(c,'M20 -126 Q48 -121 55 -137 L65 -130 Q46 -127 29 -110 L43 -126Z',brass)
  path(c,'M23 -126 Q45 -94 53 -128',undefined,brass,1)
  for (let i=1;i<8;i++){
    const u = i/8
    ellipse(c,23+44*u-14*u*u,-126+64*u-66*u*u,1.35,1.35,pearl,ink,.4)
  }
  star(c,42,-108,6,mint)
}

function lantern(c: Pen, t: number, exposed: boolean, core: number) {
  const pulse = Math.pow(.5+.5*Math.cos(7*t),5)
  const light = exposed ? '#ffb95c' : core<25 ? '#c499ff' : mint
  const glass = gradient(c,-138,-65,['#91fff9','#228496','#0a112b','#065866','#7ceee1'])
  path(c,'M0 -136 C44 -127 33 -84 0 -63 C-33 -84 -44 -127 0 -136Z',glass,brass,1.8)
  glow(c,0,-104,34,light+'c0',39)
  const gold = gradient(c,-134,-58,ivory)
  for (const dir of [-1,1]) {
    c.save()
    c.scale(dir,1)
    path(c,'M16 -124 Q28 -115 20 -95 Q23 -110 16 -124',pearl)
    c.translate(exposed ? 9 : 0,0)
    path(c,'M8 -132 C39 -134 18 -83 0 -72 L0 -58 Q43 -93 28 -140Z',gold,ink,1.15)
    path(c,'M30 -121 Q47 -90 0 -64 Q33 -89 30 -121',gold,ink)
    path(c,'M28 -123 Q27 -91 4 -72',undefined,pearl,.8)
    c.restore()
  }
  c.save()
  c.translate(0,-104)
  const scale = 1 + pulse*.16 + (exposed ? .28 : 0)
  c.scale(scale,scale)
  glow(c,0,0,22,light)
  path(c,'M0 -6 C8 -19 22 -6 0 12 C-22 -6 -8 -19 0 -6Z',light,pearl,1.6)
  path(c,'M-11 -6 L0 2 L11 -6 L0 12Z','#15526a99')
  star(c,0,0,12,'#ffffff')
  c.restore()
  star(c,0,-61,12,brass)
  star(c,0,-61,7,ink)
}

function mask(c: Pen, edge: string) {
  const cloak = gradient(c,-51,39,['#6fd3ca','#285163','#101127','#051021','#379895'])
  path(c,'M0 -49 C31 -40 23 -13 43 3 Q32 2 28 -4 L38 22 Q17 21 0 40 Q-17 21 -38 22 L-28 -4 Q-32 2 -43 3 C-23 -13 -31 -40 0 -49Z',cloak,ink,2)
  path(c,'M0 -35 Q30 -18 24 15 L0 37 L-24 15 Q-30 -18 0 -35Z',ink,brass,1.5)
  path(c,'M0 -22 L19 -8 L15 7 L9 10 L0 26 L-9 10 L-15 7 L-19 -8Z',gradient(c,-20,29,['#706070','#fffcd8','#e9c691','#84536b']),ink)
  for (const direction of [-1,1]){
    c.save()
    c.scale(direction,1)
    path(c,'M20 -16 Q44 -24 35 -52 Q54 -19 21 -4Z',gradient(c,-49,-4,ivory),ink,1.4)
    path(c,'M38 -43 Q46 -23 26 -15',undefined,pearl,1)
    path(c,'M0 -35 Q26 -18 24 15 L34 19 L26 -8Z',cloak,brass,.7)
    path(c,'M0 -24 L19 -10 L15 -3 L4 -8 L0 17Z',pearl)
    path(c,'M2 1 Q9 0 17 -8 Q13 7 7 7 L5 14Z',ink)
    glow(c,9,1,12,edge+'90')
    ellipse(c,9,1,1.55,3.7,edge)
    star(c,20,13,9,brass)
    c.restore()
  }
  path(c,'M0 -42 L6 -23 L0 -9 L-6 -23Z',ink,brass,1.3)
  star(c,0,-24,8,edge)
}

export function drawCollector(c: Pen, t: number, windup: number, strike: number, exposed: boolean, core: number): void {
  const broken = Number(exposed)
  if (exposed) {
    windup = 0
    strike = 0
  }
  const edge = windup > .35 || strike > .05 ? '#ff8265' : mint
  c.save()
  c.lineJoin='round'
  c.translate(0,Math.sin(t*2.1)*3 - windup*5 + strike*4)
  c.scale(1,1-broken*.15)
  // Both parts share the wrist anchor. Sleeves pass behind the mantle,
  // but the blades cross in front of the glass during the strike.
  function arms(front: boolean) {
    for(const side of [-1,1]) {
      const drift = Math.sin(t*2.1+side*.91)
      const x = 75 + drift*3 + windup*9 - strike*35 - broken*17
      const y = -109 + drift*4 - windup*18 + strike*(24+side*7) + broken*34
      c.save()
      c.scale(side,1)
      if (front) {
        c.translate(x,y)
        c.rotate(.08+drift*.06+windup*.09-strike*1.22+broken*.35)
        scythe(c,edge)
      } else sleeve(c,x,y,drift,strike)
      c.restore()
    }
  }
  arms(false)
  path(c,'M-29 -124 Q-21 -48 0 -5 Q21 -48 29 -124Z',ink)
  for(const side of [-1,1]) {
    c.save()
    c.scale(side,1)
    robes(c,t+side*.65,strike+windup*.5)
    c.restore()
  }
  lantern(c,t,exposed,core)
  c.save()
  c.translate(-broken*7,-166+Math.sin(2*t)*2 + windup*4 + broken*10)
  c.rotate(Math.sin(t*1.5)*.046-strike*.13+broken*.29)
  mask(c,edge)
  c.restore()
  arms(true)
  c.restore()
}
