import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointer,
  type ReactNode,
} from 'react'
import { projectsFor, type Language } from '../content'
import './styles.css'
import { Badge } from './Identity'
import { Material } from './Material'
import { Playground, defaults, type Settings } from './Playground'
import { Reader, Paper, noteIds, pageTitle } from './Papers'
import { Bag, MapCover, MapView, Collection } from './Souvenirs'
import { Showcase } from './Showcase'

const Study = lazy(() => import('../projecto/ProjectoCaseStudy'))
type Project = ReturnType<typeof projectsFor>[number]
type Point = { x: number; y: number }
type Prop = 'car' | 'plane' | 'map' | 'bag'
type FolderProps = {
  item?: Project
  index: number
  lang: Language
  dark: boolean
  mobile: boolean
  config: Settings
}
type Open = { index: number; x: number; y: number }

const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(x, max))
function getLanguage(): Language {
  try {
    return localStorage.getItem('hjj-language') === 'en' ? 'en' : 'zh'
  } catch {
    return 'zh'
  }
}

function Folder({ item, index, lang, dark, mobile, config }: FolderProps) {
  const category = lang === 'en' && item?.id === 'bondnote' ? 'Paired writing devices' : item?.category
  return (
    <span className={'ft-folder ft-tone-' + index}>
      <span className="ft-tab" style={{ top: 42 + (index % 5) * 36 }} />
      <span className="ft-peek">
        {item && <img src={'/projects/' + item.id + '.webp'} alt="" draggable={false} />}
      </span>
      <span className="ft-cover">
        {!mobile && <Material index={index} dark={dark} settings={config} />}
        {item ? (
          <>
            <span className="ft-logo" style={{ maskImage: 'url(/folio/' + item.id + '.svg)' }} />
            <span className="ft-label">
              <strong>{item.name}</strong>
              <span>{category}</span>
            </span>
          </>
        ) : (
          <span className="ft-tape">{lang === 'zh' ? '项目笔记' : 'Thoughts'}</span>
        )}
      </span>
    </span>
  )
}

function Print({ item, lang, onRead }: { item: Project; lang: Language; onRead: (id: string) => void }) {
  const zh = lang === 'zh'
  return (
    <button className="ft-print" onClick={() => onRead(item.id)}>
      <img draggable={false} src={'/projects/' + item.id + '.webp'} alt={item.name} />
      <span>
        {item.category}
        {item.layout === 'standard' && item.concept && (zh ? ' · 概念图' : ' · Concept')}
      </span>
    </button>
  )
}

function Spread({
  folder,
  items,
  lang,
  config,
  mobile,
  dark,
  onClose,
  onRead,
  onDemo,
}: {
  folder: Open
  items: Project[]
  lang: Language
  config: Settings
  mobile: boolean
  dark: boolean
  onClose: () => void
  onRead: (id: string) => void
  onDemo: () => void
}) {
  const { index } = folder
  const item = items[index],
    zh = lang === 'zh'
  const left = mobile
    ? -224
    : item
      ? clamp(folder.x, 32, window.innerWidth - 985)
      : Math.max(32, (window.innerWidth - 1016) / 2)
  const top = mobile ? 13 : clamp(folder.y, 40, window.innerHeight - (item ? 423 : 802))
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const origin = document.activeElement
    box.current?.focus({ preventScroll: true })
    return () => {
      if (origin instanceof HTMLElement) origin.focus({ preventScroll: true })
    }
  }, [])
  return (
    <div
      className="ft-spread"
      ref={box}
      role="dialog"
      aria-modal="true"
      aria-label={item?.name || (zh ? '项目笔记' : 'Thoughts')}
      tabIndex={-1}
      onClick={(e) => {
        if (!(e.target as HTMLElement).closest('button,a')) onClose()
      }}
    >
      <div
        className="ft-open"
        style={
          {
            left,
            top,
            '--shift-x': folder.x - left + 'px',
            '--shift-y': folder.y - top + 'px',
          } as CSSProperties
        }
      >
        <button className="ft-close-folder" aria-label={zh ? '收起文件夹' : 'Close folder'} onClick={onClose}>
          <Folder {...{ item, index, lang, config, dark, mobile }} />
        </button>
        <div className={'ft-prints' + (!item ? ' is-notes' : '')}>
          {item ? (
            <>
              <Print {...{ item, lang, onRead }} />
              {item.layout === 'projecto' ? (
                <button className="ft-print" onClick={onDemo}>
                  <img src="/projects/projecto/images/reflection-desk.png" alt="" draggable={false} />
                  <span>{zh ? '完整互动案例' : 'Interactive case study'}</span>
                </button>
              ) : (
                <button
                  className="ft-sheet-action"
                  aria-label={zh ? '阅读项目详情' : 'Read project'}
                  onClick={() => onRead(item.id)}
                >
                  <Paper id={item.id} lang={lang} />
                </button>
              )}
            </>
          ) : (
            noteIds.map((id) => (
              <button
                className="ft-sheet-action"
                key={id}
                aria-label={pageTitle(id, lang)}
                onClick={() => onRead(id)}
              >
                <Paper {...{ id, lang }} />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

function InteractiveStudy({
  lang,
  toggle,
  onClose,
  next,
}: {
  lang: Language
  toggle: () => void
  onClose: () => void
  next: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const d = dialog.current!
    d.showModal()
    d.scrollTop = 0
    return () => d.close()
  }, [])
  const zh = lang === 'zh'
  return (
    <dialog className="ft-study" ref={dialog} onCancel={onClose} aria-label="ProjecTo">
      <div className="ft-study-nav">
        <button onClick={toggle}>{zh ? 'EN' : '中'}</button>
        <button onClick={onClose}>{zh ? '关闭' : 'Close'}</button>
      </div>
      <Suspense fallback={<div className="ft-loading">ProjecTo</div>}>
        <Study lang={lang} />
        <button className="ft-next" onClick={next}>
          {zh ? '下一个项目' : 'Next project'} · Bevolution
        </button>
      </Suspense>
    </dialog>
  )
}

function preferences(): Settings {
  try {
    const theme = localStorage.getItem('hjj-folio-theme')
    if (theme === 'light' || theme === 'dark') return { ...defaults, theme }
  } catch {
    /* Local preference storage is optional. */
  }
  return defaults
}

function useSize() {
  const measure = () => ({ w: window.innerWidth, h: window.innerHeight })
  const [size, update] = useState(measure)
  useLayoutEffect(() => {
    const resize = () => update(measure())
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  return size
}

function useNight() {
  const clock = () => {
    const h = new Date().getHours()
    return h < 7 || h >= 19
  }
  const [night, set] = useState(clock)
  useEffect(() => {
    const id = setInterval(() => set(clock()), 60000)
    return () => clearInterval(id)
  }, [])
  return night
}

type Grab = { start: Point; origin: Point; node: HTMLElement | null; moved: boolean; pointer: number }
export function App() {
  const [lang, setLang] = useState<Language>(getLanguage)
  const [config, change] = useState(preferences)
  const [photo, showPhoto] = useState(false)
  const [folder, openFolder] = useState<Open | null>(null)
  const [reader, read] = useState<string | null>(null)
  const [prop, openProp] = useState<Prop | null>(null)
  const [demo, showDemo] = useState(false)
  const [zoom, setZoom] = useState(1)
  const viewport = useRef<HTMLDivElement>(null)
  const grab = useRef<Grab | null>(null)
  const suppress = useRef(false)
  const layer = useRef(22)
  const { w, h } = useSize()
  const mobile = w < 768
  const zh = lang === 'zh'
  const night = useNight()
  const dark = !mobile && (config.theme === 'auto' ? night : config.theme === 'dark')
  const toggle = () => setLang(zh ? 'en' : 'zh')
  const items = projectsFor(lang)
  const disabled = !!(folder || reader || prop || demo)
  const factor = mobile ? 1 : zoom
  const sheetY = 255 + 380 * items.length
  const size = { width: mobile ? w : Math.max(1825, w), height: mobile ? sheetY + 1188 : Math.max(h, 1320) }
  const angle = (config.direction * Math.PI) / 180
  const shadow = config.height / 66
  const style = {
    '--sx': -Math.cos(angle) * 14 * shadow + 'px',
    '--sy': -Math.sin(angle) * 13 * shadow + 'px',
    '--blur': Math.min(36, 18 * shadow) + 'px',
    '--exposure': Math.max(0.48, 1 + (config.glow - 1.15) * 0.38),
    '--tint': Math.abs(6500 - config.temperature) / 14000,
    '--tone': config.temperature < 6500 ? '#ffad6a' : '#8cb8ff',
  } as CSSProperties

  useLayoutEffect(() => {
    document.documentElement.lang = zh ? 'zh-CN' : 'en'
    document.title = zh ? '郝佳杰 · 档案版' : 'Jiajie Hao · Folio'
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#151618' : '#f7f7f3')
    try {
      localStorage.setItem('hjj-language', lang)
      localStorage.setItem('hjj-folio-theme', config.theme)
    } catch {
      /* Private browsing. */
    }
  }, [lang, dark, config.theme, zh])

  useLayoutEffect(() => {
    viewport.current?.scrollTo(0, 0)
    openFolder(null)
    if (mobile) {
      openProp(null)
      setZoom(1)
    }
  }, [mobile])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (demo || e.defaultPrevented) return
      if (e.key === 'Escape') {
        if (reader) read(null)
        else if (prop) openProp(null)
        else openFolder(null)
        return
      }
      if (disabled || mobile || (e.target as HTMLElement).closest('input,button,[role=slider],a')) return
      if (e.key === '0') setZoom(1)
      if (e.key === '=' || e.key === '+') setZoom((z) => Math.min(z * 1.1, 1.8))
      if (e.key === '-') setZoom((z) => Math.max(z * 0.9, 0.42))
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [reader, folder, prop, demo, mobile, disabled])

  useEffect(() => {
    const area = viewport.current!
    function wheel(e: WheelEvent) {
      if (mobile || disabled || !e.ctrlKey) return
      e.preventDefault()
      const next = clamp(zoom * Math.exp(-0.006 * e.deltaY), 0.42, 1.8)
      const x = ((area.scrollLeft + e.clientX) * next) / zoom - e.clientX
      const y = ((area.scrollTop + e.clientY) * next) / zoom - e.clientY
      setZoom(next)
      requestAnimationFrame(() => area.scrollTo(x, y))
    }
    area.addEventListener('wheel', wheel, { passive: false })
    return () => area.removeEventListener('wheel', wheel)
  }, [mobile, disabled, zoom])

  function start(e: ReactPointer<HTMLDivElement>) {
    suppress.current = false
    if (mobile || e.button !== 0 || !e.isPrimary) return
    const target = e.target as HTMLElement
    if (target.closest('.ft-machine button,.ft-machine a')) return
    const area = e.currentTarget
    const node = target.closest<HTMLElement>('.ft-object')
    grab.current = {
      node,
      pointer: e.pointerId,
      start: { x: e.clientX, y: e.clientY },
      moved: false,
      origin: node ? { x: node.offsetLeft, y: node.offsetTop } : { x: area.scrollLeft, y: area.scrollTop },
    }
  }
  function move(e: ReactPointer<HTMLDivElement>) {
    const session = grab.current
    if (!session || session.pointer !== e.pointerId || !(e.buttons & 1)) return
    const { node, start, origin } = session
    const dx = e.clientX - start.x,
      dy = e.clientY - start.y
    if (!session.moved) {
      if (Math.hypot(dx, dy) < 5) return
      session.moved = true
      suppress.current = true
      e.currentTarget.setPointerCapture(e.pointerId)
      e.currentTarget.classList.add('grabbing')
      if (node) {
        node.style.zIndex = String(++layer.current)
        node.classList.add('lifted')
      }
    }
    if (node) {
      node.style.left = clamp(origin.x + dx / factor, 0, size.width - node.offsetWidth) + 'px'
      node.style.top = clamp(origin.y + dy / factor, 0, size.height - node.offsetHeight) + 'px'
    } else e.currentTarget.scrollTo(origin.x - dx, origin.y - dy)
  }
  function release(e: ReactPointer<HTMLDivElement>) {
    const s = grab.current
    if (s?.pointer !== e.pointerId) return
    s.node?.classList.remove('lifted')
    e.currentTarget.classList.remove('grabbing')
    grab.current = null
  }
  function place(name: string, x: number, y: number, delay: number, content: ReactNode) {
    return (
      <div
        key={name + String(mobile)}
        data-part={name}
        className="ft-object"
        style={
          {
            left: x,
            top: y,
            '--delay': delay + 'ms',
            '--tilt': delay % 2 ? '1.5deg' : '-1.5deg',
          } as CSSProperties
        }
      >
        <div className="ft-object-inner">{content}</div>
      </div>
    )
  }
  const slot = (i: number) =>
    Math.round(w / 2 - 120 + (i % 2 ? 1 : -1) * Math.min(20, Math.max(0, w / 2 - 136)))
  const handleFolder = (el: HTMLButtonElement, index: number) => {
    const { left: x, top: y } = el.closest('.ft-object')!.getBoundingClientRect()
    openFolder({ x, y, index })
  }
  function cover(index: number) {
    const item = items[index]
    return (
      <button
        aria-expanded={folder?.index === index}
        aria-label={item?.name || (zh ? '项目笔记' : 'Thoughts')}
        className="ft-file-button"
        onClick={(e) => handleFolder(e.currentTarget, index)}
      >
        <Folder {...{ item, index, lang, dark, mobile, config }} />
      </button>
    )
  }
  const effect = [
    config.apple ? 'ft-apple' : '',
    config.proxies ? 'ft-proxies' : '',
    config.resolution ? 'ft-resolution' : '',
    config.redraws ? 'ft-redraws' : '',
    config.pointer ? 'ft-pointer' : '',
  ].join(' ')
  return (
    <main
      className={'folio ' + effect}
      data-theme={dark ? 'dark' : 'light'}
      data-shading={config.shading}
      style={style}
      lang={lang}
    >
      <h1 className="ft-hidden">{zh ? '郝佳杰的项目档案' : 'Jiajie Hao’s portfolio'}</h1>
      <div
        className={'ft-viewport' + (folder ? ' ft-defocus' : '')}
        ref={viewport}
        tabIndex={0}
        role="region"
        aria-label={zh ? '项目桌面，可拖动或滚动浏览' : 'Portfolio desk, drag or scroll to browse'}
        inert={disabled}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onClickCapture={(e) => {
          if (suppress.current && e.detail) {
            e.preventDefault()
            e.stopPropagation()
            suppress.current = false
          }
        }}
      >
        <div style={{ width: size.width * factor, height: size.height * factor, overflow: 'clip' }}>
          <div
            className="ft-world"
            style={{ ...size, transform: 'scale(' + factor + ')' }}
            key={mobile ? 'stack' : 'desk'}
          >
            {place(
              'pin',
              32,
              32,
              31,
              <button
                className="ft-avatar"
                onClick={() => showPhoto(!photo)}
                aria-label={zh ? '切换郝佳杰照片' : 'Switch portrait'}
                aria-pressed={photo}
              >
                <img src="/portraits/avatar.webp" alt="Jiajie Hao" draggable={false} />
                <img src="/portraits/portrait.jpg" alt="" draggable={false} />
              </button>,
            )}
            {place(
              'contact',
              mobile ? 32 : 148,
              mobile ? 156 : 38,
              64,
              <div style={{ width: mobile ? Math.min(382, w - 64) : 382, height: 88 }}>
                <div
                  style={{
                    transformOrigin: 'top left',
                    transform: 'scale(' + (mobile ? Math.min(1, (w - 64) / 382) : 1) + ')',
                  }}
                >
                  <Badge lang={lang} toggle={toggle} />
                </div>
              </div>,
            )}
            {items.map((item, i) =>
              place(
                item.id,
                mobile ? slot(i) : 80 + 285 * i,
                mobile ? 255 + 380 * i : 200 + i * 18,
                115 + 42 * i,
                cover(i),
              ),
            )}
            {(['resume', 'about'] as const).map((id, i) =>
              place(
                id,
                mobile ? slot(i + 1) : 40 + i * 203,
                mobile ? sheetY + 400 * i : 640 + 44 * i,
                218 + i * 37,
                <button className="ft-sheet-action" aria-label={pageTitle(id, lang)} onClick={() => read(id)}>
                  <Paper id={id} lang={lang} />
                </button>,
              ),
            )}
            {place('notes', mobile ? slot(1) : 637, mobile ? sheetY + 800 : 893, 355, cover(items.length))}
            {!mobile && (
              <>
                {place(
                  'plane',
                  752,
                  608,
                  266,
                  <button
                    className={'ft-prop ft-plane' + (config.dart ? ' is-dart' : '')}
                    aria-label={zh ? '纸飞机 · 项目展览' : 'Side projects'}
                    onClick={() => openProp('plane')}
                  >
                    <img src="/folio/plane.webp" alt="" draggable={false} />
                  </button>,
                )}
                {place(
                  'bag',
                  1061,
                  836,
                  381,
                  <button
                    className="ft-prop"
                    aria-label={zh ? '贴纸收藏' : 'Sticker collection'}
                    onClick={() => openProp('bag')}
                  >
                    <Bag lang={lang} />
                  </button>,
                )}
                {place(
                  'map',
                  1341,
                  803,
                  410,
                  <button
                    className="ft-prop"
                    aria-label={zh ? '伦敦地图' : 'London map'}
                    onClick={() => openProp('map')}
                  >
                    <MapCover lang={lang} />
                  </button>,
                )}
                {place(
                  'car',
                  1012,
                  1124,
                  434,
                  <button
                    className="ft-prop ft-car"
                    aria-label={zh ? '时光机 · 其他版本' : 'Time travel to earlier portfolios'}
                    onClick={() => openProp('car')}
                  >
                    <img src="/folio/delorean-2x.webp" alt="" draggable={false} />
                  </button>,
                )}
              </>
            )}
          </div>
        </div>
      </div>
      {mobile && !disabled && (
        <div className="ft-help">{zh ? '在电脑上体验完整桌面' : 'Get the full experience on desktop'}</div>
      )}
      {!mobile && !disabled && <Playground lang={lang} value={config} onChange={change} />}
      {config.rig && !disabled && !mobile && (
        <div
          className="ft-light"
          style={{ left: (0.5 + Math.cos(angle) * 0.34) * w, top: (0.5 + Math.sin(angle) * 0.34) * h }}
        >
          {config.direction}°
        </div>
      )}
      {folder && (
        <div inert={!!reader || demo}>
          <Spread
            {...{ folder, items, lang, config, mobile, dark }}
            onClose={() => openFolder(null)}
            onRead={read}
            onDemo={() => showDemo(true)}
          />
        </div>
      )}
      {(prop === 'car' || prop === 'plane') && (
        <div inert={!!reader || demo}>
          <Showcase mode={prop} lang={lang} onClose={() => openProp(null)} onRead={read} />
        </div>
      )}
      {prop === 'bag' && <Collection lang={lang} onClose={() => openProp(null)} />}
      {prop === 'map' && <MapView lang={lang} onClose={() => openProp(null)} />}
      {reader && (
        <Reader
          id={reader}
          lang={lang}
          onClose={() => read(null)}
          onRead={read}
          onDemo={() => showDemo(true)}
        />
      )}
      {demo && (
        <InteractiveStudy
          lang={lang}
          toggle={toggle}
          onClose={() => showDemo(false)}
          next={() => {
            showDemo(false)
            read('bevolution')
          }}
        />
      )}
    </main>
  )
}
