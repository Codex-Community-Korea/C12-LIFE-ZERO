import { bond, stage, type Being } from './engine.ts'
import { appearance } from './dna-appearance.ts'

const skills={
  loyal:{label:'결속 치유',reach:230,power:172},
  protective:{label:'수호 맹세',reach:143,power:152},
  fierce:{label:'불꽃 폭발',reach:192,power:230},
}

// Totals before target-specific damage rules and resource caps. The older
// modes keep their original ranges and strengths regardless of growth.
export function resonance(b:Being){
  const trait=b.dna.genes.trait
  const {element}=appearance(b.dna)
  const level=b.adventure?stage(b):0
  const skill=skills[trait]
  const bonus=trait==='fierce'?15*level+(element==='ember'?25:0):0
  return {
    label:skill.label,
    reach:skill.reach+7*level+(element==='gale'?29:0),
    heal:(trait==='loyal'?8+2*level+Math.floor(bond(b)/19):0)+(element==='tide'?4:element==='bloom'?6:0),
    poise:(trait==='protective'?28:0)+(element==='stone'?18:0),
    charge:element==='astral'?13:0,
    invuln:trait==='protective'?(56+8*level)/100:0,
    mult:(skill.power+bonus)/100,
  }
}
