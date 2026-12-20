import { randomStream, type DNA } from './engine.ts'

export const appearanceNames = {
  species:{dragon:'비룡',fox:'달여우',manta:'하늘가오리',stag:'신록사슴',celestial:'별올빼미',spirit:'별정령'},
  race: {human:'인간계', elf:'숲의 혈족', forged:'강철 혈족', spirit:'정령계'},
  hairShape: {wave:'물결 머리', braid:'땋은 머리', crop:'짧은 머리', crest:'솟은 머리', bob:'단발', ponytail:'묶은 머리'},
  outfit: {armored:'경갑', woven:'직조복', robed:'장포', scout:'정찰복'},
  silhouette: {slender:'날렵형', balanced:'균형형', stout:'단단형', towering:'장신형'},
  aura: {spark:'불꽃', mist:'안개', ribbon:'리본', sigil:'문양'},
  element: {ember:'불', tide:'물', stone:'대지', gale:'바람', bloom:'생명', astral:'별빛'},
} as const

const races = ['human','elf','forged','spirit'] as const
const hairstyles = ['wave','braid','crop','crest','bob','ponytail'] as const
const outfits = ['armored','woven','robed','scout'] as const
const silhouettes = ['slender','balanced','stout','towering'] as const
const auras = ['spark','mist','ribbon','sigil'] as const
const elements = ['ember','tide','stone','gale','bloom','astral'] as const

const skinTones = {
  human: [['#e9b790','#9e6051'],['#bc825e','#743e3a'],['#8d553f','#42283c'],['#f2cbb5','#b3726f']],
  elf: [['#c6ae9b','#775b62'],['#ac8169','#5f454a'],['#b7c3a0','#66736f'],['#e1cfd1','#9a7c9f']],
  forged: [['#a48c83','#5e565e'],['#a7bad0','#576a86'],['#d2b497','#78666a'],['#79858d','#434b61']],
  spirit: [['#c3b0e3','#776496'],['#82bdc5','#456987'],['#e2afad','#986379'],['#b5d3c5','#64837e']],
} satisfies Record<typeof races[number], string[][]>

const hairPalettes = [
  ['#241e36','#68547c'], ['#694137','#ba7c61'], ['#ac704a','#e7b279'], ['#342b51','#8f80bb'],
  ['#786478','#d0a5cf'], ['#242f44','#5777a3'], ['#bfc5d4','#e9efff'], ['#3a5861','#84b3ac'],
] as const
const eyeColors = ['#ffcf87','#acd7fc','#73dfae','#d8a9fa','#ef9f9a','#eff3d9','#8ddbe0'] as const
const clothes = [
  ['#27374f','#446080','#d4bc95'], ['#394149','#5f6c61','#d7b986'], ['#4b3049','#805573','#e0a47c'],
  ['#353553','#605f8c','#c1b6ee'], ['#4d362c','#865a43','#efc787'], ['#23484c','#4e7772','#badccf'],
  ['#363b57','#62718e','#baccdf'], ['#503846','#8c6870','#e9bbb4'],
] as const
const elementColors = {
  ember:'#ff986e', tide:'#78cfff', stone:'#e9bb81', gale:'#a5e2d7', bloom:'#a2df9a', astral:'#ceabff',
}
const elementAngles = {ember:19,tide:204,stone:41,gale:164,bloom:105,astral:266}

// Use only immutable DNA identity and inherited fields. Work, stage, merchant
// choices, and restoration can all reconstruct this visual identity on demand.
function inherit(dna: DNA) {
  const [birthSeed, slot] = dna.id.split('-')
  const seed = (Number.parseInt(birthSeed,36) ^ Math.imul(Number(slot)+1,0x9e3779b1)) >>> 0
  const random = randomStream(seed)
  const choose = <T>(values: readonly T[]): T => values[Math.floor(random()*values.length)]
  // One seeded permutation per world. The individual slot indexes it without
  // consuming the historical stream used for inherited pigments.
  const speciesStream=randomStream(Number.parseInt(birthSeed,36)^0x7729a5b3)
  const cast=Object.keys(appearanceNames.species) as (keyof typeof appearanceNames.species)[]
  for(let i=cast.length-1;i>0;i--){
    const j=Math.floor(speciesStream()*(i+1))
    ;[cast[i],cast[j]]=[cast[j],cast[i]]
  }
  const species=cast[Number(slot)]??'celestial'
  const race = choose(races)
  const [skin,skinShade] = choose(skinTones[race])
  const [hair,hairAccent] = choose(hairPalettes)
  const [outfitColor,outfitAccent,outfitTrim] = choose(clothes)
  const element = choose(elements)
  return {
    species, race, skin, skinShade, hair, hairAccent, outfitColor, outfitAccent, outfitTrim, element,
    hairShape:choose(hairstyles),
    eyes:choose(eyeColors),
    outfit:choose(outfits),
    silhouette:choose(silhouettes),
    aura:choose(auras),
    auraHue:(elementAngles[element]+dna.genes.hue+360)%360,
    auraColor:elementColors[element],
  } as const
}

// Phaser can sample an individual several times per frame. Reuse the immutable
// phenotype without retaining previous saves or visited worlds.
const phenotypes=new WeakMap<DNA,ReturnType<typeof inherit>>()
export function appearance(dna:DNA) {
  const cached=phenotypes.get(dna)
  if(cached)return cached
  const look=Object.freeze(inherit(dna))
  phenotypes.set(dna,look)
  return look
}
