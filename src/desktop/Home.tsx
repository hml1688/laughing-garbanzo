import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointer,
} from 'react'
import { Avatar } from './Avatar'
import { projectsFor, type Language } from '../content'
import { Tail } from './Marks'
import { reduced } from './scroll'
import type { Work } from './Works'
import { paths } from './routes'

type Point = { x: number; y: number }
type Move = { index: number; start: Point; origin: Point; dragged: boolean }
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v))

// Each fresh visit scatters the six files within non-intersecting slots.
const offsets = Array.from({ length: 6 }, () => [Math.random() - 0.5, Math.random() - 0.5])
const order = [0, 1, 2, 3, 4, 5]
for (let i = 5; i > 0; i--) {
  const other = Math.floor(Math.random() * (i + 1))
  ;[order[i], order[other]] = [order[other], order[i]]
}

function scatter(i: number, w: number, h: number, mobile: boolean) {
  const slot = order[i]
  const [a, b] = offsets[i]
  if (mobile) {
    return {
      x: ((slot % 3) - 1) * Math.min(w * 0.343, 152) + a * 13 - 26,
      y: (slot < 3 ? -334 : 240) + b * 39,
    }
  }
  const direction = slot < 3 ? -1 : 1
  const baseline = [0.365, 0.414, 0.326][slot % 3]
  const row = [0.16, 0.47, 0.83][slot % 3]
  return {
    x: clamp(direction * w * (baseline + a * 0.155), -w / 2 + 66, w / 2 - 66) - 35,
    y: (row + b * 0.124 - 0.5) * h - 47,
  }
}

const summaries: Record<string, [string, string]> = {
  projecto: ['在桌面上阅读、定位物品和归档笔记。', 'An AI copilot for a physical desk.'],
  bevolution: ['三步连接第一台机械臂。', 'Set up an arm in three steps.'],
  bondnote: ['隔着很远，也能看见每一笔。', 'Watch a note arrive stroke by stroke.'],
  bandroid: ['在一张地图上调度多台机器人。', 'A fleet of robots on one map.'],
  pomodozone: ['放下手机，计时开始。', 'Put your phone down to start.'],
  greenrhythm: ['浇水前，先看看土壤的湿度。', 'Check the soil before watering.'],
}

function QuickLook({
  item,
  file,
  zh,
  mobile,
}: {
  item: Work
  file: HTMLAnchorElement
  zh: boolean
  mobile: boolean
}) {
  const preview = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = preview.current!
    const stage = el.parentElement!.getBoundingClientRect()
    const rect = file.getBoundingClientRect()
    const x = rect.x - stage.x + (rect.width - el.offsetWidth) / 2
    const top = rect.y - stage.y
    const y = top > el.offsetHeight + 16 ? top - el.offsetHeight - 14 : top + rect.height + 12
    el.style.left = clamp(x, 8, stage.width - el.offsetWidth - 8) + 'px'
    el.style.top = clamp(y, 8, stage.height - el.offsetHeight - 8) + 'px'
  })
  return (
    <div ref={preview} className="ql is-on" role="tooltip" id="preview">
      <img className="ql__img" src={'/projects/' + item.id + '.webp'} alt="" />
      <div className="ql__head">
        <span>{item.name}</span>
        <span>{item.category}</span>
      </div>
      <div className="ql__line">{summaries[item.id][zh ? 0 : 1]}</div>
      <div className="ql__hint">
        {mobile ? (zh ? '再点一次打开' : 'Tap again to open') : zh ? '双击打开' : 'Double-click to open'}
      </div>
    </div>
  )
}

function Greeting({ zh, mobile, progress }: { zh: boolean; mobile: boolean; progress: number }) {
  const ready = progress === 100
  const [count, setCount] = useState(0)
  const lines = zh
    ? mobile
      ? ['你好，我是郝佳杰。', '一名专注于具身智能与', '智能硬件的产品经理。']
      : ['你好，我是郝佳杰，技术产品经理。', '专注于具身智能与智能硬件。']
    : mobile
      ? ['Hello, my name is Jiajie.', 'I’m a product manager', 'in robotics and hardware.']
      : ['Hello, my name is Jiajie. I’m a', 'Robotics & Hardware Product Manager.']
  const length = lines.join('').length
  useEffect(() => {
    if (!ready) return
    if (reduced()) {
      setCount(length)
      return
    }
    let step = 0
    const id = setInterval(
      () => {
        setCount(++step)
        if (step >= length) clearInterval(id)
      },
      zh ? 43 : 23,
    )
    return () => clearInterval(id)
  }, [ready, zh, length])
  let index = 0
  return (
    <div className={'hero' + (ready ? ' is-typed' : '')}>
      <div
        className={'bubble-wrap' + (progress > 52 ? ' is-light' : '')}
        style={{ '--lp': progress / 100 } as CSSProperties}
      >
        <div className="bubble">
          <span className="bubble__text" key={String(ready)}>
            {ready ? (zh ? '欢迎来访！' : 'welcome!') : (zh ? '加载中 ' : 'loading ') + progress + '%'}
          </span>
        </div>
        <Tail />
      </div>
      <Avatar />
      <div className="hero__intro-wrap">
        <h1 className="hero__intro" aria-label={lines.join(zh ? '' : ' ')}>
          {lines.map((line) => (
            <span className="intro-row" aria-hidden="true" key={line}>
              {Array.from(line).map((char, i) => (
                <span key={i} className={'ch' + (++index <= count ? ' on' : '')}>
                  {char}
                  {count === index && count < length && <span className="caret" />}
                </span>
              ))}
            </span>
          ))}
        </h1>
      </div>
    </div>
  )
}

let opened = false
export function Home({ lang }: { lang: Language }) {
  const zh = lang === 'zh'
  const projects = projectsFor(lang)
  const stage = useRef<HTMLDivElement>(null)
  const files = useRef<(HTMLAnchorElement | null)[]>([])
  const movement = useRef<Move | null>(null)
  const [bounds, setBounds] = useState({ width: innerWidth, height: innerHeight, mobile: innerWidth <= 760 })
  const [manual, setManual] = useState<Record<number, Point>>({})
  const [selected, select] = useState<number | null>(null)
  const [hover, focus] = useState<number | null>(null)
  const [hidden, hide] = useState(false)
  const [dragging, drag] = useState(false)
  const [progress, setProgress] = useState(() => (reduced() || opened ? 100 : 0))
  const { width, height, mobile } = bounds
  const scale = Math.max(0.3, Math.min(1, mobile ? width / 336 : width / 876, height / (mobile ? 770 : 640)))
  const w = width / scale,
    h = height / scale
  const points = projects.map((_, i) => manual[i] ?? scatter(i, w, h, mobile))
  const active = hidden || dragging ? null : (hover ?? selected)
  useLayoutEffect(() => {
    const root = stage.current!
    const resize = () => {
      setBounds({ width: root.clientWidth, height: root.clientHeight, mobile: innerWidth <= 760 })
      setManual({})
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(root)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (opened || reduced()) return
    let canceled = false
    let loaded = 0
    const resources = [
      document.fonts.ready,
      ...Array.from(stage.current!.querySelectorAll('img'), (img) => img.decode()),
    ]
    resources.forEach((p) =>
      p
        .catch(() => {})
        .then(() => {
          loaded++
        }),
    )
    const start = performance.now()
    function tick(t: number) {
      if (canceled) return
      const ratio = Math.min(1, (t - start) / 700, loaded / resources.length + (t - start) / 2000)
      setProgress(Math.max(0, Math.floor(ratio * 100)))
      if (ratio < 1) requestAnimationFrame(tick)
      else opened = true
    }
    requestAnimationFrame(tick)
    return () => {
      canceled = true
    }
  }, [])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        select(null)
        focus(null)
        hide(true)
      }
      if (
        e.key === ' ' &&
        selected !== null &&
        !e.repeat &&
        !document.activeElement?.closest('header,footer')
      ) {
        e.preventDefault()
        hide((v) => !v)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [selected])

  function start(e: ReactPointer<HTMLAnchorElement>, i: number) {
    if (e.button !== 0 || !e.isPrimary) return
    movement.current = { index: i, start: { x: e.clientX, y: e.clientY }, origin: points[i], dragged: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function move(e: ReactPointer<HTMLAnchorElement>, i: number) {
    const m = movement.current
    if (!m || m.index !== i || !e.currentTarget.hasPointerCapture(e.pointerId)) return
    const dx = (e.clientX - m.start.x) / scale,
      dy = (e.clientY - m.start.y) / scale
    if (!m.dragged && Math.hypot(dx, dy) < 6) return
    m.dragged = true
    select(i)
    drag(true)
    const slot = mobile ? 26 : 35,
      itemHeight = e.currentTarget.offsetHeight
    setManual((prev) => ({
      ...prev,
      [i]: {
        x: clamp(m.origin.x + dx, -w / 2 + 57 - slot, w / 2 - 57 - slot),
        y: clamp(m.origin.y + dy, -h / 2 - 12 / scale + 8, h / 2 - 12 / scale - itemHeight - 8),
      },
    }))
  }
  return (
    <main>
      <div
        className="stage"
        ref={stage}
        onPointerDown={(e) => {
          if (!(e.target as HTMLElement).closest('.file')) {
            select(null)
            focus(null)
            hide(false)
          }
        }}
      >
        <div className="stage__origin" style={{ '--s': scale } as CSSProperties}>
          <div className="logos" role="group" aria-label={zh ? '精选项目' : 'Selected projects'}>
            {projects.map((p, i) => {
              const point = points[i]
              return (
                <a
                  key={p.id}
                  href={paths.project(p.id)}
                  draggable={false}
                  ref={(el) => {
                    files.current[i] = el
                  }}
                  aria-label={p.name + ' · ' + p.category}
                  aria-describedby={active === i ? 'preview' : undefined}
                  className={
                    'file ' +
                    (progress < 100 ? 'is-hidden' : 'is-in') +
                    (selected === i ? ' is-selected' : '') +
                    (dragging && selected === i ? ' is-dragging' : '')
                  }
                  style={
                    {
                      '--x': point.x + 'px',
                      '--y': point.y + 'px',
                      '--mx': point.x + 'px',
                      '--my': point.y + 'px',
                      '--fx': -point.x - 35 + 'px',
                      '--fy': -point.y - 35 + 'px',
                      '--fr': (i % 2 ? '-' : '') + '12deg',
                      '--d': i * 60 + 'ms',
                    } as CSSProperties
                  }
                  onPointerDown={(e) => start(e, i)}
                  onPointerMove={(e) => move(e, i)}
                  onPointerUp={() => {
                    drag(false)
                    hide(false)
                  }}
                  onPointerCancel={() => {
                    movement.current = null
                    drag(false)
                    focus(null)
                  }}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse' && !dragging) {
                      focus(i)
                      hide(false)
                    }
                  }}
                  onPointerLeave={() => focus(null)}
                  onFocus={(e) => {
                    if (e.currentTarget.matches(':focus-visible')) {
                      focus(i)
                      hide(false)
                    }
                  }}
                  onBlur={() => focus(null)}
                  onKeyDown={(e) => {
                    if (e.key === ' ' && !e.repeat) {
                      e.preventDefault()
                      e.stopPropagation()
                      select(i)
                      hide(selected === i ? !hidden : false)
                    }
                  }}
                  onClick={(e) => {
                    const moved = movement.current?.dragged
                    movement.current = null
                    if (e.ctrlKey || e.metaKey || e.shiftKey || e.detail === 0) return
                    if (moved || selected !== i || hidden) {
                      e.preventDefault()
                      select(i)
                      hide(false)
                    }
                  }}
                >
                  <span className="file__icon">
                    <img src={'/icons/' + p.id + '.svg'} alt="" draggable={false} />
                  </span>
                  <span className="file__label">{p.name}</span>
                </a>
              )
            })}
          </div>
          <Greeting zh={zh} mobile={mobile} progress={progress} />
        </div>
        {active !== null && files.current[active] && (
          <QuickLook
            key={active}
            item={projects[active]}
            file={files.current[active]!}
            zh={zh}
            mobile={mobile}
          />
        )}
      </div>
    </main>
  )
}
