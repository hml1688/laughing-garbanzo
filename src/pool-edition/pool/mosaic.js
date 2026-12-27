// Pool motion study for Jiajie Hao. Rendering, optics and motion adapted from
// https://kiabai.me/ (Kia Bai), original pool-core, pool-water, pool-deck,
// pool-lens and pool-scenes. Local-only prototype. See README.md for credits.
const TEXT_D = 0.04,
  TEXT_PPU = 512,
  MAX_LINES = 4
const TEXT_REACH = Math.ceil(TEXT_D * TEXT_PPU + 0.5) + 1
const TEXT_STEPS = [1, -1].map((way) =>
  Uint8Array.from({ length: TEXT_REACH * TEXT_REACH + 1 }, (_, d2) =>
    Math.round(
      (Math.max(-1, Math.min(1, (way * (Math.sqrt(d2) - 0.5)) / TEXT_PPU / TEXT_D)) * 0.5 + 0.5) * 255,
    ),
  ),
)
export function edgeMap(px, W, H) {
  const N = W * H,
    R = TEXT_REACH,
    R2 = R * R,
    K = new Uint8Array(N),
    G = new Uint8Array(N),
    q = new Uint8Array(N),
    hx = new Uint8Array(W)
  for (let i = 0; i < N; i++) K[i] = px[i * 4] > 127 ? 1 : 0
  G.fill(R, 0, W)
  for (let i = W; i < N; i++) G[i] = K[i] !== K[i - W] ? 1 : Math.min(R, G[i - W] + 1)
  for (let i = N - W - 1; i >= 0; i--) {
    const u = K[i] !== K[i + W] ? 1 : G[i + W] + 1
    if (u < G[i]) G[i] = u
  }
  for (let y = 0; y < H; y++) {
    const row = y * W
    let n = R + 1
    for (let x = 0; x < W; x++) {
      const i = row + x
      n =
        G[i] < R || (x > 0 && K[i] !== K[i - 1]) || (x < W - 1 && K[i] !== K[i + 1])
          ? 0
          : Math.min(R + 1, n + 1)
      hx[x] = n
    }
    n = R + 1
    for (let x = W - 1; x >= 0; x--) {
      n = hx[x] === 0 ? 0 : Math.min(R + 1, n + 1)
      if (n < hx[x]) hx[x] = n
    }
    for (let x = 0; x < W; x++) {
      const i = row + x,
        s = K[i]
      let best = R2
      if (hx[x] <= R) {
        best = Math.min(R2, G[i] * G[i])
        for (let d = 1; d * d < best; d++) {
          const dd = d * d
          if (x >= d) {
            const j = i - d,
              c = K[j] !== s ? dd : dd + G[j] * G[j]
            if (c < best) best = c
          }
          if (x + d < W) {
            const j = i + d,
              c = K[j] !== s ? dd : dd + G[j] * G[j]
            if (c < best) best = c
          }
        }
      }
      q[i] = TEXT_STEPS[s][best]
    }
  }
  return q
}
export function floorMap({ W, H, px, line, logo }) {
  const word = edgeMap(px, W, H),
    out = new Uint8Array(W * H * 4)
  for (let y = 0, i = 0, o = 0; y < H; y++)
    for (let x = 0; x < W; x++, i++, o += 4) {
      out[o] = out[o + 2] = word[i]
      out[o + 1] = line[y]
      out[o + 3] = 255
    }
  if (!logo) return out
  const { x0, y0, w, h } = logo,
    near = edgeMap(logo.px, w, h),
    E = TEXT_REACH + 2
  const xa = x0 ? E : 0,
    ya = y0 ? E : 0,
    xz = x0 + w < W ? w - E : w,
    yz = y0 + h < H ? h - E : h
  for (let y = ya; y < yz; y++)
    for (let x = xa; x < xz; x++) out[((y0 + y) * W + x0 + x) * 4 + 2] = near[y * w + x]
  return out
}
