import { genomes, stats, type Being, type World, type Gear } from './engine.ts'

// A separate combat actor, never part of the immutable three-life roster.
export function creatorBeing(world:World):Being {
  const base=genomes(world.seed^0x12746)[0]
  const dna={...base,id:world.seed.toString(36)+'-creator',attack:6,trait:0}
  return {name:'창조주',job:'warrior',dna,xp:3,trust:100,memories:[],sold:false}
}
export const openingEnergy=(w:World)=>Math.min(100,25+w.resolve)
export function attackDamage(actor:Being, gear:World['gear'], mult=1, warding=false){
  const base=12+stats(actor).attack*.86+gear.blade*4+gear.blood*6-(warding?5:0)
  return Math.max(3,Math.round(base*mult))
}
export function combatValues(w:World,upgrade?:Gear) {
  const gear={...w.gear}
  if(upgrade)gear[upgrade]++
  const {defense,life}=w.powerWith(gear)
  return {attack:attackDamage(creatorBeing(w),gear),defense,life}
}
