import { useEffect, useRef } from 'react'
import type { Settings } from './Playground'

// Diffuse samples at the centres of the frosted sleeves, in shade and daylight.
const sleeves = [
  [
    [35, 35, 36],
    [61, 61, 61],
  ],
  [
    [72, 68, 59],
    [143, 133, 113],
  ],
  [
    [38, 65, 66],
    [64, 113, 112],
  ],
  [
    [49, 63, 99],
    [79, 101, 167],
  ],
  [
    [44, 68, 56],
    [79, 128, 112],
  ],
  [
    [88, 53, 57],
    [164, 97, 98],
  ],
  [
    [105, 81, 40],
    [213, 169, 92],
  ],
]
const w = 480,
  h = 680
async function fetchMap(name: string) {
  const img = new Image()
  img.src = '/folio/folder-frost-' + name + '.webp'
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')!
  c.drawImage(img, 0, 0)
  return c.getImageData(0, 0, w, h).data
}
let surface: Promise<Uint8ClampedArray[]> | undefined

// Use the desk's normal map for highlights and its baked irradiance for the
// translucent rim. A shared input texture keeps this usable without WebGL.
export function Material({ index, dark, settings }: { index: number; dark: boolean; settings: Settings }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { direction, height, temperature, glow, shading } = settings
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let stale = false
    surface ??= Promise.all([fetchMap('lightmap'), fetchMap('maps')])
    surface
      .then(([light, normal]) => {
        if (stale) return
        const out = ctx.createImageData(w, h)
        const pixels = out.data
        const pigment = sleeves[index][dark ? 0 : 1]
        const base = shading === 'clay' ? [162, 159, 155] : pigment
        const phi = (direction * Math.PI) / 180
        const dx = Math.cos(phi),
          dy = Math.sin(phi)
        const warmth = (6500 - temperature) / 3800
        const strength = (1.25 - height / 264) * (dark ? 0.92 : 1.1)
        const edgeGlow = dark
          ? glow * strength * (index === 0 ? 0.8 : 0.56)
          : strength * (index === 0 ? 0.73 : 0.51)
        const cast = [warmth * 23, Math.min(0, warmth) * 8, -warmth * 26]
        let noise = 1298
        for (let y = 0, i = 0; y < h; y++) {
          const v = y / h - 0.5,
            band = 4 * Math.exp(-(((v - 0.18) * 32) ** 2))
          for (let x = 0; x < w; x++, i += 4) {
            const u = x / w - 0.5
            const nx = (normal[i] - 128) / 128,
              ny = (normal[i + 1] - 128) / 128
            const edge = normal[i + 2]
            const gloss = light[i] * 0.21 + light[i + 1] * 0.26 + light[i + 2] * 0.09 - 10
            const hotspot = (dx * nx + dy * ny) * 96
            const ambient = (dx * u + dy * v) * -11
            noise = (Math.imul(1664525, noise) + 1013904223) >>> 0
            let value = (gloss + hotspot) * edgeGlow + band + ambient + ((noise >>> 24) - 127) * 0.039
            if (index === 4 && (x % 26 < 1 || y % 26 < 1)) value += 6
            for (let k = 0; k < 3; k++) {
              pixels[i + k] =
                shading === 'normals'
                  ? normal[i + k]
                  : shading === 'occlusion'
                    ? 255 - light[i + 1]
                    : shading === 'height'
                      ? 255 - edge
                      : shading === 'albedo'
                        ? pigment[k]
                        : base[k] + value + cast[k] + Math.max(0, value) * 0.004 * (pigment[k] - pigment[0])
            }
            pixels[i + 3] = 255
          }
        }
        ctx.putImageData(out, 0, 0)
      })
      .catch(() => {
        /* Keep the flat, printed cover when textures are unavailable. */
      })
    return () => {
      stale = true
    }
  }, [index, dark, direction, height, temperature, glow, shading])
  return <canvas width={w} height={h} aria-hidden="true" ref={ref} />
}
