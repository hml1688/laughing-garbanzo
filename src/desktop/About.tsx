import { useLayoutEffect, useRef } from 'react'
import { Avatar } from './Avatar'
import type { Language } from '../content'
import { Down } from './Marks'
import { scrollToY } from './scroll'

const experience = [
  ['技术产品经理实习生', '白泽汇智 · 2026', 'Technical Product Intern (2026)', 'Baize Huizhi'],
  ['互联环境硕士', '伦敦大学学院', 'MSc Connected Environments', 'UCL'],
  ['机械臂学习平台', 'Bevolution', 'Robot learning platform', 'Bevolution'],
  ['多机器人巡检', 'Bandroid', 'Fleet inspection', 'Bandroid'],
  ['互联手写设备', 'BondNote', 'Connected handwriting', 'BondNote'],
  ['智能植物养护', 'GreenRhythm', 'Connected plant care', 'GreenRhythm'],
  ['专注计时器', 'PomodoZone', 'Sensor-based timer', 'PomodoZone'],
  ['物联网工程', '河北工业大学', 'IoT Engineering', 'Hebei University of Technology'],
]
const stack = [
  ['figma', 'Figma'],
  ['arduino', 'Arduino'],
  ['esp32', 'ESP32'],
  ['github', 'GitHub'],
  ['node', 'Node.js'],
  ['mongo', 'MongoDB'],
  ['mqtt', 'MQTT'],
]

export function About({ lang }: { lang: Language }) {
  const zh = lang === 'zh'
  const flow = useRef<HTMLDivElement>(null)
  const scrollPoint = useRef(0)
  useLayoutEffect(() => {
    const panel = flow.current!
    const outer = panel.closest<HTMLElement>('.scroller')!
    const head = panel.querySelector<HTMLElement>('.about-face')!
    const bio = panel.querySelector<HTMLElement>('h1')!
    const jobs = Array.from(panel.querySelectorAll<HTMLElement>('.exp__item span'))
    const skills = panel.querySelector<HTMLElement>('.stack')!
    const intro = panel.querySelector<HTMLElement>('.pill--scroll')!
    let small = false,
      threshold = 0,
      initialTop = 0,
      pinnedTop = 0
    function update() {
      // Start above the introduction, then ease into a fixed position between the columns.
      const progress = Math.min(1, outer.scrollTop / 340)
      const y = initialTop + (pinnedTop - initialTop) * progress * (2 - progress)
      panel.style.setProperty('--fts', y + 'px')
      const face = head.getBoundingClientRect()
      const center = face.top + face.height * 0.5
      const r = face.width * 0.83
      const rows = jobs.map((item) => {
        const rect = item.getBoundingClientRect()
        return rect.top + rect.height * 0.5 - center
      })
      const bioDist = bio.getBoundingClientRect().top - face.bottom
      const dock = skills.getBoundingClientRect()
      const dockDist = Math.abs(dock.top + dock.height / 2 - center)
      const clearing = Math.max(0, Math.min(1, (dockDist - 60) / 118))
      jobs.forEach((span, i) => {
        const fromLeft = span.closest('.exp__col--l') !== null
        const delta = Math.sqrt(Math.max(0, r * r - rows[i] * rows[i]))
        const push = Math.max(
          0,
          Math.min(delta, small ? Math.min(77, outer.clientWidth * 0.5 - 96) : 155) - (small ? 0 : 6),
        )
        span.style.setProperty('--push', (fromLeft ? -push : push) + 'px')
        span.parentElement?.classList.toggle('is-in', rows[i] < outer.clientHeight * 0.5)
      })
      const fading = Math.max(0, Math.min(1, (bioDist + 9) / 42))
      bio.style.opacity = String(fading)
      intro.style.opacity = String(fading)
      intro.style.pointerEvents = fading < 0.6 ? 'none' : 'auto'
      skills.style.setProperty('--split', small ? '0px' : Math.round((1 - clearing) * 185) + 'px')
      head.style.setProperty('--dock', String(small ? clearing : 1))
      head.classList.toggle('show-photo', outer.scrollTop > threshold)
    }
    function measure() {
      const header = outer.querySelector('header')!.offsetHeight
      const height = outer.clientHeight - header
      small = window.innerWidth <= 760
      const gap = small ? 32 : 42
      const total = head.offsetHeight + gap + bio.offsetHeight
      const start = Math.max(12, Math.round((height - total) / 2) - 34)
      const region = Math.max(height, start + total + 86)
      const sticky = Math.round((outer.clientHeight - head.offsetHeight) / 2)
      panel.style.setProperty('--ft', start + 'px')
      initialTop = header + start
      pinnedTop = sticky
      panel.style.setProperty('--vh', region + 'px')
      panel.style.setProperty('--expgap', region - start - total + (small ? 90 : 140) + 'px')
      scrollPoint.current = region + (small ? 90 : 140) - 34
      threshold = panel.offsetHeight + header - sticky - head.offsetHeight - 105
      update()
    }
    const ro = new ResizeObserver(measure)
    ro.observe(outer)
    ro.observe(bio)
    measure()
    outer.addEventListener('scroll', update, { passive: true })
    return () => {
      ro.disconnect()
      outer.removeEventListener('scroll', update)
    }
  }, [lang])
  return (
    <main>
      <div className="about-flow" ref={flow}>
        <Avatar about />
        <h1 className="about-hero__text reveal">
          {zh
            ? '你好，我是郝佳杰，一名专注于具身智能与智能硬件的技术产品经理。我设计机器人平台，也做能把一笔一画传到远方的手写设备。我喜欢观察人们第一次拿起原型时，会怎么用它。'
            : 'Hello, my name is Jiajie. I’m a product manager working in robotics and smart hardware. I love watching what people do the first time they pick up a prototype.'}
        </h1>
        <button
          type="button"
          className="pill pill--dark pill--scroll"
          onClick={() => scrollToY(scrollPoint.current)}
        >
          {zh ? '往下看' : 'Scroll'}
          <Down />
        </button>
        <section className="exp">
          <h2 className="section-label">{zh ? '我的经历' : 'My experience'}</h2>
          <div className="exp__list">
            {[0, 1].map((col) => (
              <ul key={col} className={'exp__col exp__col--' + (col ? 'r' : 'l')}>
                {experience
                  .filter((_, i) => i % 2 === col)
                  .map(([cn, at, en, where]) => (
                    <li key={cn} className="exp__item">
                      <span>{zh ? cn : en}</span>
                      <span>@ {zh ? at : where}</span>
                    </li>
                  ))}
              </ul>
            ))}
          </div>
        </section>
        <section className="skills">
          <h2 className="section-label">{zh ? '常用工具与技术' : 'My tools'}</h2>
          <ul className="stack">
            {stack.map(([id, label]) => (
              <li key={id} title={label}>
                <img src={'/icons/' + id + '.svg'} alt={label} />
              </li>
            ))}
          </ul>
        </section>
      </div>
      <section className="resume">
        <a className="file" href={'/files/jiajie-' + lang + '.pdf'} target="_blank" rel="noreferrer">
          <span className="file__icon">
            <img src="/images/file-pdf.svg" alt="PDF" />
          </span>
          <span className="file__label">{zh ? '查看我的简历' : 'View my resume'}</span>
        </a>
      </section>
    </main>
  )
}
