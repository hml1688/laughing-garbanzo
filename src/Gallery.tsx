import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as DragEvent } from 'react'
import './gallery.css'

type GalleryProps = {
  projects: readonly { id: string; name: string; category: string }[]
  returnTo: number | null
  onOpen: (index: number) => void
  lang: 'zh' | 'en'
}

type Drag = {
  id: number
  origin: number
  start: number
  last: number
  time: number
  velocity: number
  active: boolean
}

const wrap = (n: number, count: number) => ((n % count) + count) % count
const cover = (id: string) => `/projects/${id}.webp`
const padded = (n: number) => String(n).padStart(2, '0')
const interval = 6500

// Inverse lens projection. The central image stays almost flat and legible.
// Its neighbours wrap towards the viewer with a very slight spectral fringe.
const fragmentShader = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D previousMap, activeMap, nextMap;
  uniform vec2 screenSize, slideSize, cropPrevious, cropActive, cropNext;
  uniform float displacement, gap, phase, portrait;

  vec3 samplePanel(sampler2D tex, vec2 uv, float fringe) {
    vec2 shift = vec2(fringe, fringe * .18);
    vec3 center = texture2D(tex, uv).rgb;
    if (abs(fringe) < .0002) return center;
    vec3 right = texture2D(tex, uv + shift).rgb;
    vec3 left = texture2D(tex, uv - shift).rgb;
    return mix(center, vec3(right.r, center.g, left.b), .78);
  }

  void main() {
    vec2 screen = vUv - .5;
    vec2 p = screen * screenSize / slideSize;
    float shoulder = (.5 + gap * .5) * slideSize.x / screenSize.x;
    float edge = clamp((abs(screen.x) - shoulder) / (.5 - shoulder), 0., 1.);
    float curve = pow(edge, 1.68) * (1. - portrait);
    float bend = smoothstep(0., .52, abs(p.x));
    p.y = (p.y - .115 * curve) / (1. + .034 * bend + .47 * curve);
    p.x *= 1. + .004 * (1. - smoothstep(0., .5, abs(p.y)));
    p.x += sign(p.x) * .54 * edge * p.y * p.y * (1. - portrait);
    p.x += displacement * (1. + gap);
    float frame = floor(p.x / (1. + gap) + .5);
    p.x -= frame * (1. + gap);

    vec2 dist = (.5 - abs(p)) * slideSize;
    float mask = smoothstep(-.7, .7, min(dist.x, dist.y));
    if (abs(frame) > 1.) mask = 0.;
    float rim = length(screen * vec2(1.58, 2.25)) - 1.;
    float glint = portrait * (.21 * exp(-abs(rim) * 180.) + .07 * exp(-abs(rim) * 21.));
    if (mask < .001) {
      gl_FragColor = vec4(.61, .68, .81, glint);
      return;
    }

    vec2 crop = frame < 0. ? cropPrevious : frame > 0. ? cropNext : cropActive;
    // Keep a tiny overscan for a slow camera push on the still covers.
    float zoom = .98 + .018 * sin(phase);
    vec2 uv = .5 + p * crop * zoom;
    float shift = .0065 * sign(screen.x) * curve;
    vec3 color;
    if (frame < 0.) color = samplePanel(previousMap, uv, shift);
    else if (frame > 0.) color = samplePanel(nextMap, uv, shift);
    else color = samplePanel(activeMap, uv, shift);
    gl_FragColor = vec4(color * (1. - .14 * curve), mask);
  }
`

async function createLens(canvas: HTMLCanvasElement, ids: string[]) {
  const THREE = await import('three')
  if (!canvas.getContext('webgl2', { alpha: true })) return
  const loader = new THREE.TextureLoader()
  const images = await Promise.allSettled(ids.map((id) => loader.loadAsync(cover(id))))
  const maps = images.flatMap((image) => (image.status === 'fulfilled' ? [image.value] : []))
  if (maps.length !== ids.length || !canvas.isConnected) {
    maps.forEach((map) => map.dispose())
    return
  }

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6))
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 2)
  camera.position.z = 1
  const u = {
    screenSize: { value: new THREE.Vector2() },
    slideSize: { value: new THREE.Vector2() },
    gap: { value: 0 },
    displacement: { value: 0 },
    phase: { value: 0 },
    portrait: { value: 0 },
    previousMap: { value: maps[0] },
    activeMap: { value: maps[0] },
    nextMap: { value: maps[0] },
    cropPrevious: { value: new THREE.Vector2() },
    cropActive: { value: new THREE.Vector2() },
    cropNext: { value: new THREE.Vector2() },
  }
  const material = new THREE.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader,
  })
  const plane = new THREE.PlaneGeometry(2, 2)
  scene.add(new THREE.Mesh(plane, material))

  // The shader samples display-encoded pixels and writes them directly.
  const crops = maps.map((map) => {
    const aspect = map.image.width / map.image.height
    return new THREE.Vector2(Math.min(1, 16 / 9 / aspect), Math.min(1, (aspect * 9) / 16))
  })
  return {
    resize(width: number, height: number, slideWidth: number, gap: number) {
      renderer.setSize(width, height, false)
      u.screenSize.value.set(width, height)
      u.slideSize.value.set(slideWidth, slideWidth / 1.84)
      u.gap.value = gap
      u.portrait.value = width < height ? 1 : 0
    },
    draw(position: number, time: number) {
      const index = Math.round(position)
      const previous = wrap(index - 1, maps.length)
      const selected = wrap(index, maps.length)
      const next = wrap(index + 1, maps.length)
      u.previousMap.value = maps[previous]
      u.activeMap.value = maps[selected]
      u.nextMap.value = maps[next]
      u.cropPrevious.value = crops[previous]
      u.cropActive.value = crops[selected]
      u.cropNext.value = crops[next]
      u.phase.value = time * 0.00045
      u.displacement.value = position - index
      renderer.render(scene, camera)
    },
    dispose() {
      maps.forEach((map) => map.dispose())
      plane.dispose()
      material.dispose()
      renderer.dispose()
    },
  }
}

export default function Gallery({ projects, lang, onOpen, returnTo }: GalleryProps) {
  const stage = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [index, setIndex] = useState(0)
  const [ready, setReady] = useState(false)
  const motion = useRef({ position: 0, target: 0, step: 1, next: 0, dirty: true })
  const drag = useRef<Drag | null>(null)
  const suppressed = useRef(false)
  const key = projects.map((project) => project.id).join('/')
  const item = projects[index]

  useEffect(() => {
    if (returnTo == null) return
    const m = motion.current
    const current = Math.round(m.position)
    m.target = current + returnTo - wrap(current, projects.length)
    m.position = m.target
    m.next = performance.now() + interval
    m.dirty = true
  }, [returnTo, projects.length])

  function moveBy(offset: number) {
    motion.current.target = Math.round(motion.current.target) + offset
    motion.current.next = performance.now() + interval
  }

  useEffect(() => {
    const root = stage.current
    const surface = canvas.current
    if (!root || !surface || !key) return
    const ids = key.split('/')
    const m = motion.current
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let lens: Awaited<ReturnType<typeof createLens>>
    let disposed = false
    let ratio = 0
    let current = 0
    let tick = 0
    let last = 0
    m.dirty = true

    function resize() {
      const w = root!.clientWidth
      const h = root!.clientHeight
      const width = Math.min(0.82 * w, 1.104 * h)
      const gap = w < h ? 0.16 : 0.055
      root!.style.setProperty('--panel', `${width}px`)
      root!.style.setProperty('--step', `${width * (1 + gap)}px`)
      m.step = width * (1 + gap)
      lens?.resize(w, h, width, gap)
      m.dirty = true
    }

    function draw(time: number) {
      tick = requestAnimationFrame(draw)
      const moving = Math.abs(m.target - m.position) > 0.0001
      if (!moving && !m.dirty && time - last < 1000 / 30) return
      if (document.querySelector('dialog[open], [aria-modal="true"]:not(dialog):not([hidden])')) {
        m.next = time + interval
        return
      }
      if (
        !reduced.matches &&
        time > m.next &&
        !drag.current &&
        ratio > 0.25 &&
        !root!.querySelector(':focus-visible')
      )
        moveBy(1)

      const dt = Math.min(64, time - last)
      last = time
      if (!moving && reduced.matches && !m.dirty) return
      const ease = reduced.matches ? 1 : 1 - Math.exp(-dt / (drag.current?.active ? 32 : 145))
      m.position += (m.target - m.position) * ease
      if (Math.abs(m.target - m.position) < 0.0001) m.position = m.target
      const nearest = wrap(Math.round(m.position), ids.length)
      if (nearest !== current) {
        current = nearest
        setIndex(nearest)
      }
      lens?.draw(m.position, reduced.matches ? 0 : time)
      m.dirty = false
    }

    const sizeObserver = new ResizeObserver(resize)
    sizeObserver.observe(root)
    resize()
    const preload = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        preload.disconnect()
        createLens(surface, ids)
          .then((instance) => {
            if (disposed) return instance?.dispose()
            if (!instance) return
            lens = instance
            resize()
            lens.draw(m.position, 0)
            setReady(true)
          })
          .catch(() => setReady(false))
      },
      { rootMargin: '50% 0px' },
    )
    preload.observe(root)

    const visibility = new IntersectionObserver(
      ([entry]) => {
        ratio = entry.intersectionRatio
        if (entry.isIntersecting && !tick) {
          last = performance.now()
          m.next = last + interval
          tick = requestAnimationFrame(draw)
        } else if (!entry.isIntersecting) {
          cancelAnimationFrame(tick)
          tick = 0
        }
      },
      { threshold: [0, 0.25, 0.5] },
    )
    visibility.observe(root)

    function onKey(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]')) return
      if (!root!.contains(document.activeElement) && ratio < 0.5) return
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      moveBy(event.key === 'ArrowRight' ? 1 : -1)
    }
    function lost(event: Event) {
      event.preventDefault()
      setReady(false)
    }
    function restored() {
      m.dirty = true
      setReady(Boolean(lens))
    }
    window.addEventListener('keydown', onKey)
    surface.addEventListener('webglcontextlost', lost)
    surface.addEventListener('webglcontextrestored', restored)
    return () => {
      disposed = true
      sizeObserver.disconnect()
      preload.disconnect()
      visibility.disconnect()
      cancelAnimationFrame(tick)
      window.removeEventListener('keydown', onKey)
      surface.removeEventListener('webglcontextlost', lost)
      surface.removeEventListener('webglcontextrestored', restored)
      lens?.dispose()
    }
  }, [key])

  function start(event: DragEvent<HTMLElement>) {
    if (!event.isPrimary || event.button !== 0) return
    suppressed.current = false
    drag.current = {
      id: event.pointerId,
      origin: motion.current.position,
      start: event.clientX,
      last: event.clientX,
      time: event.timeStamp,
      velocity: 0,
      active: false,
    }
  }
  function pan(event: DragEvent<HTMLElement>) {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    const dx = d.start - event.clientX
    if (!d.active) {
      if (Math.abs(dx) < 6) return
      event.currentTarget.setPointerCapture(d.id)
      event.currentTarget.dataset.dragging = 'true'
      d.active = true
      suppressed.current = true
    }
    const m = motion.current
    const dt = Math.max(8, event.timeStamp - d.time)
    d.velocity = 0.5 * d.velocity + (0.5 * (d.last - event.clientX)) / dt
    d.last = event.clientX
    d.time = event.timeStamp
    m.target = d.origin + dx / m.step
  }
  function finish(event: DragEvent<HTMLElement>) {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    drag.current = null
    delete event.currentTarget.dataset.dragging
    const m = motion.current
    if (d.active) {
      const velocity = event.timeStamp - d.time < 80 ? d.velocity : 0
      const delta = m.target - d.origin
      const impulse = Math.max(-1.6, Math.min(1.6, (velocity * 220) / m.step))
      let distance = Math.round(delta + impulse)
      if (!distance && Math.abs(delta) > 0.14) distance = Math.sign(delta)
      m.target = Math.round(d.origin) + distance
    }
    m.next = performance.now() + interval
  }

  if (!item) return null
  const zh = lang === 'zh'
  const title = item.name.toUpperCase()
  return (
    <section
      ref={stage}
      className="glass-carousel"
      aria-label={zh ? '项目作品' : 'Selected projects'}
      aria-roledescription={zh ? '轮播图' : 'Carousel'}
      onPointerDown={start}
      onPointerMove={pan}
      onPointerUp={finish}
      onPointerCancel={finish}
      onPointerLeave={(event) => {
        if (!drag.current?.active) finish(event)
      }}
      onClickCapture={(event) => {
        if (suppressed.current && event.detail) event.stopPropagation()
        suppressed.current = false
      }}
    >
      <canvas ref={canvas} className="glass-carousel__canvas" aria-hidden="true" />
      {!ready && (
        <div className="glass-carousel__fallback" aria-hidden="true">
          {[-1, 0, 1].map((offset) => (
            <img
              key={offset}
              alt=""
              loading="lazy"
              draggable={false}
              src={cover(projects[wrap(index + offset, projects.length)].id)}
            />
          ))}
        </div>
      )}
      <button
        className="glass-carousel__prev"
        aria-label={zh ? '上一个项目' : 'Previous project'}
        onClick={() => moveBy(-1)}
      />
      <button
        className="glass-carousel__open"
        aria-label={zh ? `查看 ${item.name} 项目详情` : `Explore ${item.name}`}
        onClick={() => onOpen(index)}
      />
      <button
        className="glass-carousel__next"
        aria-label={zh ? '下一个项目' : 'Next project'}
        onClick={() => moveBy(1)}
      />
      <div className="glass-carousel__caption" key={item.id} data-project={item.id}>
        <h3>
          {Array.from(title).map((c, i) =>
            c === 'O' ? (
              <span className="playfair-o" key={i}>
                O
              </span>
            ) : (
              c
            ),
          )}
        </h3>
        <p>{item.category}</p>
      </div>
      <div className="glass-carousel__counter">
        {padded(index + 1)}/{padded(projects.length)}
      </div>
    </section>
  )
}
