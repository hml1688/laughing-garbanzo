import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { ArrowUpRightIcon } from '@phosphor-icons/react/dist/csr/ArrowUpRight'
import { CaretLeftIcon } from '@phosphor-icons/react/dist/csr/CaretLeft'
import { CaretRightIcon } from '@phosphor-icons/react/dist/csr/CaretRight'
import { XIcon } from '@phosphor-icons/react/dist/csr/X'
import { projectsFor, type Language } from '../content'
import { projectoProject } from '../projecto/project'
import './showcase.css'

const editions = [
  { id: 'folio', zh: '现在', en: 'Now' },
  { id: 'pool', zh: '泳池版', en: 'Pool', href: '/pool/' },
  { id: 'desktop', zh: '互动版', en: 'Interactive', href: '/desktop/' },
  { id: 'classic', zh: '原版', en: 'Classic', href: '/classic/' },
]

interface ShowcaseProps {
  mode: 'plane' | 'car'
  lang: Language
  onClose: () => void
  onRead: (id: string) => void
}

// Draw the cloud field at glyph resolution once. The entire field then drifts
// as one texture, without re-rasterizing thousands of letters on each frame.
function drawSky(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const cols = Math.ceil(width / 4.5)
  const rows = Math.ceil(height / 6)
  const field = new Float32Array(cols * rows)
  const noise = document.createElement('canvas')
  const sampled = document.createElement('canvas')
  sampled.width = cols
  sampled.height = rows
  const pixels = sampled.getContext('2d', { willReadFrequently: true })!
  for (let octave = 0; octave < 6; octave++) {
    const span = 180 / 2 ** octave
    noise.width = Math.ceil(width / span)
    noise.height = Math.ceil(height / span)
    const src = noise.getContext('2d')!
    const data = src.createImageData(noise.width, noise.height)
    for (let i = 0; i < data.data.length; i += 4) {
      data.data[i] = Math.random() * 255
      data.data[i + 3] = 255
    }
    src.putImageData(data, 0, 0)
    pixels.drawImage(noise, 0, 0, cols, rows)
    const sample = pixels.getImageData(0, 0, cols, rows).data
    const gain = 0.61 ** octave
    for (let i = 0; i < field.length; i++) field[i] += (sample[4 * i] / 255 - 0.5) * gain
  }
  ctx.font = '5px monospace'
  const glyphs = ' .:~-+=/oO'
  for (let i = 0; i < field.length; i++) {
    const amount = Math.min(1, Math.max(0, (field[i] + 0.12) * 1.28))
    if (!amount) continue
    const x = (i % cols) * 4.5
    const y = Math.floor(i / cols) * 6
    ctx.globalAlpha = amount * 0.46
    ctx.fillStyle = '#647fb1'
    ctx.fillRect(x, y, 4.6, 6.1)
    ctx.globalAlpha = amount * 0.58
    ctx.fillStyle = '#b7c8fb'
    ctx.fillText(glyphs[Math.floor(amount * (glyphs.length - 1))], x, y + 5)
  }
}

function drawTracks(ctx: CanvasRenderingContext2D, width: number, height: number) {
  for (const line of [height * 0.38, height * 0.66]) {
    const glow = ctx.createLinearGradient(0, line - 12, 0, line + 9)
    glow.addColorStop(0, '#4840a900')
    glow.addColorStop(0.48, '#7584ff73')
    glow.addColorStop(0.62, '#361a2680')
    glow.addColorStop(1, '#1b101100')
    ctx.fillStyle = glow
    ctx.fillRect(0, line - 12, width, 21)
    for (let x = 0; x < width; x++) {
      const hot = Math.random()
      ctx.fillStyle = hot > 0.94 ? '#acbfec' : '#5b7bcc'
      ctx.globalAlpha = Math.random() * 0.6
      ctx.fillRect(x, line + Math.random() * 2, 1.5, -(hot ** 3) * 9)
    }
  }
}

function Atmosphere({ plane }: { plane: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current!
    const ctx = el.getContext('2d')
    if (!ctx) return
    const resize = new ResizeObserver(() => {
      const width = el.clientWidth
      const height = el.clientHeight
      if (!width || !height) return
      const scale = Math.min(window.devicePixelRatio, 2, 3200 / width)
      el.width = width * scale
      el.height = height * scale
      ctx.scale(scale, scale)
      if (plane) drawSky(ctx, width, height)
      else drawTracks(ctx, width, height)
    })
    resize.observe(el)
    return () => resize.disconnect()
  }, [plane])
  return <canvas aria-hidden="true" className={plane ? 'fs-clouds' : 'fs-tracks'} ref={canvas} />
}

export function Showcase({ mode, lang, onClose, onRead }: ShowcaseProps) {
  const [index, select] = useState(0)
  const field = useRef<HTMLDivElement>(null)
  const scrollTime = useRef(0)
  const touch = useRef(0)
  const plane = mode === 'plane'
  const zh = lang === 'zh'
  const projects = projectsFor(lang)
  const project = projects[index]
  const count = plane ? projects.length : editions.length
  const back = zh ? '返回桌面' : 'Back to desk'
  const title = plane ? (zh ? '项目展示' : 'Side projects') : zh ? '作品集版本' : 'Portfolio versions'
  const year = project.layout === 'projecto' ? projectoProject.year : project.dates.slice(0, 4)

  useEffect(() => {
    const last = document.activeElement
    field.current?.focus({ preventScroll: true })
    return () => {
      if (last instanceof HTMLElement && last.isConnected) last.focus({ preventScroll: true })
    }
  }, [])

  function step(delta: number) {
    select((current) =>
      plane ? (current + count + delta) % count : Math.max(0, Math.min(count - 1, current + delta)),
    )
  }

  function navigate(e: KeyboardEvent<HTMLDivElement>) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'Tab') {
      const options = [...e.currentTarget.querySelectorAll<HTMLElement>('button:enabled,a[href]')].filter(
        (el) => el.tabIndex >= 0,
      )
      const first = options[0]
      const last = options[options.length - 1]
      if (e.shiftKey && (e.target === first || e.target === e.currentTarget)) {
        e.preventDefault()
        last?.focus()
      } else if (!e.shiftKey && e.target === last) {
        e.preventDefault()
        first?.focus()
      }
      return
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') step(1)
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') step(-1)
    else if (e.key === 'Home') select(0)
    else if (e.key === 'End') select(count - 1)
    else if (e.key === 'Enter' && e.target === e.currentTarget) {
      e.currentTarget.querySelector<HTMLElement>('.fs-tablet,.fs-current')?.click()
    } else return
    // Keep arrow-key navigation active when a selected link or either end
    // button disappears on a version change.
    e.currentTarget.focus({ preventScroll: true })
    e.preventDefault()
    e.stopPropagation()
  }

  return (
    <div
      className={'folio-showcase fs-' + mode}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabIndex={-1}
      ref={field}
      onKeyDown={navigate}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        if (e.target === e.currentTarget) onClose()
      }}
      onTouchStart={(e) => {
        touch.current = e.touches[0].clientX
      }}
      onTouchEnd={(e) => {
        const dx = touch.current - e.changedTouches[0].clientX
        if (Math.abs(dx) > 48) step(Math.sign(dx))
      }}
      onWheel={(e) => {
        e.stopPropagation()
        const distance = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
        if (Math.abs(distance) < 4 || performance.now() - scrollTime.current < 430) return
        scrollTime.current = performance.now()
        step(Math.sign(distance))
      }}
    >
      <Atmosphere plane={plane} />
      {plane ? (
        <>
          <img src="/folio/plane.webp" className="fs-glider" alt="" />
          <button
            className="fs-tablet"
            onClick={() => onRead(project.id)}
            aria-label={zh ? '查看 ' + project.name : 'Open ' + project.name}
          >
            <img className="fs-device" src="/folio/ipad-pro.webp" alt="" />
            <span className="fs-screen" key={project.id} aria-live="polite">
              <img
                className="fs-cover"
                src={'/projects/' + project.id + '.webp'}
                alt=""
                style={{ objectPosition: project.id === 'projecto' ? '80% center' : 'center' }}
              />
              <span className="fs-caption">
                <span>
                  <span className="fs-year">{year}</span> {project.name}{' '}
                  <ArrowUpRightIcon size={12} weight="bold" />
                </span>
                <span>{project.category}</span>
              </span>
            </span>
          </button>
          <div className="fs-picker">
            <button className="fs-disc" aria-label={back} onClick={onClose}>
              <XIcon size={22} />
            </button>
            <div className="fs-dock" role="group" aria-label={title}>
              {projects.map((p, i) => (
                <button
                  key={p.id}
                  onClick={() => select(i)}
                  aria-label={p.name}
                  title={p.name}
                  aria-pressed={i === index}
                >
                  <img alt="" src={'/icons/' + p.id + '.webp'} />
                </button>
              ))}
              <button aria-label={zh ? '下一个项目' : 'Next project'} onClick={() => step(1)}>
                <CaretRightIcon weight="bold" size={16} />
              </button>
            </div>
          </div>
        </>
      ) : (
        <>
          <img className="fs-car-launch" alt="" src="/folio/delorean.webp" />
          <div className="fs-flash" aria-hidden="true" />
          <div className="fs-archive">
            <div className="fs-slides">
              {editions.map((edition, i) => {
                const current = i === index
                const preview = <img alt="" src={'/folio/views/' + edition.id + '.jpg'} />
                const label = edition[lang]
                return (
                  <div
                    className="fs-slide"
                    key={edition.id}
                    style={{ '--offset': i - index } as CSSProperties}
                  >
                    {current && edition.href ? (
                      <a
                        className="fs-current"
                        href={edition.href}
                        aria-label={zh ? '打开' + label : 'Open ' + label}
                      >
                        {preview}
                      </a>
                    ) : (
                      <button
                        className={current ? 'fs-current' : 'fs-neighbor'}
                        tabIndex={current ? 0 : -1}
                        onClick={() => (current ? onClose() : select(i))}
                        aria-label={current ? back : label}
                      >
                        {preview}
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
            <div className="fs-chronology">
              <button
                className="fs-disc"
                disabled={!index}
                aria-label={zh ? '较新版本' : 'Newer version'}
                onClick={() => step(-1)}
              >
                <CaretLeftIcon size={19} />
              </button>
              <span aria-live="polite">{editions[index][lang]}</span>
              <button
                className="fs-disc"
                disabled={index === count - 1}
                aria-label={zh ? '较早版本' : 'Older version'}
                onClick={() => step(1)}
              >
                <CaretRightIcon size={19} />
              </button>
            </div>
          </div>
          {index > 0 && (
            <button className="fs-disc fs-return" aria-label={back} onClick={onClose}>
              <XIcon size={20} />
            </button>
          )}
        </>
      )}
    </div>
  )
}
