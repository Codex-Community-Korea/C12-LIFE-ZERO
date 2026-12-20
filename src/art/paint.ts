import { randomStream } from '../engine.ts'

export const tau = Math.PI * 2
export type Ink = string | CanvasGradient
export type Pen = CanvasRenderingContext2D

export function canvas(w: number, h: number) {
  const surface = document.createElement('canvas')
  surface.width = w
  surface.height = h
  return surface.getContext('2d')!
}

export function gradient(c: Pen, y: number, end: number, colors: string[]) {
  const g = c.createLinearGradient(0, y, 0, end)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}

export function glow(c: Pen, x: number, y: number, radius: number, color: string, height = radius) {
  c.save()
  c.translate(x, y)
  c.scale(1, height / radius)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, radius)
  g.addColorStop(0, color)
  g.addColorStop(1, color.startsWith('#') ? color.slice(0, 7) + '00' : 'transparent')
  c.fillStyle = g
  c.fillRect(-radius, -radius, radius * 2, radius * 2)
  c.restore()
}

export function ellipse(c: Pen, x: number, y: number, r: number, h: number, fill?: Ink, stroke?: Ink, width = 1) {
  c.beginPath()
  c.ellipse(x, y, r, h, 0, 0, tau)
  if (fill) { c.fillStyle = fill; c.fill() }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke() }
}

export function path(c: Pen, d: string, fill?: Ink, stroke?: Ink, width = 1) {
  const shape = new Path2D(d)
  if (fill) { c.fillStyle = fill; c.fill(shape) }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(shape) }
}

export function poly(c: Pen, coords: number[], fill?: Ink, stroke?: Ink, width = 1) {
  c.beginPath()
  c.moveTo(coords[0], coords[1])
  for (let i = 2; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1])
  if (fill) { c.fillStyle = fill; c.fill() }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke() }
}
export function star(c: Pen, x: number, y: number, r: number, ink: Ink = '#ffedb9') {
  poly(c, [x, y-r, x+r*.15, y-r*.17, x+r*.7, y, x+r*.15, y+r*.17, x, y+r, x-r*.15, y+r*.17, x-r*.7, y, x-r*.15, y-r*.17], ink)
}

// Deterministic multi-scale pigment texture, shared by the illustrated backdrops.
let grid: Float32Array
export function noise(x: number, y: number) {
  if (!grid) {
    const r = randomStream(325)
    grid = Float32Array.from({length: 65536}, r)
  }
  const u = Math.floor(x), v = Math.floor(y)
  const fx = x - u, fy = y - v
  const tx = fx * fx * (3 - 2 * fx), ty = fy * fy * (3 - 2 * fy)
  const i = u + v * 257
  return (grid[i & 65535] * (1-tx) + grid[(i+1) & 65535] * tx) * (1-ty)
    + (grid[(i+257) & 65535] * (1-tx) + grid[(i+258) & 65535] * tx) * ty
}
export function turbulence(x: number, y: number) {
  return noise(x,y)*.48 + noise(x*2.2,y*2.2)*.26 + noise(x*4.7,y*4.7)*.14 +
    noise(x*10,y*10)*.075 + noise(x*22,y*22)*.045 + noise(x*48,y*48)*.026
}

export function grain(c: Pen) {
  const r = randomStream(17)
  const w = c.canvas.width, h = c.canvas.height
  const image = c.getImageData(0,0,w,h)
  for (let i=0; i<image.data.length; i+=4) {
    const value = (r() + r() - 1) * 11
    for (let k=0; k<3; k++) image.data[i+k] += value
  }
  c.putImageData(image,0,0)
}
