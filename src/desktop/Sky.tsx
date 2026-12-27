import { useEffect, useRef } from 'react'
import { reduced } from './scroll'

type Dot = { x: number; y: number; birth: number; strength: number; vx: number; vy: number }

export function Sky() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (reduced()) return
    const el = canvas.current!
    const context = el.getContext('2d')
    if (!context) return
    const ctx = context
    let bounds = el.getBoundingClientRect()
    const points = new Map<number, Dot>()
    const echoes: { x: number; y: number; birth: number }[] = []
    const dpi = Math.min(2, devicePixelRatio)
    const cell = 6
    let frame = 0
    const resize = new ResizeObserver(() => {
      bounds = el.parentElement!.getBoundingClientRect()
      el.width = Math.floor(bounds.width * dpi)
      el.height = Math.floor(bounds.height * dpi)
      ctx.scale(dpi, dpi)
      points.clear()
    })
    resize.observe(el)
    function draw(now: number) {
      ctx.clearRect(0, 0, bounds.width, bounds.height)
      ctx.fillStyle = 'rgb(96,120,160)'
      for (const [k, p] of points) {
        const age = Math.max(0, (now - p.birth) / 950)
        if (age >= 1) {
          points.delete(k)
          continue
        }
        ctx.globalAlpha = p.strength * (1 - age) ** 2
        const r = Math.min(3.2, 1.4 + p.strength * 10)
        ctx.fillRect(p.x + age * p.vx, p.y + age * p.vy, r, r)
      }
      for (let i = echoes.length - 1; i >= 0; i--) {
        const wave = echoes[i]
        const t = Math.max(0, (now - wave.birth) / 740)
        if (t >= 1) {
          echoes.splice(i, 1)
          continue
        }
        const r = 8 + 105 * (1 - (1 - t) ** 3)
        ctx.globalAlpha = 0.25 * (1 - t)
        for (let a = 0; a < 2 * Math.PI; a += cell / r) {
          ctx.fillRect(
            Math.round((wave.x + Math.cos(a) * r) / cell) * cell,
            Math.round((wave.y + Math.sin(a) * r) / cell) * cell,
            3,
            3,
          )
        }
      }
      frame = points.size || echoes.length ? requestAnimationFrame(draw) : 0
    }
    let prev: { x: number; y: number; t: number } | undefined
    function trail(e: PointerEvent) {
      const x = e.clientX - bounds.left,
        y = e.clientY - bounds.top
      const now = performance.now()
      if (e.type === 'pointerdown') echoes.push({ x, y, birth: now })
      const last = prev && now - prev.t < 135 ? prev : { x, y }
      const dx = x - last.x,
        dy = y - last.y
      const steps = Math.min(20, 1 + Math.floor(Math.hypot(dx, dy) / 18))
      for (let i = 1; i <= steps; i++) {
        const cx = Math.round((last.x + (dx * i) / steps) / cell)
        const cy = Math.round((last.y + (dy * i) / steps) / cell)
        for (let u = -15; u <= 15; u++) {
          for (let v = -15; v <= 15; v++) {
            const weight = 1 - Math.sqrt(u * u + v * v) / 16
            if (weight <= 0 || Math.random() > weight * weight) continue
            const key = (cy + v) * 10000 + cx + u
            const strength = weight * (0.07 + Math.random() * 0.16)
            const p = points.get(key)
            if (p && p.strength * (1 - (now - p.birth) / 950) > strength) continue
            points.set(key, {
              x: (cx + u) * cell,
              y: (cy + v) * cell,
              birth: now,
              strength,
              vx: u * 0.8,
              vy: v * 0.8 - 4,
            })
          }
        }
      }
      el.parentElement!.style.setProperty('--sky-x', ((x / bounds.width) * 100).toFixed(1) + '%')
      el.parentElement!.style.setProperty('--sky-y', ((y / bounds.height) * 100).toFixed(1) + '%')
      prev = { x, y, t: now }
      if (!frame) frame = requestAnimationFrame(draw)
    }
    window.addEventListener('pointermove', trail, { passive: true })
    window.addEventListener('pointerdown', trail, { passive: true })
    return () => {
      resize.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', trail)
      window.removeEventListener('pointerdown', trail)
    }
  }, [])
  return (
    <>
      <div className="bg-fluid" aria-hidden="true" />
      <canvas ref={canvas} className="bg-pixels" aria-hidden="true" />
    </>
  )
}
