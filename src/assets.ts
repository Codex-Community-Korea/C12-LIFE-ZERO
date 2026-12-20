import { creator, sovereign, spirit } from './art/figures.ts'
import { landscape } from './art/landscape.ts'
import { affinities, jobs, type Ending } from './engine.ts'

declare const __ASSETS__: string[]
const inventory = new Set(__ASSETS__)
function lookup(stem:string, formats = ['webp','png','jpg']) {
  const file = formats.map(ext => stem + '.' + ext).find(key => inventory.has(key))
  return file && '/assets/' + file
}

export const pictures: Record<string, { url?: string, draw?: () => HTMLCanvasElement }> = {}
function register(key:string, stem:string, draw?:()=>HTMLCanvasElement) {
  pictures[key] = {url:lookup(stem),draw}
}
const pack = import.meta.glob<string>('../art-pack-01/LIFE_ZERO_Art_Pack_01/*/*.png',{
  eager:true,query:'?url',import:'default',
})
function original(name:string){
  return pack['../art-pack-01/LIFE_ZERO_Art_Pack_01/'+name+'.png']
}
export const lineages=['amber','cyan','violet']
for(const id of lineages){
  const stem='characters/dna-'+id+'-growth'
  pictures[id]={url:lookup(stem)??original(stem)}
}
for(const name of ['title','field','battle','signal'] as const) {
  register(name, (name==='signal'?'endings/':'environment/')+name, ()=>landscape(name))
}
pictures.field.url ??= original('environment/main-field')
for(const name of ['control','freedom','defeat','rescue'] as Ending[]) register(name,'endings/'+name)
register('creator','characters/creator',creator)
register('merchant','enemies/merchant',()=>sovereign(true))
register('sovereign','enemies/sovereign',()=>sovereign(false))
for(const job of jobs) {
  for (let s=0; s<=3; s++) {
    for(const [i,tint] of affinities.entries()) {
      const id = job+'-'+s+'-'+i
      register(id,'characters/'+id,()=>spirit(job,s,tint.color))
      pictures[id].url ??= lookup('characters/'+job+'-'+s)
    }
  }
}
export const cueFile = (name:string) => lookup('audio/'+name,['mp3','ogg','wav'])
