import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { XIcon } from '@phosphor-icons/react/dist/csr/X'
import { ArrowRightIcon } from '@phosphor-icons/react/dist/csr/ArrowRight'
import { Logo, Theme } from './Marks'
import { type Language } from '../content'
import Pool from './pool/Pool'
import { works } from './pool/layout'
import Strips from './Strips'
import CasePage from './CasePage'

const Study = lazy(() => import('../projecto/ProjectoCaseStudy'))
function readPage() {
  const id = location.hash.slice(1).toLowerCase()
  if (id === 'inquirer') return 'projecto'
  if (id === 'about' || id === 'playground' || works.some((p) => p.id === id)) return id
  return 'home'
}
function preference(key: string, fallback: string) {
  try {
    return localStorage.getItem(key) ?? fallback
  } catch {
    return fallback
  }
}
function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* Keep the current React state in private windows. */
  }
}

function FullStudy({
  lang,
  toggle,
  close,
  next,
}: {
  lang: Language
  toggle: () => void
  close: () => void
  next: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const zh = lang === 'zh'
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      className="full-study"
      ref={dialog}
      onCancel={close}
      aria-label={zh ? 'ProjecTo 完整案例' : 'ProjecTo case study'}
    >
      <div className="study-toolbar">
        <button onClick={close}>
          <XIcon weight="bold" />
          {zh ? '关闭' : 'Close'}
        </button>
        <button onClick={toggle}>{zh ? 'English' : '中文'}</button>
      </div>
      <Suspense fallback={<div className="study-loading">ProjecTo</div>}>
        <Study lang={lang} />
      </Suspense>
      <button className="study-next" onClick={next}>
        {zh ? '下一个项目' : 'Next project'}　Bevolution <ArrowRightIcon />
      </button>
    </dialog>
  )
}

export default function App() {
  const [page, changePage] = useState(readPage)
  const [previous, setPrevious] = useState('')
  const setPage = (next: string) => {
    if (next === page) return
    setPrevious(page === 'home' || matchMedia('(prefers-reduced-motion: reduce)').matches ? '' : page)
    changePage(next)
  }
  const isCase = (id: string) => !!id && !['home', 'about', 'playground'].includes(id)
  const crossfade = isCase(page) && isCase(previous)
  useEffect(() => {
    if (!previous) return
    const clear = window.setTimeout(() => setPrevious(''), crossfade ? 450 : 2200)
    return () => clearTimeout(clear)
  }, [previous, page, crossfade])
  const [night, setNight] = useState(
    () =>
      preference('pool-theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day') === 'night',
  )
  const [lang, setLang] = useState<Language>(() => (preference('hjj-language', 'zh') === 'en' ? 'en' : 'zh'))
  const [study, setStudy] = useState(false)
  const zh = lang === 'zh'

  const toggle = () => {
    setLang(zh ? 'en' : 'zh')
    remember('hjj-language', zh ? 'en' : 'zh')
  }
  const go = (id: string) => {
    setStudy(false)
    if (page === id) {
      document
        .querySelector('.room-stage:not([inert]) .room')
        ?.scrollTo({ left: 0, top: 0, behavior: 'smooth' })
      return
    }
    history.pushState(null, '', location.pathname + location.search + (id === 'home' ? '' : '#' + id))
    setPage(id)
  }
  useLayoutEffect(() => {
    document.documentElement.lang = zh ? 'zh-CN' : 'en'
    document.documentElement.dataset.theme = night ? 'night' : 'day'
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', night ? '#414348' : '#f4f4f0')
    const label =
      works.find((p) => p.id === page)?.name ??
      (page === 'about'
        ? zh
          ? '关于我'
          : 'About'
        : page === 'playground'
          ? zh
            ? '游乐场'
            : 'Playground'
          : '')
    document.title = (label ? label + ' · ' : '') + (zh ? '郝佳杰 Jiajie Hao' : 'Jiajie Hao')
  }, [zh, page, night])
  useEffect(() => {
    const sync = () => {
      setStudy(false)
      setPage(readPage())
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && page !== 'home' && !document.querySelector('dialog[open]')) go('home')
    }
    window.addEventListener('popstate', sync)
    window.addEventListener('hashchange', sync)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('popstate', sync)
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('keydown', key)
    }
  }, [page])
  return (
    <main className="portfolio" data-page={page}>
      <header className="corners">
        {page === 'home' ? (
          <a id="logo" className="pool-exit" href="/classic/">
            <Logo />
            <span>{zh ? '返回原版' : 'Back to original'}</span>
          </a>
        ) : (
          <button
            type="button"
            id="logo"
            onClick={() => go('home')}
            aria-label={zh ? '郝佳杰 Jiajie Hao，回到泳池' : 'Jiajie Hao, back to the pool'}
          >
            <Logo />
          </button>
        )}
        <button type="button" id="lang" onClick={toggle} aria-label={zh ? 'Switch to English' : '切换到中文'}>
          <i>EN</i>
          <i>中</i>
        </button>
        <button
          type="button"
          role="switch"
          aria-label={zh ? '夜间模式' : 'Night mode'}
          aria-checked={night}
          id="theme"
          onClick={() => {
            setNight(!night)
            remember('pool-theme', night ? 'day' : 'night')
          }}
        >
          <Theme />
        </button>
      </header>
      <Pool
        page={page}
        view={page === 'home' || page === 'about' || page === 'playground' ? page : 'side'}
        lang={lang}
        night={night}
        go={go}
        paused={study}
      />

      {[previous, page].map((id) =>
        !id || id === 'home' ? null : (
          <div
            key={id}
            data-place={id}
            className={'room-stage ' + (id !== page ? (crossfade ? 'leaving' : 'outgoing') : 'current')}
            inert={id !== page}
          >
            {id === 'about' || id === 'playground' ? (
              <>
                <Strips page={id} lang={lang} go={go} />
                {id === 'about' && (
                  <p className="poolcredit on">
                    {zh
                      ? '3D 小鸭来自 ElOsitoAzul，云朵来自 vanissa · Sketchfab，CC BY 4.0，有改动'
                      : '3D duck by ElOsitoAzul, cloud by vanissa · Sketchfab, CC BY 4.0, modified'}
                  </p>
                )}
              </>
            ) : (
              <CasePage id={id} lang={lang} go={go} openStudy={() => setStudy(true)} />
            )}
          </div>
        ),
      )}
      {study && (
        <FullStudy lang={lang} toggle={toggle} close={() => setStudy(false)} next={() => go('bevolution')} />
      )}
    </main>
  )
}
