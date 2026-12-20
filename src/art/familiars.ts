import { ellipse, glow, gradient, path, poly, star, type Pen } from './paint.ts'
import { halo } from './figures.ts'
import { appearance } from '../dna-appearance.ts'
import { stage, type Being } from '../engine.ts'

// A single 230 × 180 design space for inspection, scene art, and animated field actors.
// Every growth stage keeps the inherited profile. Light is the translucent embryo.
export const familiarWidth=230
export const familiarHeight=180
export function drawFamiliar(c:Pen, b:Being, t=0, pace=0, cast=0,stride=0) {
  const {species, eyes, skin, hair, hairAccent, outfitColor, outfitTrim, auraColor:accent, silhouette, auraHue, aura}=appearance(b.dna)
  const age=stage(b)
  const dragon=species==='dragon', stag=species==='stag'
  const wave=Math.sin(t*4)
  const beat=Math.sin(t*7+Math.sin(t*1.3)*.34)
  const trot=Math.sin(stride)
  const ink='#160f29', white='#fff8db'
  const fur=gradient(c,-80,5,[accent,skin,hairAccent,hair,outfitColor])
  const trim=gradient(c,-105,-25,[white,accent,hairAccent,ink])
  const silk=gradient(c,-112,-15,[hair,accent,white,accent+'85'])
  const edge=age===0?accent:ink

  c.save()
  const lift=pace*Math.abs(trot)*5
  c.translate(0,-20-lift)
  c.scale(silhouette==='stout'?1.08:silhouette==='slender'?.91:1,silhouette==='towering'?1.09:1)
  if(age===3)halo(c,0,-58,65,accent+'8f')
  glow(c,0,-52,108,accent+(age===0?'f3':'69'),82)
  if(!age){
    ellipse(c,0,-52,73,67,accent+'19',accent,1.9)
    ellipse(c,0,-52,77,71,undefined,white,.7)
    c.globalAlpha=.78
  }
  if(cast){c.translate(6*cast,-5*cast);c.rotate(.14*cast)}
  c.lineCap='round'
  c.lineJoin='round'

  if(species==='celestial'){
    for(const side of [-1,1]){
      c.save(); c.scale(side,1); c.translate(17,-54)
      c.rotate((.23+.14*pace)*beat-.32*cast)
      for(let i=0;i<5;i++){
        c.rotate(.22)
        const end=78-i*7
        path(c,`M0 -11Q32 -18 ${end} -37Q${end-2} -6 2 13`,gradient(c,-40,16,[white,accent,hairAccent,outfitColor]),edge,1.45)
        path(c,`M16 0Q49 -14 ${end-3} -32Q${end-11} -12 16 0`,white)
      }
      c.restore()
    }
    path(c,'M-24 -53Q-36 -22 -17 -19L-12 -4 0 -14 9 -5 14 -18Q37 -27 27 -60Z',fur,edge,2.7)
    for(let i=0;i<3;i++){
      path(c,`M-18 ${-47+i*6}q16 22 34 0`,undefined,outfitTrim,1.6)
    }
    star(c,0,-39,11,accent)
    c.save()
    c.translate(0,-74+wave*3)
    c.rotate(.093*wave)
    path(c,'M-32 -13L-39 -39 -17 -26Q4 -36 22 -25L39 -38 33 -17Q50 24 0 30Q-46 23 -32 -13Z',gradient(c,-30,34,[hair,accent,white]),edge,2)
    for(const side of [-1,1]){
      c.save(); c.scale(side,1)
      ellipse(c,16,1,14,15,outfitColor,white,1.2)
      ellipse(c,16,2,10,11,ink,accent,1.4)
      ellipse(c,16,2,5,7,eyes)
      ellipse(c,17,0,2,3,white)
      path(c,'M0 -6L35 -30Q31 -18 8 -5Z',white)
      c.restore()
    }
    path(c,'M-6 9L0 5 7 9 0 19Z','#f6b885',edge,1.3)
    star(c,0,-19,8,white)
    c.restore()
  } else if(species==='spirit'||species==='manta'){
    const manta=species==='manta'
    // Weightless ribbon fins, moving independently of the central body.
    for(let i=-2;i<=2;i++){
      const swing=Math.sin(t*3+i*.7)*12
      const x=manta?-14:-4+i*10
      const end=manta?-93+i*6:-38+i*19
      const y=manta?-36+swing:5-i*3
      path(c,`M${x} -56Q${manta?-38:29+swing} ${-24+i*3} ${end} ${y}Q${manta?-39:3+swing} ${-27+i*2} ${x-8} -63`,silk,accent,1.15)
      star(c,end,y,i===0?8:4,white)
    }
    for(const side of [-1,1]){
      c.save(); c.translate(0,-62); c.scale(side,1)
      c.rotate((manta?.32:.11)*(1+pace*.4)*beat-.16-cast*.13)
      if(manta){
        path(c,'M-5 6Q40 -36 96 -48Q53 -27 79 26Q50 7 19 37L5 5Z',gradient(c,-55,25,[white,accent,outfitColor,ink]),accent,2.4)
        path(c,'M16 17Q57 -27 85 -41Q53 -11 55 7Q43 0 16 17',hairAccent)
        path(c,'M19 1Q65 -36 88 -43',undefined,white,2)
        star(c,53,-15,8,white)
      } else{
        path(c,'M18 -19Q63 -53 67 -43Q76 -10 33 1Q71 25 44 31Q26 27 15 1Z',gradient(c,-49,31,[accent,white,accent+'33']),accent,2)
        path(c,'M22 -8Q60 -30 64 -41Q61 -23 22 -8',hair)
      }
      c.restore()
    }
    if(manta){
      path(c,'M-20 -90L0 -80 28 -94Q42 -50 2 -20Q-27 -28 -20 -90',trim,edge,2)
      path(c,'M-19 -77L7 -57 30 -83 9 -33Z',white)
    } else{
      path(c,'M-39 -47Q-28 -101 1 -122Q39 -101 42 -45L23 -51 14 -40 -3 -47 -22 -39 -26 -49Z',gradient(c,-114,-40,[white,accent,hairAccent,outfitColor]),accent,2)
      path(c,'M-27 -51Q-24 -89 3 -111Q-13 -80 -27 -51',white)
      ellipse(c,5,-59,23,19,ink)
      for(const x of [-3,15])ellipse(c,x,-60,3,6,eyes)
      star(c,3,-97,11,white)
    }
  } else {
    // One shared skeleton for quadrupeds, with species-specific tails, wings and antlers.
    c.save(); c.translate(-30,-40); c.rotate(.12*trot*pace)
    if(dragon){
      path(c,`M0 -12C-57 -6 -24 ${-58+wave*11} -77 -39Q-54 -33 -53 -18Q-52 21 8 14Z`,
        gradient(c,-30,12,[accent,hair,outfitColor]),edge,2)
      star(c,-73,-39,9,accent)
    } else if(stag)path(c,'M-3 1L-30 -16Q-11 -22 4 -8Z',white,hair,2)
    else {
      const tails=age>1?age:1
      for(let i=0;i<tails;i++){
        c.save(); c.rotate(.09*wave+i*.46-.19)
        path(c,'M4 9Q-63 24 -55 -19Q-49 -38 -60 -59Q-23 -42 -19 -18L-12 -21Q-14 -9 5 -8Z',
          gradient(c,-60,12,[white,accent,hairAccent,hair]),edge,1.9)
        path(c,'M-60 -59Q-27 -44 -24 -25L-39 -37 -39 -22 -50 -31 -55 -21Z',white)
        c.restore()
      }
    }
    c.restore()

    for(let i=0;i<4;i++){
      const back=i<2, side=i%2===0?-1:1
      c.save()
      c.translate((back?-22:16)+side*6,-37)
      const phase=(back?-1:1)*side
      const step=trot*phase*pace*19
      const tuck=Math.max(0,Math.cos(stride)*phase)*pace
      const foot=39+lift-tuck*13
      const knee=step*.5+(back?-1:1)*(3+7*tuck)
      poly(c,[-9,0,knee-5,18,step-4,foot,step+10,foot,step+3,foot-6,knee+5,16,9,1],
        i%2===0?hair:fur,edge,2)
      poly(c,[step-3,foot-7,step+3,foot-5],undefined,accent,3)
      c.restore()
    }
    path(c,stag?'M-34 -49Q-9 -46 13 -57L25 -81 42 -76 26 -27Q2 -17 -24 -23Q-45 -27 -34 -49Z':
      'M-35 -50Q2 -57 38 -65Q42 -31 22 -21Q-36 -8 -35 -50Z',fur,edge,2)
    path(c,'M-29 -49Q-7 -50 10 -54L0 -28 -18 -35Z',outfitColor,outfitTrim,1.65)
    star(c,-9,-42,6,accent)
    if(dragon){
      c.save(); c.translate(-4,-51); c.rotate(.28*beat+.23*cast)
      path(c,'M14 5L-5 -56 -57 -75 -36 -51 -69 -31Q-47 -30 -41 -6Q-21 -12 -7 9Z',gradient(c,-75,4,[white,accent,hairAccent,outfitColor]),edge,2)
      path(c,'M14 5L-5 -56 -57 -75M-6 -54L-40 -6M-7 -53L-67 -31',undefined,accent,3)
      path(c,'M14 5L-5 -56 -57 -75',undefined,white,1)
      c.restore()
    }
    c.save()
    c.translate(stag?34:31,(stag?-79:-58)+wave*2)
    c.rotate(.085*pace*trot-.16*cast)
    const head=age<2?1.18:1
    c.scale(head,head)
    if(stag){
      for(const side of [-1,1]){
        c.save(); c.scale(side,1)
        path(c,'M5 -12Q18 -21 21 -52M18 -34Q37 -45 31 -57M12 -24Q34 -19 42 -36',undefined,accent,4)
        path(c,'M5 -12Q18 -21 21 -52M18 -34Q37 -45 31 -57',undefined,white,1.8)
        c.restore()
      }
    }
    const muzzle=dragon?43:31
    path(c,`M-21 -7L-29 -39 -4 -25 16 -23 24 -9 ${muzzle} 4 25 15 16 12 6 24 -15 16 -27 18 -21 4 -32 4Z`,
      gradient(c,-29,22,[white,skin,hairAccent,hair]),edge,2)
    path(c,'M-21 -7L-24 -30 -8 -19Z',hair,accent,1)
    path(c,`M-12 6L3 9 ${muzzle} 4 26 15 15 12 6 24 -16 11 -26 16Z`,white)
    path(c,'M-3 -7L15 -6 9 3 4 2Z',ink)
    ellipse(c,8,-2,2.65,3.1,eyes)
    ellipse(c,9,-3,1.08,1.43,white)
    star(c,14,-14,5,accent)
    ellipse(c,muzzle-1,4,3.4,2.2,ink)
    if(dragon)path(c,'M-6 -12L-45 -35 -21 -15 -2 -5 -25 -7 -8 1Z',accent,white,1.2)
    c.restore()
  }
  // Each inherited aura gets a distinct pattern of orbiting plumage, so
  // even two spirits of the same element can be told apart at birth.
  const plume={spark:3,sigil:4,mist:6,ribbon:5}[aura]
  const crest='hsl('+auraHue+' 88% 78%)'
  c.save()
  c.translate(0,-54)
  c.rotate(b.dna.genes.hue*.04+.06*wave)
  for(let i=0;i<plume;i++){
    c.rotate(Math.PI*2/plume)
    const d=69+b.dna.affinity*4
    path(c,`M-15 ${-d+4}Q0 ${-d-6} 15 ${-d+4}Q0 ${-d-2} -15 ${-d+4}`,crest)
    star(c,0,-d,6,crest)
    star(c,0,-d,3,white)
  }
  c.restore()
  if(!age){
    c.globalAlpha=1
    glow(c,0,-52,45,accent)
    star(c,0,-52,25,white)
  }
  if(age>=2){
    for(let i=0;i<5;i++){
      const a=i*1.25+t*.55
      star(c,Math.cos(a)*76,-55+Math.sin(a)*57,4+i%2,accent)
    }
  }
  c.restore()
}
