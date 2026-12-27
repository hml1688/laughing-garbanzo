import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react'
import type { Language } from '../../content'
import { buildPool, type Frame } from './simulation'
import { clamp, items, layout, type View, works } from './layout'
import './pool.css'

export function greeting(lang: Language) {
  return lang === 'zh'
    ? ['你好，我是佳杰。', '我做智能硬件，', '也设计机器人学习平台。']
    : ['Hi, I’m Jiajie.', 'I design robot platforms', 'and smart devices.']
}

type Props = {
  page: string
  view: View
  lang: Language
  night: boolean
  go: (page: string) => void
  paused: boolean
}
const messagesKey = 'jiajie-pool-notes'
function readMessages(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(messagesKey) || '[]')
    return Array.isArray(list) ? list.filter((m) => typeof m === 'string').slice(-6) : []
  } catch {
    return []
  }
}

function createFrame({ view, page, lang, night, paused }: Props): Frame {
  const initial = layout(innerWidth, innerHeight, view)
  return {
    layout: initial,
    spots: initial.floats.map((p) => ({ ...p })),
    lang,
    hot: -1,
    paused,
    night,
    page,
    layers: [],
    messages: [],
    flying: false,
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  }
}

export default function Pool(props: Props) {
  const { view, lang, night, go, paused } = props,
    zh = lang === 'zh',
    home = view === 'home'
  const labels = [
    ...(zh ? ['关于我', '游乐场', '打个招呼'] : ['About', 'Playground', 'Say hi']),
    ...works.map((p) => p.name),
  ]
  const canvas = useRef<HTMLCanvasElement>(null),
    nav = useRef<HTMLElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const handles = useRef<(HTMLButtonElement | null)[]>([])
  const [state] = useState(() => createFrame(props))
  const [guest, setGuest] = useState(false)
  const [messages, setMessages] = useState(readMessages)
  const [failed, setFailed] = useState(false)
  const engine = useRef<ReturnType<typeof buildPool> | null>(null)
  const held = useRef<{
    id: number
    index: number
    x: number
    y: number
    moved: boolean
    dx: number
    dy: number
  } | null>(null)
  const suppressClick = useRef(false)

  useLayoutEffect(() => {
    state.lang = lang
    state.night = night
    state.paused = paused
    if (paused) engine.current?.pause()
    state.messages = messages
    state.page = props.page
  }, [state, lang, night, paused, messages, props.page])

  useLayoutEffect(() => {
    state.layers = Array.from(document.querySelectorAll<HTMLElement>('.room-stage'))
  })

  function highlight(i: number) {
    state.hot = i
    handles.current.forEach((b, k) => b?.classList.toggle('lit', i === k))
    nav.current?.classList.toggle('dim', i !== -1)
  }
  useLayoutEffect(() => {
    function resize() {
      state.layout = layout(innerWidth, innerHeight, view)
      const { sidebar, edge, rim } = state.layout
      nav.current?.parentElement?.style.setProperty('--rail', sidebar + 'px')
      nav.current?.parentElement?.style.setProperty('--edge', edge + 'px')
      nav.current?.parentElement?.style.setProperty('--pool-inset', rim + 'px')
    }
    resize()
    highlight(-1)
    held.current = null
    setGuest(false)
    addEventListener('resize', resize)
    return () => removeEventListener('resize', resize)
  }, [view, props.page, state])

  useLayoutEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const motion = () => (state.reduced = reduced.matches)
    reduced.addEventListener('change', motion)
    const el = canvas.current!
    function fallback(error: unknown) {
      console.warn('Using the static pool layout.', error)
      engine.current?.destroy()
      engine.current = null
      el.parentElement?.classList.add('pool-ready', 'flat')
      setFailed(true)
    }
    let raf = 0,
      previous = 0
    const poke = (event: globalThis.PointerEvent) => {
      if (state.paused || event.button !== 0 || state.flying) return
      if (event.target instanceof Element && event.target.closest('form, .corners,.room, .floater')) return
      engine.current?.ripple(event.clientX, event.clientY, 1.25)
    }
    const move = (event: globalThis.PointerEvent) => {
      if (state.paused || state.flying) return
      if (event.target instanceof Element && event.target.closest('form, .corners, .room')) return
      engine.current?.point(event.clientX, event.clientY, !!event.buttons, event.pointerType)
    }
    const leave = () => engine.current?.point(0, 0, false, 'leave')
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (document.hidden || state.paused) return
      if (state.reduced && previous && now - previous < 64) return
      previous = now
      try {
        engine.current?.render(now)
      } catch (error) {
        fallback(error)
      }
      const l = state.layout
      if (!engine.current) {
        for (const layer of state.layers) layer.toggleAttribute('data-arrived', true)
        state.spots = l.floats
        state.flying = false
      }
      nav.current?.classList.toggle('enroute', state.flying)
      for (let i = 0; i < state.spots.length; i++) {
        const s = state.spots[i],
          button = handles.current[i]
        if (!button) continue
        const box = Math.max(2, s.size)
        const width = Math.max(2, s.width ?? box)
        const at = 'translate3d(' + s.x.toFixed(1) + 'px,' + s.y.toFixed(1) + 'px,0) translate(-50%,-50%)'
        button.style.transform = at
        if (
          Math.abs(parseFloat(button.style.width || '0') - width) > 0.1 ||
          Math.abs(parseFloat(button.style.height || '0') - box) > 0.1
        ) {
          button.style.width = width + 'px'
          button.style.height = box + 'px'
          button.style.setProperty('--below', box * 0.5 + 8 + 'px')
        }
        button.style.visibility = s.shown === false ? 'hidden' : ''
        if (i === 2 && form.current?.classList.contains('on')) {
          const x = clamp(12, l.w - form.current.offsetWidth - 12, s.x - form.current.offsetWidth / 2)
          form.current.style.transform = 'translate(' + x + 'px,' + (s.y + box * 0.5 + 4) + 'px)'
        }
      }
    }
    // Strict Mode can mount and immediately dispose the first effect. Wait
    // one frame before starting the renderer's asynchronous shader compilation.
    raf = requestAnimationFrame((now) => {
      try {
        engine.current = buildPool(el, state)
      } catch (error) {
        fallback(error)
      }
      frame(now)
    })
    window.addEventListener('blur', leave)
    window.addEventListener('pointercancel', leave)
    window.addEventListener('pointerdown', poke, { passive: true })
    window.addEventListener('pointermove', move, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('blur', leave)
      window.removeEventListener('pointercancel', leave)
      reduced.removeEventListener('change', motion)
      window.removeEventListener('pointerdown', poke)
      window.removeEventListener('pointermove', move)
      engine.current?.destroy()
      engine.current = null
    }
  }, [state])

  useEffect(() => {
    if (!guest) return
    form.current?.querySelector('input')?.focus()
    function outside(e: globalThis.PointerEvent) {
      if (
        !(e.target instanceof Node) ||
        form.current?.contains(e.target) ||
        handles.current[2]?.contains(e.target)
      )
        return
      setGuest(false)
      highlight(-1)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setGuest(false)
        highlight(-1)
        handles.current[2]?.focus()
      }
    }
    window.addEventListener('pointerdown', outside)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('pointerdown', outside)
      window.removeEventListener('keydown', key)
    }
  }, [guest])

  function leaveMessage(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const input = e.currentTarget.querySelector('input')!
    const message = input.value.trim()
    if (!message) {
      input.focus()
      return
    }
    const list = [...messages, message].slice(-6)
    try {
      localStorage.setItem(messagesKey, JSON.stringify(list))
    } catch {
      /* Messages can also float for this session. */
    }
    setMessages(list)
    input.value = ''
    setGuest(false)
    highlight(-1)
    engine.current?.ripple(state.spots[2].x, state.spots[2].y, 1.7)
  }
  function grab(e: PointerEvent<HTMLButtonElement>, i: number) {
    suppressClick.current = false
    if (state.flying || !home || e.button !== 0 || !e.isPrimary) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const s = state.spots[i]
    held.current = {
      id: e.pointerId,
      index: i,
      x: e.clientX,
      y: e.clientY,
      moved: false,
      dx: s.x - e.clientX,
      dy: s.y - e.clientY,
    }
    engine.current?.ripple(s.x, s.y, 1.25)
  }
  function drag(e: PointerEvent<HTMLButtonElement>) {
    const p = held.current
    if (!p || p.id !== e.pointerId) return
    if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 6) return
    if (!p.moved) highlight(-1)
    p.moved = true
    const l = state.layout,
      s = state.spots[p.index],
      pad = l.rim + s.size * 0.49
    s.x = clamp(pad, l.w - pad, e.clientX + p.dx)
    s.y = clamp(pad, l.h - pad - 16, e.clientY + p.dy)
    engine.current?.drag(p.index, s.x, s.y)
  }
  function release() {
    const p = held.current
    if (!p) return
    if (p.moved) {
      suppressClick.current = true
      const spot = state.spots[p.index]
      engine.current?.ripple(spot.x, spot.y, 1.2)
    }
    held.current = null
  }
  function select(i: number) {
    if (suppressClick.current) {
      suppressClick.current = false
      return
    }
    if (state.flying) return
    if (i === 2) {
      setGuest(!guest)
      highlight(guest ? -1 : 2)
    } else go(items[i])
  }
  return (
    <>
      <div className="pool-haze" aria-hidden="true" />
      <canvas ref={canvas} className="pool-gl" aria-hidden="true" />
      {failed && (
        <div className={'flat-pool ' + view}>{home && greeting(lang).map((t) => <p key={t}>{t}</p>)}</div>
      )}
      {home && (
        <div className="sr">
          <h1>{greeting(lang)[0]}</h1>
          <p>
            {greeting(lang)
              .slice(1)
              .join(zh ? '' : ' ')}
          </p>
        </div>
      )}
      {home && (
        <div className={failed || state.reduced ? 'messages' : 'sr'} aria-live="polite">
          {messages.map((m, i) => (
            <span
              key={m + i}
              style={{ top: 9 + ((i * 29 + 14) % 68) + '%', animationDuration: 19 + i * 2 + 's' }}
            >
              {m}
            </span>
          ))}
        </div>
      )}
      <nav ref={nav} className={'pool-nav ' + view} aria-label={zh ? '泳池导航' : 'Pool navigation'}>
        {!home && (
          <button
            className="back-water"
            type="button"
            aria-label={zh ? '回到泳池' : 'Back to the pool'}
            onClick={() => go('home')}
          />
        )}
        {items.map((id, i) => (
          <button
            key={id}
            type="button"
            className={'floater ' + id}
            ref={(node) => {
              handles.current[i] = node
            }}
            draggable={false}
            aria-label={labels[i]}
            hidden={!home && i === 2}
            onPointerEnter={(e) => {
              if (e.pointerType !== 'touch' && !held.current && !guest) highlight(i)
            }}
            onPointerLeave={() => {
              if (!guest && !held.current) highlight(-1)
            }}
            onFocus={(e) => {
              if (e.currentTarget.matches(':focus-visible')) highlight(i)
            }}
            onBlur={() => {
              if (!guest) highlight(-1)
            }}
            onPointerDown={(e) => grab(e, i)}
            onPointerMove={drag}
            onPointerUp={release}
            onPointerCancel={release}
            onClick={(e) => {
              if (e.detail === 0) suppressClick.current = false
              select(i)
            }}
          >
            {failed && i === 0 && (
              <img className="figure" draggable="false" src="/portraits/avatar.png" alt="" />
            )}
            {failed && i > 0 && (
              <img
                className="fallback-icon"
                src={i === 1 ? '/pool/duck.png' : i === 2 ? '/mark.svg' : '/icons/' + id + '.webp'}
                alt=""
              />
            )}
            <span>{labels[i]}</span>
          </button>
        ))}
      </nav>
      {home && (
        <form
          ref={form}
          className={'say' + (guest ? ' on' : '')}
          onSubmit={leaveMessage}
          aria-hidden={!guest}
        >
          <input
            aria-label={zh ? '你的留言' : 'Your message'}
            required
            maxLength={60}
            placeholder={zh ? '在水面上留句话……' : 'Leave a line on the water…'}
            autoComplete="off"
          />
          <button type="submit">{zh ? '发送' : 'Send'}</button>
        </form>
      )}
    </>
  )
}
