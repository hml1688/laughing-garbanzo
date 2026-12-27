import { useEffect, useState, useRef, type CSSProperties } from 'react'
import { site, type Language } from '../content'
import { External } from './Marks'
import { paths } from './routes'

export const nav = [
  ['home', '首页', 'Home', paths.home],
  ['about', '关于我', 'About', paths.about],
  ['works', '作品集', 'Works', paths.works],
  ['contact', '联系我', 'Contacts', paths.contact],
]

export function LanguageButton({ lang, toggle }: { lang: Language; toggle: () => void }) {
  return (
    <button
      className="language"
      aria-label={lang === 'zh' ? 'Switch to English' : '切换为中文'}
      onClick={toggle}
    >
      {lang === 'zh' ? 'EN' : '中文'}
    </button>
  )
}

function RollingText({ children }: { children: string }) {
  const chars = Array.from(children).map((c, i) => (
    <span key={i} style={{ '--i': i } as CSSProperties}>
      {c === ' ' ? '\u00a0' : c}
    </span>
  ))
  return (
    <>
      <span className="sr-only">{children}</span>
      <span className="roll" aria-hidden="true">
        <span className="roll__a">{chars}</span>
        <span className="roll__b">{chars}</span>
      </span>
    </>
  )
}

function BeijingClock({ zh }: { zh: boolean }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 5000)
    return () => clearInterval(id)
  }, [])
  const fmt = (options: Intl.DateTimeFormatOptions) =>
    now.toLocaleString(zh ? 'zh-CN' : 'en-GB', {
      timeZone: 'Asia/Shanghai',
      ...options,
    })
  const date = fmt({ weekday: 'short', day: 'numeric', month: 'short' })
  const time = fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  return (
    <time className="pill pill--clock" title={zh ? '北京时间' : 'Beijing time'} dateTime={now.toISOString()}>
      {date}
      {zh ? ' ' : ', '}
      {time}
    </time>
  )
}

function ContactLinks({ zh }: { zh: boolean }) {
  return (
    <>
      <span className="pill">
        <span className="dot" />
        {zh ? '欢迎交流与合作' : 'Open to new work'}
      </span>
      <a className="pill pill--dark" href={'mailto:' + site.email}>
        <RollingText>{zh ? '联系我' : 'Contact Me'}</RollingText>
        <External />
      </a>
    </>
  )
}

function Logo() {
  return (
    <span className="logo" aria-hidden="true">
      {['box', 'hl', 'hr'].map((part) =>
        [false, true].map((light) => (
          <img
            key={part + light}
            className={'logo__' + part + (light ? ' logo--w' : '')}
            alt=""
            src={'/images/logo-' + part + (light ? '-w' : '') + '.webp'}
          />
        )),
      )}
      <span className="initials">jj.h</span>
    </span>
  )
}

export function Header({ page, lang, toggle }: { page: string; lang: Language; toggle: () => void }) {
  const zh = lang === 'zh'
  const [menu, setMenu] = useState(false)
  const navRef = useRef<HTMLElement>(null)
  const [compactScreen] = useState(() => window.matchMedia('(max-width: 460px)'))
  const [compact, setCompact] = useState(compactScreen.matches)
  useEffect(() => {
    const update = () => {
      setCompact(compactScreen.matches)
      setMenu(false)
    }
    compactScreen.addEventListener('change', update)
    return () => compactScreen.removeEventListener('change', update)
  }, [compactScreen])
  useEffect(() => {
    if (!menu) return
    const outside = (e: PointerEvent) => {
      if (!navRef.current?.contains(e.target as Node)) setMenu(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenu(false)
        navRef.current?.querySelector('button')?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', esc)
    }
  }, [menu])
  return (
    <header className={'topbar' + (compact ? ' is-compact' : '')}>
      <nav ref={navRef} className={'nav' + (menu ? ' is-open' : '')} aria-label={zh ? '主导航' : 'Main'}>
        <a
          href={paths.home}
          className="nav__logo"
          aria-label={zh ? '郝佳杰，首页' : 'Jiajie Hao, home'}
          onClick={() => setMenu(false)}
        >
          <Logo />
        </a>
        <button
          type="button"
          className="nav__burger"
          aria-controls="navigation"
          aria-expanded={menu}
          aria-label={zh ? '菜单' : 'Menu'}
          onClick={() => setMenu(!menu)}
        >
          <span />
          <span />
        </button>
        <div className="nav__items" id="navigation">
          {nav.map(([id, cn, en, href], i) => (
            <a
              className="nav__item"
              href={href}
              key={id}
              onClick={() => setMenu(false)}
              aria-current={(page === 'project' ? 'works' : page) === id ? 'page' : undefined}
            >
              <small>{i + 1}</small>
              <RollingText>{zh ? cn : en}</RollingText>
            </a>
          ))}
          <LanguageButton
            lang={lang}
            toggle={() => {
              setMenu(false)
              toggle()
            }}
          />
          {compact && <a className="nav__item" href="/classic/">{zh ? '返回原版' : 'Classic view'}</a>}
        </div>
      </nav>
      <div className="actions">
        <BeijingClock zh={zh} />
        <ContactLinks zh={zh} />
      </div>
    </header>
  )
}

export function Footer({ lang }: { lang: Language }) {
  const zh = lang === 'zh'
  return (
    <footer className="footer">
      <p className="footer__copy">Copyright © {new Date().getFullYear()} by Jiajie Hao.</p>
      <div className="footer__status">
        <ContactLinks zh={zh} />
      </div>
      <ul className="footer__links">
        <li>
          <a href="/classic/">{zh ? '返回原版' : 'Classic view'}</a>
        </li>
        <li>
          <a href={'https://github.com/' + site.github} target="_blank" rel="noreferrer">
            GitHub
          </a>
        </li>
        <li>
          <a href={paths.works}>{zh ? '作品集' : 'Portfolio'}</a>
        </li>
        <li>
          <a href={'mailto:' + site.email}>{zh ? '邮箱' : 'Email'}</a>
        </li>
        <li>
          <a href={'tel:' + site.phone.replaceAll(' ', '')}>{zh ? '电话' : 'Phone'}</a>
        </li>
        <li>
          <a href={'/files/jiajie-' + lang + '.pdf'} target="_blank" rel="noreferrer">
            {zh ? '简历' : 'Resume'}
          </a>
        </li>
      </ul>
    </footer>
  )
}
