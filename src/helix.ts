export function animateHelix(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const { width, height } = canvas
  const hue = Number(canvas.dataset.hue)
  const bond = Number(canvas.dataset.bond) / 100
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const start = performance.now()
  const count = 40
  function frame(now: number) {
    if (!ctx || !canvas.isConnected) return
    const time = motion.matches ? 0 : (now - start) / 1000
    ctx.clearRect(0, 0, width, height)
    for (let i = 0; i < 44; i++) {
      const x = (i * 101.3) % width
      const y = ((i * 67.7 - time * (9 + i % 4)) % height + height) % height
      ctx.fillStyle = `hsla(${hue + i % 24},88%,77%,${.11 + .17 * (1 + Math.sin(time + i))})`
      ctx.beginPath()
      ctx.arc(x, y, 1 + (i % 6 === 0 ? 1.4 : 0), 0, Math.PI * 2)
      ctx.fill()
    }
    const rings = Array.from({ length: count + 1 }, (_, i) => {
      const along = i / count
      const angle = along * Math.PI * 5.5 - time * (.83 + bond * .35)
      const radius = 89 + 28 * Math.sin(along * Math.PI)
      return [0, Math.PI].map(offset => {
        const depth = (Math.cos(angle + offset) + 1) / 2
        return { x: width / 2 + Math.sin(angle + offset) * radius + (along - .5) * 79,
          y: 43 + along * (height - 86) + (depth - .5) * 21, depth }
      })
    })
    for (let i = 0; i < count; i += 2) {
      const [a, b] = rings[i]
      const gradient = ctx.createLinearGradient(a.x, a.y, b.x, b.y)
      gradient.addColorStop(0, `hsla(${hue},95%,77%,.7)`)
      gradient.addColorStop(.5, `hsla(${hue + 25},90%,71%,${.22 + .22 * bond})`)
      gradient.addColorStop(1, `hsla(${hue + 45},95%,83%,.7)`)
      ctx.strokeStyle = gradient
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
      ctx.stroke()
    }
    const strands = rings.slice(1).flatMap((pair, i) => pair.map((end, side) => ({ end, begin: rings[i][side], side })))
    strands.sort((a, b) => a.end.depth - b.end.depth)
    for (const { end, begin, side } of strands) {
      const color = `hsla(${hue + side * 43},91%,${61 + end.depth * 28}%,${.35 + end.depth * .65})`
      ctx.lineCap = 'round'
      ctx.shadowColor = color
      ctx.shadowBlur = end.depth * 13
      ctx.strokeStyle = color
      ctx.fillStyle = color
      ctx.lineWidth = 1.6 + end.depth * 3.4
      ctx.beginPath()
      ctx.moveTo(begin.x, begin.y)
      ctx.lineTo(end.x, end.y)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(end.x, end.y, 2 + end.depth * 3, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.shadowBlur = 0
    if (!motion.matches) requestAnimationFrame(frame)
  }
  frame(start)
}
