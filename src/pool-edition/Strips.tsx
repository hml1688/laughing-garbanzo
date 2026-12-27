import { bindMotion } from './pool/roomMotion'
import { useLayoutEffect, useEffect, useRef, useState, type CSSProperties } from 'react'
import { ArrowUpRightIcon as ArrowUpRight } from '@phosphor-icons/react/dist/csr/ArrowUpRight'
import { BriefcaseIcon as Briefcase } from '@phosphor-icons/react/dist/csr/Briefcase'
import { BuildingsIcon as Buildings } from '@phosphor-icons/react/dist/csr/Buildings'
import { CalendarBlankIcon as CalendarBlank } from '@phosphor-icons/react/dist/csr/CalendarBlank'
import { EnvelopeSimpleIcon as EnvelopeSimple } from '@phosphor-icons/react/dist/csr/EnvelopeSimple'
import { GithubLogoIcon as GithubLogo } from '@phosphor-icons/react/dist/csr/GithubLogo'
import { GraduationCapIcon as GraduationCap } from '@phosphor-icons/react/dist/csr/GraduationCap'
import { ImagesIcon as Images } from '@phosphor-icons/react/dist/csr/Images'
import { PaperPlaneTiltIcon as PaperPlaneTilt } from '@phosphor-icons/react/dist/csr/PaperPlaneTilt'
import { PhoneIcon as Phone } from '@phosphor-icons/react/dist/csr/Phone'
import { StudentIcon as Student } from '@phosphor-icons/react/dist/csr/Student'
import { TagIcon as Tag } from '@phosphor-icons/react/dist/csr/Tag'
import { XIcon as X } from '@phosphor-icons/react/dist/csr/X'
import { projectsFor, site, type Language } from '../content'
import { projectoProject } from '../projecto/project'
import AboutFigure from './AboutFigure'
import './strips.css'

type Props = { page: 'about' | 'playground'; lang: Language; go: (id: string) => void }
type Work = ReturnType<typeof projectsFor>[number]

function Contact({ zh }: { zh: boolean }) {
  const links = [
    { name: zh ? '邮箱' : 'Email', Icon: EnvelopeSimple, text: site.email, url: 'mailto:' + site.email },
    {
      name: zh ? '电话' : 'Phone',
      Icon: Phone,
      text: site.phone,
      url: 'tel:' + site.phone.replaceAll(' ', ''),
    },
    { name: 'GitHub', Icon: GithubLogo, text: site.github, url: 'https://github.com/' + site.github },
  ]
  return (
    <section className="contact strip-vertical">
      <div className="slabel">
        <PaperPlaneTilt weight="bold" size={18} />
        {zh ? '联系方式' : 'Contact'}
      </div>
      <div className="cgrid">
        {links.map(({ name, Icon, text, url }) => (
          <a
            key={url}
            className="ccard"
            href={url}
            target={url.startsWith('https:') ? '_blank' : undefined}
            rel="noopener"
          >
            <div className="cc-body">
              <i className="cc-mark">
                <Icon className="aico" weight="bold" />
              </i>
              <i className="cc-out">
                <ArrowUpRight className="aico" weight="bold" />
              </i>
              <b>{name}</b>
              <span className="cc-wrap">{text}</span>
            </div>
          </a>
        ))}
      </div>
    </section>
  )
}

function History({ lang, go }: Pick<Props, 'lang' | 'go'>) {
  const zh = lang === 'zh'
  const work = projectsFor(lang)
  const schools = [
    {
      Icon: Buildings,
      name: zh ? '伦敦大学学院（UCL）' : 'University College London',
      detail: zh ? '互联环境硕士' : 'MSc Connected Environments',
    },
    {
      Icon: Student,
      name: zh ? '河北工业大学' : 'Hebei University of Technology',
      detail: zh ? '物联网工程' : 'Internet of Things Engineering',
    },
  ]
  return (
    <section className="strip-history strip-vertical">
      <div className="slabel">
        <Briefcase weight="bold" size={18} />
        {zh ? '工作与项目经历' : 'Work and projects'}
      </div>
      <ul className="rows" style={{ '--n': work.length } as CSSProperties}>
        {work.map((p) => (
          <li key={p.id}>
            <img src={'/icons/' + p.id + '.webp'} alt="" />
            <button type="button" onClick={() => go(p.id)}>
              <b>{p.name}</b>
              <span>
                {p.layout === 'standard' ? p.role : zh ? projectoProject.roleCn : projectoProject.role}
              </span>
            </button>
            <em>{p.layout === 'standard' ? p.dates.slice(0, 4) : projectoProject.year}</em>
          </li>
        ))}
      </ul>
      <div className="slabel">
        <GraduationCap weight="bold" size={18} />
        {zh ? '教育经历' : 'Education'}
      </div>
      <ul className="rows" style={{ '--n': schools.length } as CSSProperties}>
        {schools.map(({ Icon, name, detail }) => (
          <li key={name}>
            <i>
              <Icon size="58%" weight="bold" />
            </i>
            <div>
              <b>{name}</b>
              <span>{detail}</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Photos({ lang }: { lang: Language }) {
  const [current, setCurrent] = useState(0)
  const works = projectsFor(lang)
  const zh = lang === 'zh'
  const step = (by: number) => setCurrent((prev) => (prev + by + works.length) % works.length)
  const label = zh ? '点击或按方向键切换图片' : 'Click or use the arrow keys to change photos'
  return (
    <section className="strip-photos">
      <div className="slabel">
        <Images weight="bold" size={18} />
        {zh ? '项目相册' : 'Project photos'}
      </div>
      <p>
        {zh
          ? '从机械臂到手写设备，翻一翻我的原型和概念图。'
          : 'Flip through my prototypes and concept images, from robotics to handwriting.'}
      </p>
      <div className="strip-prints">
        <button
          type="button"
          aria-label={label}
          title={label}
          onClick={() => step(1)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
              event.preventDefault()
              event.stopPropagation()
              step(event.key === 'ArrowLeft' ? -1 : 1)
            }
          }}
        >
          {works.map((p, i) => {
            const index = (i + works.length - current) % works.length
            return (
              <span
                className="strip-print"
                key={p.id}
                aria-hidden={index > 0}
                style={{ zIndex: works.length - index, rotate: [-3, 6, -10, 3, -5, 1][index] + 'deg' }}
              >
                <img src={'/projects/' + p.id + '.webp'} alt="" />
                <span>
                  {p.name}
                  {p.layout === 'standard' && p.concept && (zh ? ' · AI 概念图' : ' · AI concept')}
                </span>
              </span>
            )
          })}
        </button>
      </div>
      <span className="sr" aria-live="polite">
        {works[current].name}
      </span>
    </section>
  )
}

function About({ lang, go }: Pick<Props, 'lang' | 'go'>) {
  const zh = lang === 'zh'
  const [original, setOriginal] = useState(false)
  return (
    <div className="side aboutside">
      <section className="me">
        <button
          type="button"
          className="well"
          onClick={() => setOriginal(!original)}
          aria-label={zh ? '切换肖像和简历照片' : 'Switch between portrait and résumé photo'}
        >
          <span>
            <img
              src={original ? '/portraits/portrait.jpg' : '/portraits/hero-end.webp'}
              alt={zh ? '郝佳杰' : 'Jiajie Hao'}
            />
          </span>
        </button>
        <AboutFigure />
      </section>
      <section className="intro strip-vertical">
        <div>
          <p className="eyebrow">{zh ? '关于我' : 'About'}</p>
          <h1 className="ptitle">{zh ? '郝佳杰 Jiajie Hao' : 'Jiajie Hao'}</h1>
          <p className="pline">
            {zh
              ? '技术产品经理，专注于具身智能与智能硬件。'
              : 'Technical product manager working in robotics and smart hardware.'}
          </p>
        </div>
        <div>
          <p>
            {zh
              ? '我在河北工业大学学习物联网工程，后来在伦敦大学学院（UCL）读互联环境硕士。'
              : 'I studied IoT engineering at Hebei University of Technology and earned an MSc in Connected Environments at UCL.'}
          </p>
          <p>
            {zh
              ? '在白泽汇智实习时，我为巡检团队设计多机器人管控流程，也帮初学者把连接机械臂的八个操作步骤简化成三步。离开屏幕，我用传感器和代码，把生活里的小问题做成能试用的原型。'
              : 'At Baize Huizhi, I designed inspection workflows for robot fleets and simplified robot arm setup from eight steps to three. Away from the screen, I use sensors and code to turn everyday questions into working prototypes.'}
          </p>
        </div>
      </section>
      <Contact zh={zh} />
      <History lang={lang} go={go} />
      <Photos lang={lang} />
    </div>
  )
}

function Preview({
  project,
  lang,
  go,
  close,
}: Pick<Props, 'lang' | 'go'> & { project: Work; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const zh = lang === 'zh'
  const details =
    project.layout === 'standard'
      ? {
          dates: project.dates,
          tags: project.tech.split(' / '),
          text: project.decision,
          concept: project.concept,
        }
      : {
          dates: projectoProject.year,
          tags: projectoProject.tags,
          text: zh ? projectoProject.summaryCn : projectoProject.summary,
          concept: false,
        }
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      className="card on strip-preview"
      id="card"
      aria-labelledby="cardTitle"
      onCancel={close}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return
        const box = e.currentTarget.getBoundingClientRect()
        if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
          close()
      }}
    >
      <button className="card-x" type="button" onClick={close} aria-label={zh ? '关闭' : 'Close'}>
        <X size={13} weight="bold" />
      </button>
      <div className="card-media">
        <img src={'/projects/' + project.id + '.webp'} alt={project.name} />
        {details.concept && <span>{zh ? 'AI 概念图' : 'AI concept image'}</span>}
      </div>
      <div className="card-body">
        <h3 id="cardTitle">{project.name}</h3>
        <p className="card-text">{details.text}</p>
        <ul className="card-facts">
          <li>
            <CalendarBlank />
            {details.dates}
          </li>
          <li>
            <Tag />
            {project.category}
          </li>
        </ul>
        <ul className="card-tools">
          {details.tags.map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>
        <button
          className="card-link"
          type="button"
          onClick={() => {
            close()
            go(project.id)
          }}
        >
          <ArrowUpRight weight="bold" />
          {zh ? '查看项目' : 'View project'}
        </button>
      </div>
    </dialog>
  )
}

function Playground({ lang, go }: Pick<Props, 'lang' | 'go'>) {
  const zh = lang === 'zh'
  const [selected, setSelected] = useState('')
  const projects = projectsFor(lang)
  const active = projects.find((p) => p.id === selected)
  return (
    <>
      <div className="side playside">
        <section className="strip-vertical">
          <img className="pgduck" width="132" height="131" src="/pool/duck.png" alt="" />
          <h1 className="ptitle">{zh ? '游乐场' : 'Playground'}</h1>
          <p className="pline">
            {zh
              ? '放下手机就开始计时，落笔时让远方的家人看到每一画。这里收集了我做的六个项目，点开看看这些想法是怎么变成原型的。'
              : 'Putting down a phone starts a timer. A handwritten note appears miles away, stroke by stroke. Open a project to see how these ideas became prototypes.'}
          </p>
        </section>
        <section className="pggrid" aria-label={zh ? '项目' : 'Projects'}>
          {projects.map((project) => (
            <button
              key={project.id}
              className="pgcard"
              type="button"
              aria-haspopup="dialog"
              aria-label={project.name}
              onClick={() => setSelected(project.id)}
            >
              <span className="pgthumb">
                <img src={'/projects/' + project.id + '.webp'} alt="" />
                <span className="pgover">
                  <b>{project.name}</b>
                  <span>
                    {project.category} ·{' '}
                    {project.layout === 'standard' ? project.dates.slice(0, 4) : projectoProject.year}
                  </span>
                </span>
              </span>
            </button>
          ))}
        </section>
      </div>
      {active && <Preview project={active} lang={lang} go={go} close={() => setSelected('')} />}
    </>
  )
}

export default function Strips({ page, lang, go }: Props) {
  const strip = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = strip.current!
    el.scrollLeft = 0
    const release = bindMotion(el, true)
    function keydown(event: KeyboardEvent) {
      if (
        el.closest('[inert]') ||
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        el.querySelector('dialog[open]')
      )
        return
      const scrollBy = ['ArrowRight', 'ArrowDown', 'PageDown'].includes(event.key)
        ? 1
        : ['ArrowLeft', 'ArrowUp', 'PageUp'].includes(event.key)
          ? -1
          : 0
      if (!scrollBy && event.key !== 'Home' && event.key !== 'End') return
      event.preventDefault()
      const distance = Math.min(460, el.clientWidth * 0.85)
      el.scrollTo({
        left: scrollBy ? el.scrollLeft + scrollBy * distance : event.key === 'Home' ? 0 : el.scrollWidth,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      })
    }
    window.addEventListener('keydown', keydown)
    return () => {
      release()
      window.removeEventListener('keydown', keydown)
    }
  }, [page])
  return (
    <div
      key={page}
      ref={strip}
      className={'strip-room room row shown strip-' + page}
      role="region"
      tabIndex={0}
      aria-label={
        page === 'about' ? (lang === 'zh' ? '关于我' : 'About') : lang === 'zh' ? '游乐场' : 'Playground'
      }
    >
      {page === 'about' ? <About lang={lang} go={go} /> : <Playground lang={lang} go={go} />}
    </div>
  )
}
