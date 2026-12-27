import type { Language } from '../../content'
import type { Layout, Spot } from './layout'
export interface Frame {
  layout: Layout
  page: string
  layers: HTMLElement[]
  messages: string[]
  spots: (Spot & { width?: number; shown?: boolean })[]
  hot: number
  flying: boolean
  lang: Language
  night: boolean
  paused: boolean
  reduced: boolean
}
export function buildPool(
  canvas: HTMLCanvasElement,
  state: Frame,
): {
  render: (now: number) => void
  drag: (index: number, x: number, y: number) => void
  point: (x: number, y: number, down: boolean, kind: string) => void
  ripple: (x: number, y: number, power: number) => void
  destroy: () => void
  pause: () => void
}
