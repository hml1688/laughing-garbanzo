import {
  lazy,
  Suspense,
  useState,
  useEffect,
  useRef,
  useLayoutEffect,
  useSyncExternalStore,
  type CSSProperties,
  type MouseEvent,
} from 'react'
import { useMotion } from './motion'
import { projectsFor, site, type Language, type LocalProject } from './content'
import Gallery from './Gallery'
import Monogram from './Monogram'
import { paths } from './desktop/routes'
import './styles.css'

const ProjectoCaseStudy = lazy(() => import('./projecto/ProjectoCaseStudy'))

const destinations = [
  ['info', '资料', 'Info'],
  ['about', '关于', 'About'],
  ['work', '作品', 'Work'],
  ['contact', '联系', 'Contact'],
]
function letters(text: string) {
  return Array.from(text).map((c, i) =>
    c.toLowerCase() === 'o' ? (
      <i className="playfair-o" key={i}>
        {c}
      </i>
    ) : (
      c
    ),
  )
}

function language() {
  try {
    if (localStorage.getItem('hjj-language') === 'en') return 'en'
  } catch {
    /* Storage is optional. */
  }
  return 'zh'
}

function BeijingTime({ zh }: { zh: boolean }) {
  const tick = () =>
    new Date().toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Shanghai',
    })
  const [time, setTime] = useState(tick)
  useEffect(() => {
    const id = window.setInterval(() => setTime(tick()), 10000)
    return () => clearInterval(id)
  }, [])
  return (
    <>
      {zh ? '北京' : 'Beijing'} {time}
    </>
  )
}

const phone = matchMedia('(max-width:767px)')
function phoneChange(update: () => void) {
  phone.addEventListener('change', update)
  return () => phone.removeEventListener('change', update)
}
function Statement({ zh }: { zh: boolean }) {
  const mobile = useSyncExternalStore(phoneChange, () => phone.matches)
  const lines = zh
    ? mobile
      ? ['我设计', '机器人平台，', '也做能把笔迹', '传到远方的', '手写设备。']
      : ['我设计机器人平台，', '也做能把一笔一画传到', '远方的手写设备。']
    : ['I design robot platforms', 'and devices that bring', 'handwriting to life.']
  const text = lines.join(zh ? '' : ' ')
  let index = 0
  return (
    <h2 className="statement" aria-label={text}>
      {lines.map((line) => (
        <span key={line} aria-hidden="true" className="sentence">
          {Array.from(line).map((c, i) => (
            <span
              key={i}
              className={c.toLowerCase() === 'o' ? 'playfair-o' : undefined}
              style={{ '--n': index++ / text.length } as CSSProperties}
            >
              {c}
            </span>
          ))}
          {zh ? '' : ' '}
        </span>
      ))}
    </h2>
  )
}

function CaseBody({ item, zh }: { item: LocalProject; zh: boolean }) {
  return (
    <article className="case">
      <h2 id="case-title">{letters(item.name)}</h2>
      <div className="case-meta label">
        <span>{item.category}</span>
        <span>{item.dates}</span>
      </div>
      <figure>
        <img src={'/projects/' + item.id + '.webp'} alt={item.category} />
        {item.concept && <figcaption>{zh ? 'AI 生成的项目概念图' : 'AI-generated concept image'}</figcaption>}
      </figure>
      <p className="case-role">{item.role}</p>
      <h3>{item.question}</h3>
      {[
        [zh ? '场景' : 'Context', item.context],
        [zh ? '决策' : 'Decision', item.decision],
        [zh ? '结果' : 'Outcome', item.result],
        [zh ? '技术与工具' : 'Tools', item.tech],
      ].map(([title, body]) => (
        <section key={title}>
          <h4 className="label">{title}</h4>
          <p>{body}</p>
        </section>
      ))}
    </article>
  )
}

export function App() {
  const [lang, setLang] = useState<Language>(language)
  const [selected, setSelected] = useState<number | null>(null)
  const [menu, setMenu] = useState(false)
  const [returnTo, setReturnTo] = useState<number | null>(null)
  const menuRef = useRef<HTMLDialogElement>(null)
  const caseRef = useRef<HTMLDialogElement>(null)
  const { go, lock } = useMotion()
  const zh = lang === 'zh'
  const projects = projectsFor(lang)
  const activeCase = selected === null ? null : projects[selected]
  const info = [
    [zh ? '方向' : 'Focus', zh ? '具身智能、智能硬件' : 'Embodied AI, smart hardware'],
    [
      zh ? '实习经历' : 'Experience',
      zh ? '白泽汇智 · 技术产品经理实习生' : 'Technical Product Intern, Baize Huizhi',
    ],
    [
      zh ? '教育背景' : 'Education',
      zh ? '伦敦大学学院 · 物联网方向硕士' : 'UCL · MSc Connected Environments',
    ],
    [zh ? '时区' : 'Time zone', <BeijingTime key="clock" zh={zh} />],
    [zh ? '精选项目' : 'Selected projects', String(projects.length).padStart(2, '0')],
  ]

  useLayoutEffect(() => {
    document.documentElement.lang = zh ? 'zh-CN' : 'en'
    document.title = zh
      ? '郝佳杰 Jiajie Hao — 具身智能与智能硬件产品经理'
      : 'Jiajie Hao — Robotics & Hardware Product Manager'
    try {
      localStorage.setItem('hjj-language', lang)
    } catch {
      /* No persistence in private mode. */
    }
  }, [lang, zh])

  function switchLanguage() {
    // Keep the same section in view when the two languages wrap differently.
    const anchor = ['contact', 'work', 'about', 'info']
      .map((id) => document.getElementById(id)!)
      .find((el) => el.getBoundingClientRect().top < innerHeight * 0.44)
    const top = anchor?.getBoundingClientRect().top
    const reader = caseRef.current
    const section = reader?.open
      ? Array.from(reader.querySelectorAll('.matter-section, .next-case')).find((node) => {
          const rect = node.getBoundingClientRect()
          return rect.bottom > reader.clientHeight / 2 && rect.top < reader.clientHeight
        })
      : null
    const sectionTop = section?.getBoundingClientRect().top
    setLang(zh ? 'en' : 'zh')
    requestAnimationFrame(() => {
      if (anchor && top != null) window.scrollBy(0, anchor.getBoundingClientRect().top - top)
      if (reader?.open && section?.isConnected && sectionTop != null) {
        reader.scrollTop += section.getBoundingClientRect().top - sectionTop
      }
    })
  }

  function dismiss() {
    if (menuRef.current?.open) menuRef.current.close()
    if (caseRef.current?.open) {
      setReturnTo(selected)
      caseRef.current.close()
    }
    setMenu(false)
    setSelected(null)
    lock(false)
  }

  function jump(e: MouseEvent<HTMLAnchorElement>, id: string) {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return
    e.preventDefault()
    dismiss()
    const fragment = id === 'home' ? '' : '#' + id
    if (location.hash !== fragment)
      history.pushState(null, '', location.pathname + location.search + fragment)
    go(id)
  }

  const locale = (
    <button className="lang" aria-label={zh ? 'Switch to English' : '切换为中文'} onClick={switchLanguage}>
      {zh ? 'EN' : '中文'}
    </button>
  )
  const mast = (
    <div className="mast label">
      <a href="#home" onClick={(e) => jump(e, 'home')} aria-label="haojiajie.me">
        {letters('haojiajie.me')}
      </a>
      <div>
        {zh ? '作品集' : letters('Portfolio')} 2026
        <span className="separator" aria-hidden="true">
          /
        </span>
        {locale}
      </div>
    </div>
  )
  const menuButton = (
    <button
      className="menu-button glass"
      aria-haspopup="dialog"
      aria-expanded={menu}
      aria-controls="menu"
      aria-label={menu ? (zh ? '关闭菜单' : 'Close menu') : zh ? '打开菜单' : 'Open menu'}
      onClick={() => {
        if (menu) return dismiss()
        setMenu(true)
        menuRef.current?.showModal()
        lock(true)
      }}
    >
      <span aria-hidden="true" className="dots">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} />
        ))}
      </span>
      {zh ? '菜单' : 'Menu'}
    </button>
  )

  return (
    <>
      <nav className="dock" aria-label={zh ? '主导航' : 'Main navigation'}>
        <a
          className="glass home-button"
          href="#home"
          onClick={(e) => jump(e, 'home')}
          aria-label={zh ? '回到首页' : 'Back to top'}
        >
          <span className="mark" />
        </a>
        <a className="glass edition-link desktop-link" href={paths.home}>
          <img src="/portraits/avatar.webp" alt="" width="28" height="36" />
          {zh ? '互动版' : 'Interactive'}
        </a>
        <a className="glass edition-link" href="/pool/">
          <img src="/pool/duck.png" alt="" width="32" height="32" />
          {zh ? '泳池版' : 'Pool'}
        </a>
        <a className="glass edition-link folio-link" href="/folio/">
          <img src="/folio/thoughts-2x.webp" alt="" width="24" height="34" />
          {zh ? '档案版' : 'Folio'}
        </a>
        {menuButton}
      </nav>
      <dialog
        className="overlay"
        ref={menuRef}
        id="menu"
        aria-label={zh ? '菜单' : 'Menu'}
        onCancel={dismiss}
        data-lenis-prevent
      >
        <div className="overlay-bar">
          <div className="glass">{locale}</div>
          {menuButton}
        </div>
        <div className="destinations">
          {destinations.map(([id, cn, en]) => {
            const label = zh ? cn : en
            return (
              <a
                className="menu-link"
                onClick={(e) => jump(e, id)}
                href={'#' + id}
                key={id}
                aria-label={label}
              >
                {[0, 1].map((k) => (
                  <span key={k} aria-hidden="true">
                    {Array.from(label).map((c, i) => (
                      <span
                        key={i}
                        className={c.toLowerCase() === 'o' ? 'playfair-o' : ''}
                        style={{ transitionDelay: i * 25 + 'ms' }}
                      >
                        {c}
                      </span>
                    ))}
                  </span>
                ))}
              </a>
            )
          })}
        </div>
      </dialog>
      <main>
        <div className="lead">
          <div className="portrait-track">
            <div className="portrait-pin">
              <div className="portrait">
                <img
                  className="portrait-start"
                  src="/portraits/hero.webp"
                  alt={
                    zh
                      ? '郝佳杰，基于简历照片制作的肖像'
                      : 'Jiajie Hao, portrait based on her résumé photograph'
                  }
                  fetchPriority="high"
                />
                <img className="portrait-end" src="/portraits/hero-end.webp" alt="" />
              </div>
            </div>
          </div>
          <header id="home">
            {mast}
            <div className="hero-bottom">
              <div className="hero-intro">
                <p className="label greeting">{zh ? '你好，欢迎来访' : 'Hi there'}</p>
                <div className="hero-copy">
                  <img className="star" src="/star.svg" width="42" height="48" alt="" />
                  <p>
                    {zh ? (
                      <>
                        我是郝佳杰，技术产品经理。
                        <br />
                        专注于具身智能与智能硬件。
                      </>
                    ) : (
                      <>
                        I’m Jiajie Hao, a product manager
                        <br />
                        working in robotics and smart hardware.
                      </>
                    )}
                  </p>
                </div>
              </div>
              <div className="line" />
              <h1 aria-label="HAOJIAJIE.ME">
                <span className="mask">
                  <span className="wordmark">
                    Ha<i className="playfair-o">o</i> Jiajie
                  </span>
                </span>
                <span className="mask">
                  <span className="suffix">
                    .<i className="playfair-o">M</i>e
                  </span>
                </span>
              </h1>
            </div>
          </header>
          <section id="info">
            <h2 className="label">{zh ? '个人资料' : letters('About')}</h2>
            <div className="facts">
              <dl>
                {info.map(([title, value]) => (
                  <div key={String(title)}>
                    <dt>{title}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <a className="work-link label" href="#work" onClick={(e) => jump(e, 'work')}>
                <span>{zh ? '查看作品' : 'Click here'}</span>
                <span aria-hidden="true">{zh ? '项目精选' : 'View work'}</span>
              </a>
            </div>
          </section>
        </div>
        <section id="about">
          <Statement zh={zh} />
          <div className="bio">
            <div className="bio-id">
              <h3 className="label">{zh ? '关于我' : 'About me'}</h3>
              <img
                src="/portraits/portrait.jpg"
                loading="lazy"
                width="159"
                height="240"
                alt={zh ? '郝佳杰简历原照' : 'Jiajie Hao’s résumé photo'}
              />
            </div>
            <div className="bio-copy">
              <p>
                {zh
                  ? '我在河北工业大学学习物联网工程，后来在伦敦大学学院（UCL）读互联环境硕士。做第一批硬件原型时，我会观察别人拿到设备后，下意识会先做什么。'
                  : 'I studied IoT engineering at Hebei University of Technology and earned an MSc in Connected Environments at UCL. My favourite part of building a prototype is seeing what someone does the first time they pick it up.'}
              </p>
              <p>
                {zh
                  ? '在白泽汇智实习时，我为巡检团队设计多机器人管控流程，也帮初学者把连接机械臂的八个操作节点简化成三步。离开屏幕，我用传感器和代码，把日常生活里的小问题做成能试用的原型。'
                  : 'At Baize Huizhi, I designed inspection workflows for robot fleets and simplified a robot arm setup from eight actions to three. Away from the screen, I use sensors and code to turn everyday questions into working prototypes.'}
              </p>
            </div>
          </div>
        </section>
        <section className="work-heading">
          <p className="label">
            {zh ? '精选项目（点击图片查看详情）' : letters('Selected work (click to explore)')}
          </p>
          <h2 aria-label="Work">
            <span>W</span>
            <span className="playfair-o">o</span>
            <span>r</span>
            <span>k</span>
          </h2>
        </section>
        <div id="work" className="work-stage">
          <Gallery
            projects={projects}
            lang={lang}
            returnTo={returnTo}
            onOpen={(index) => {
              setReturnTo(null)
              setSelected(index)
              caseRef.current?.showModal()
              if (caseRef.current) caseRef.current.scrollTop = 0
              lock(true)
            }}
          />
        </div>
      </main>
      <footer id="contact">
        <div className="footer-inner">
          {mast}
          <div className="footer-end">
            <div className="contact-grid">
              <div>
                <h3 className="label">{zh ? '电话' : 'Phone'}</h3>
                <a href={'tel:' + site.phone.replaceAll(' ', '')}>{site.phone}</a>
                <h3 className="label">{zh ? '邮箱' : 'Mail'}</h3>
                <a href={'mailto:' + site.email}>{site.email}</a>
              </div>
              <div>
                <h3 className="label">GitHub</h3>
                <a href={'https://github.com/' + site.github} target="_blank" rel="noreferrer">
                  @{site.github}
                </a>
                <h3 className="label">{zh ? '作品集' : letters('Portfolio')}</h3>
                <a href="#home" onClick={(e) => jump(e, 'home')}>
                  haojiajie.me
                </a>
              </div>
            </div>
            <div className="marquee" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <span key={i}>
                  {letters('haojiajie')}
                  <span>
                    .<i className="playfair-o">m</i>e
                  </span>
                </span>
              ))}
            </div>
          </div>
          <div className="sculpture">
            <Monogram />
          </div>
        </div>
      </footer>
      <dialog
        className="case-dialog"
        data-layout={activeCase?.layout}
        ref={caseRef}
        data-lenis-prevent
        onCancel={dismiss}
        aria-label={activeCase?.name}
      >
        <div className="case-tools">
          <div className="glass">{locale}</div>
          <button className="glass" onClick={dismiss}>
            {zh ? '关闭' : 'Close'}
          </button>
        </div>
        {selected !== null && activeCase && (
          <>
            {activeCase.layout === 'projecto' ? (
              <Suspense fallback={<div className="case-loading" role="status">ProjecTo</div>}>
                <ProjectoCaseStudy lang={lang} />
              </Suspense>
            ) : (
              <CaseBody item={activeCase} zh={zh} />
            )}
            <button
              className="next-case"
              onClick={() => {
                setSelected((selected + 1) % projects.length)
                caseRef.current?.focus({ preventScroll: true })
                caseRef.current?.scrollTo(0, 0)
              }}
            >
              {zh ? '下一个项目' : 'Next project'}
              <span>{letters(projects[(selected + 1) % projects.length].name)}</span>
            </button>
          </>
        )}
      </dialog>
      <span className="cursor" aria-hidden="true" />
    </>
  )
}
