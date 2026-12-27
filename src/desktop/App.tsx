import { lazy, Suspense, useEffect, useRef, useState, useLayoutEffect, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import { Home } from './Home'
import { About } from './About'
import { Works } from './Works'
import { Contact } from './Contact'
import { Case } from './Case'
import { Sky } from './Sky'
import { Footer, Header, LanguageButton, nav } from './Shell'
import { projectsFor, type Language } from '../content'
import { mountScroll, reduced, scrollToY } from './scroll'
import { paths } from './routes'
import './styles.css'

const InteractiveStudy = lazy(() => import('../projecto/ProjectoCaseStudy'))

function readLanguage(): Language {
  try {
    return localStorage.getItem('hjj-language') === 'en' ? 'en' : 'zh'
  } catch {
    return 'zh'
  }
}

function route(path: string) {
  const item = projectsFor('zh').find((p) => path === paths.project(p.id))
  const page = item ? 'project' : (nav.find((n) => n[3] === path)?.[0] ?? 'home')
  return { item, page }
}

function Demo({ lang, toggle, onClose }: { lang: Language; toggle: () => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const zh = lang === 'zh'
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.scrollTop = 0
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} className="demo" aria-label="ProjecTo" onCancel={onClose} data-lenis-prevent>
      <div className="demo-tools">
        <LanguageButton lang={lang} toggle={toggle} />
        <button onClick={onClose}>{zh ? '关闭' : 'Close'}</button>
      </div>
      <Suspense fallback={<div className="demo-loading">ProjecTo</div>}>
        <InteractiveStudy lang={lang} />
        <a className="next-case" href={paths.project('bevolution')}>
          <span>{zh ? '下一个项目' : 'Next project'}</span>Bevolution
        </a>
      </Suspense>
    </dialog>
  )
}

export function App() {
  const [lang, setLang] = useState<Language>(readLanguage)
  const [path, changePath] = useState(location.pathname)
  const [demo, openDemo] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const restore = useRef(0)
  const { item, page } = route(path)
  const zh = lang === 'zh'
  const toggle = () => setLang((l) => (l === 'zh' ? 'en' : 'zh'))
  useLayoutEffect(() => {
    document.documentElement.lang = zh ? 'zh-CN' : 'en'
    const title = item?.name || nav.find((n) => n[0] === page)?.[zh ? 1 : 2]
    document.title =
      (page === 'home' ? '' : title + ' — ') +
      (zh
        ? '郝佳杰 Jiajie Hao — 具身智能与智能硬件产品经理'
        : 'Jiajie Hao — Robotics & Hardware Product Manager')
    try {
      localStorage.setItem('hjj-language', lang)
    } catch {
      /* Optional in private browsing. */
    }
  }, [lang, page, item?.id])
  useLayoutEffect(() => mountScroll(scroller.current!, restore.current), [path])
  useEffect(() => {
    const onPop = () => {
      restore.current = history.state?.y ?? 0
      openDemo(false)
      changePath(location.pathname)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  function navigate(e: MouseEvent<HTMLDivElement>) {
    const a = (e.target as Element).closest('a')
    if (
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      !a ||
      a.target ||
      a.hasAttribute('download') ||
      a.origin !== location.origin
    )
      return
    if (!a.pathname.startsWith(paths.home)) return
    if (a.pathname !== paths.home && !a.pathname.endsWith('.html')) return
    e.preventDefault()
    if (path === a.pathname) {
      scrollToY(0)
      return
    }
    history.replaceState({ y: scroller.current?.scrollTop }, '')
    history.pushState({ y: 0 }, '', a.pathname)
    const render = () => {
      restore.current = 0
      flushSync(() => {
        openDemo(false)
        changePath(a.pathname)
      })
      scroller.current?.focus({ preventScroll: true })
    }
    if (document.startViewTransition && !reduced() && !demo) document.startViewTransition(render)
    else render()
  }
  return (
    <div className="card" onClick={navigate}>
      <Sky />
      <div className={'scroller ' + page} ref={scroller} key={path} tabIndex={-1}>
        <Header page={page} lang={lang} toggle={toggle} />
        {item ? (
          <Case lang={lang} id={item.id} onDemo={() => openDemo(true)} />
        ) : page === 'about' ? (
          <About lang={lang} />
        ) : page === 'works' ? (
          <Works lang={lang} />
        ) : page === 'contact' ? (
          <Contact lang={lang} />
        ) : (
          <Home lang={lang} />
        )}
        <Footer lang={lang} />
      </div>
      {demo && <Demo lang={lang} toggle={toggle} onClose={() => openDemo(false)} />}
    </div>
  )
}
