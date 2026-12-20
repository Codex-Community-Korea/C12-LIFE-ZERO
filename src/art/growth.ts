import type { Textures } from 'phaser'
import { canvas } from './paint.ts'

// The source strips have unequal spacing. Divide at the clear gutters,
// then trim alpha independently. Retain the very first row of the tallest figure.
export function growthFrames(texture:Textures.Texture) {
  const src=texture.getSourceImage()
  if(!(src instanceof HTMLImageElement)) return
  const w=src.naturalWidth,h=src.naturalHeight
  const ctx=canvas(w,h)
  ctx.drawImage(src,0,0)
  const pixels=ctx.getImageData(0,0,w,h).data
  const edges=[0,.22,.45,.69,1].map(n=>Math.round(n*w))
  for(let s=0;s<4;s++){
    const left=edges[s],right=edges[s+1]
    let minX=right,maxX=left,minY=h,maxY=0
    for(let y=0;y<h;y++){
      for(let x=left;x<right;x++){
        if(pixels[4*(y*w+x)+3]<24)continue
        minX=Math.min(x,minX)
        maxX=Math.max(x,maxX)
        minY=Math.min(y,minY)
        maxY=Math.max(y,maxY)
      }
    }
    if(minX>=maxX||minY>=maxY)continue
    const x=Math.max(left,minX-3),y=Math.max(0,minY-3)
    texture.add('stage'+s,0,x,y,Math.min(maxX+4,right)-x,Math.min(maxY+4,h)-y)
  }
}
