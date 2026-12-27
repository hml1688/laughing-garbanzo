import { projectsFor } from '../../content'

export const works = projectsFor('en')
export const items = ['about', 'playground', 'guestbook', ...works.map((p) => p.id)]
export type View = 'home' | 'side' | 'about' | 'playground'
export interface Spot {
  x: number
  y: number
  size: number
}
export const clamp = (min: number, max: number, n: number) => Math.min(max, Math.max(min, n))
export function layout(w: number, h: number, view: View) {
  const portrait = w < h
  const rim = Math.min(0.047 * Math.max(w, h), 0.14 * Math.min(w, h))
  const width = w - rim * 2
  const height = h - rim * 2
  const sidebar = w < 860 ? 0 : Math.min(0.12 * w, 114, height * 0.17 + 22)
  const edge = Math.min(0.145 * h, 145)
  const dx = view === 'side' ? w - sidebar - rim : 0
  const dy = view === 'about' ? h - edge - rim : view === 'playground' ? -h + rim + edge : 0
  const size = portrait
    ? Math.min(width * 0.218, height * 0.112, 96)
    : Math.min(height * 0.119, width * 0.084, 96)
  const floats: Spot[] = []
  const add = (x: number, y: number, s = size) => floats.push({ x: x * w, y: y * h, size: s })
  const narrow = portrait || (width < 610 && height > 400)
  const top = portrait ? (w / h > 0.7 ? 0.19 : 0.165) : 0.225
  const spread = portrait ? 0.226 : 0.342
  add(0.5 - spread, top, size * 1.55)
  add(0.5, top, size * 1.16)
  add(0.5 + spread, top, size * 1.1)
  for (let i = 0; i < works.length; i++) {
    if (narrow) add(0.5 + ((i % 3) - 1) * 0.235, i < 3 ? 0.64 : 0.79)
    else add(0.5 + (i - 2.5) * 0.121, 0.77)
  }
  if (view !== 'home') {
    const vertical = view === 'side'
    const available = vertical ? height : width
    const gap = Math.min(available * (vertical ? 0.11 : portrait ? 0.106 : 0.119), vertical ? 94 : 170)
    const icon = Math.min(65, gap * (vertical ? 0.89 : 0.8), (vertical ? sidebar : edge) * 0.63)
    const order = [0, 3, 4, 5, 6, 7, 8, 1]
    floats.forEach((p, i) => {
      const j = order.indexOf(i)
      const pos = (j - 3.5) * gap
      p.x = vertical ? w - sidebar * 0.5 : w / 2 + pos
      p.y = vertical ? h / 2 + pos : view === 'about' ? h - edge * 0.5 : edge * 0.5
      p.size = j < 0 ? 0 : icon * (i === 0 ? 1.16 : i === 1 ? 1.07 : 1)
    })
  }
  return { w, h, rim, width, height, dx, dy, floats, portrait, narrow, sidebar, edge, view }
}
export type Layout = ReturnType<typeof layout>
