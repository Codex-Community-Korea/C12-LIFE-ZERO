import { ceiling, floor, type Obstacle, type Point } from './expeditions.ts'

const clamp = (n:number,min:number,max:number) => Math.max(min,Math.min(max,n))
const distance = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.y-b.y)

// The field has a few circular rocks. A small visibility graph, expanded by
// the actor's footprint, lets a click trace a smooth route around either side.
export function clearLine(from:Point,to:Point,rocks:Obstacle[],radius:number) {
  const dx=to.x-from.x,dy=to.y-from.y
  const length=dx*dx+dy*dy
  return rocks.every(s=>{
    const t=length?clamp(((s.x-from.x)*dx+(s.y-from.y)*dy)/length,0,1):0
    return (s.x-from.x-t*dx)**2+(s.y-from.y-t*dy)**2 >= (s.r+radius)**2
  })
}

export function findRoute(start:Point,goal:Point,rocks:Obstacle[],radius:number,left:number,right:number):Point[] {
  if(!Number.isFinite(goal.x)||!Number.isFinite(goal.y))return []
  const inside=(x:number,y:number)=>({
    x:clamp(x,left+23+radius,right-14-radius),
    y:clamp(y,ceiling+radius,floor-radius),
  })
  let end=inside(goal.x,goal.y)
  // A click on the painted surface of a rock should approach its near face.
  // Project along the incoming ray, keeping the footprint just outside.
  for(const rock of rocks){
    const r=rock.r+radius
    if(distance(end,rock)>=r)continue
    const length=distance(start,end)
    if(!length)return []
    const dx=(end.x-start.x)/length,dy=(end.y-start.y)/length
    const ahead=(rock.x-start.x)*dx+(rock.y-start.y)*dy
    const side=(rock.x-start.x)*dy-(rock.y-start.y)*dx
    const stop=Math.max(0,ahead-Math.sqrt(Math.max(0,r*r-side*side))-.25)
    end=inside(start.x+dx*stop,start.y+dy*stop)
  }
  if(clearLine(start,end,rocks,radius))return [end]
  const points=[start]
  const reachable=clearLine(end,end,rocks,radius)
  if(reachable)points.push(end)
  for(const rock of rocks){
    // Keep the chords between neighbouring samples outside the rock as well.
    const ring=(rock.r+radius+2)/Math.cos(Math.PI/16)
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8
      const p=inside(rock.x+ring*Math.cos(a),rock.y+ring*Math.sin(a))
      if(clearLine(p,p,rocks,radius))points.push(p)
    }
  }
  const cost=points.map(()=>Infinity),previous=points.map(()=>-1)
  const closed=new Set<number>()
  let best=0
  cost[0]=0
  while(true){
    let current=-1
    for(let i=0;i<points.length;i++){
      if(!closed.has(i)&&Number.isFinite(cost[i])&&(current===-1||cost[i]<cost[current]))current=i
    }
    if(current===-1)break
    closed.add(current)
    const p=points[current]
    if(distance(p,end)<distance(points[best],end))best=current
    if(reachable&&current===1)break
    for(let i=1;i<points.length;i++){
      if(closed.has(i))continue
      const next=cost[current]+distance(p,points[i])
      if(next>=cost[i]||!clearLine(p,points[i],rocks,radius))continue
      previous[i]=current
      cost[i]=next
    }
  }
  const path:Point[]=[]
  // Clicking a solid or an inaccessible edge stops at its nearest safe side.
  for(let i=best;i>0;i=previous[i])path.push(points[i])
  return path.reverse()
}
