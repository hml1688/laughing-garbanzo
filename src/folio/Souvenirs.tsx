import { useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { Language } from '../content'
import './souvenirs.css'

type Locale = { lang: Language }
type Viewer = Locale & { onClose: () => void }

const stickers = Array.from({ length: 24 }, (_, i) => `/folio/stickers/${i}.webp`)
const title = { zh: '我的贴纸收藏', en: 'My sticker collection' }
const label = { zh: '城市示意图', en: 'Illustrated map' }
const close = { zh: '返回桌面', en: 'Back to desk' }

function Pouch({ lang, empty }: Locale & { empty?: boolean }) {
  return (
    <div className="fv-pouch">
      <div className="fv-window">
        {!empty &&
          stickers.map((src, i) => (
            <img
              key={src}
              src={src}
              alt=""
              draggable={false}
              style={{
                left: `${(i % 4) * 35 - 6 + (i % 3) * 6}px`,
                top: `${(Math.floor(i / 4) % 3) * 41 - 8 + (i % 5) * 4}px`,
                rotate: `${((i * 137) % 96) - 48}deg`,
              }}
            />
          ))}
      </div>
      <b>{title[lang]}</b>
    </div>
  )
}

export function Bag({ lang }: Locale) {
  return <Pouch lang={lang} />
}

export function Collection({ lang, onClose }: Viewer) {
  const [zoom, setZoom] = useState<number | null>(null)
  const lastSelected = useRef<HTMLButtonElement | null>(null)
  const layer = useRef(0)
  const drag = useRef({ pointer: -1, x: 0, y: 0, left: 0, top: 0, originLeft: 0, originTop: 0, moved: false })

  function begin(e: PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary || e.button !== 0) return
    const el = e.currentTarget
    el.setPointerCapture(e.pointerId)
    el.style.zIndex = String(++layer.current)
    drag.current = {
      pointer: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      left: el.offsetLeft,
      top: el.offsetTop,
      moved: false,
      originLeft: el.offsetLeft - (parseFloat(el.style.left) || 0),
      originTop: el.offsetTop - (parseFloat(el.style.top) || 0),
    }
  }

  function move(e: PointerEvent<HTMLButtonElement>) {
    const el = e.currentTarget
    const start = drag.current
    if (start.pointer !== e.pointerId || !el.hasPointerCapture(e.pointerId)) return
    const dx = e.clientX - start.x
    const dy = e.clientY - start.y
    if (!start.moved && Math.hypot(dx, dy) < 5) return
    start.moved = true
    const board = el.offsetParent as HTMLElement
    el.style.left = `${Math.max(0, Math.min(board.clientWidth - el.offsetWidth, start.left + dx)) - start.originLeft}px`
    el.style.top = `${Math.max(0, Math.min(board.clientHeight - el.offsetHeight, start.top + dy)) - start.originTop}px`
  }

  return (
    <div
      className="fv-view fv-collection"
      role="dialog"
      aria-modal="true"
      aria-label={title[lang]}
      onClick={onClose}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <div className="fv-board" inert={zoom !== null}>
        <button className="fv-empty" type="button" aria-label={close[lang]} autoFocus>
          <Pouch lang={lang} empty />
        </button>
        {stickers.map((src, i) => (
          <button
            key={src}
            type="button"
            className="fv-sticker"
            style={{ '--i': i, '--tilt': `${((i * 13) % 11) - 5}deg` } as CSSProperties}
            aria-label={lang === 'zh' ? `放大第 ${i + 1} 张贴纸` : `Enlarge sticker ${i + 1}`}
            onPointerDown={begin}
            onPointerMove={move}
            onClick={(e) => {
              e.stopPropagation()
              if (e.detail && drag.current.moved) return
              lastSelected.current = e.currentTarget
              setZoom(i)
            }}
          >
            <img src={src} alt="" draggable={false} />
          </button>
        ))}
      </div>
      {zoom !== null && (
        <button
          className="fv-zoom"
          autoFocus
          type="button"
          aria-label={lang === 'zh' ? '返回贴纸收藏' : 'Back to collection'}
          onClick={(e) => {
            e.stopPropagation()
            setZoom(null)
            requestAnimationFrame(() => lastSelected.current?.focus({ preventScroll: true }))
          }}
        >
          <img src={stickers[zoom]} alt="" draggable={false} />
        </button>
      )}
    </div>
  )
}

export function MapCover({ lang }: Locale) {
  const zh = lang === 'zh'
  return (
    <div className="fv-guide">
      <b>haojiajie.me</b>
      <strong>London</strong>
      <div>
        {zh ? '伦敦大学学院' : 'University College London'}
        <br />
        {zh ? '互联环境硕士' : 'Connected Environments'}
      </div>
      <div className="fv-ribbon">
        <span>UCL</span>
        {label[lang]}
      </div>
      <img src="/folio/london.webp" alt="" draggable={false} />
      <div className="fv-index">
        {zh ? '伦敦 · 英国' : 'LONDON · UK'}
        <ul>
          {(zh
            ? ['泰晤士河', '伦敦眼', '大本钟', '西敏桥', '议会大厦', '伦敦塔桥']
            : ['River Thames', 'London Eye', 'Big Ben', 'Westminster Bridge', 'Parliament', 'Tower Bridge']
          ).map((place) => (
            <li key={place}>{place}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export function MapView({ lang, onClose }: Viewer) {
  const [expanded, setExpanded] = useState(false)
  return (
    <div
      className="fv-view fv-map"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'zh' ? '伦敦示意图' : 'Illustrated map of London'}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      onClick={onClose}
    >
      <div className="fv-sheet">
        <div className="fv-letters">
          {Array.from('ABCDEFGH', (x) => (
            <span key={x}>{x}</span>
          ))}
        </div>
        <div className="fv-numbers">
          {[1, 2, 3, 4].map((n) => (
            <span key={n}>{n}</span>
          ))}
        </div>
        <button
          className="fv-picture"
          type="button"
          aria-pressed={expanded}
          autoFocus
          aria-label={lang === 'zh' ? '放大示意图' : 'Zoom map'}
          onClick={(e) => {
            e.stopPropagation()
            if (!expanded) {
              const rect = e.currentTarget.getBoundingClientRect()
              const point = e.detail ? `${e.clientX - rect.left}px ${e.clientY - rect.top}px` : 'center'
              e.currentTarget.style.setProperty('--point', point)
            }
            setExpanded(!expanded)
          }}
        >
          <img src="/folio/london.webp" alt="" draggable={false} />
          <span className="fv-key">
            <b>{lang === 'zh' ? '伦敦 · London' : 'London · UK'}</b>
            {label[lang]}
          </span>
        </button>
        <button className="fv-map-close" type="button" aria-label={close[lang]}>
          ×
        </button>
      </div>
    </div>
  )
}
