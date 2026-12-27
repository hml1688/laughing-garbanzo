import { Fragment, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { projectsFor, type Language } from '../content'
import { projectoProject } from '../projecto/project'
import { External } from './Marks'
import { WorkCard } from './Works'
import { scrollToY } from './scroll'
import { paths } from './routes'
import './case.css'

type Outline = { intro: string; headings: [string, string, string] }

const outlines: Record<string, Record<Language, Outline>> = {
  projecto: {
    zh: {
      intro: projectoProject.summaryCn,
      headings: ['指的是哪一页、哪件样品？', '把答案投到手指旁边', '连续使用暴露了定位偏差'],
    },
    en: {
      intro: projectoProject.summary,
      headings: [
        'Which page or sample?',
        'Projecting an answer beside the object',
        'Drift over longer sessions',
      ],
    },
  },
  bevolution: {
    zh: {
      intro: 'Bevolution 带初学者从接入机械臂开始，采集动作数据、训练模型，再到仿真环境中验证动作。',
      headings: ['连接在哪一步中断了？', '把命令变成分步操作', '从八个操作节点到三步连接'],
    },
    en: {
      intro:
        'Bevolution guides first-time users from connecting a robot arm to recording demonstrations, training a model and testing its movements in simulation.',
      headings: [
        'Where did setup go wrong?',
        'Turning commands into guided actions',
        'From eight actions to three',
      ],
    },
  },
  bondnote: {
    zh: {
      intro: 'BondNote 让相隔两地的人共用一张手写画布。家人可以实时看着字迹浮现，也可以晚些时候再回放。',
      headings: ['两个人很难同时有空', '只传笔尖走过的坐标', '让弱网下的笔迹更流畅'],
    },
    en: {
      intro:
        'BondNote gives two people in different places a shared space for handwriting. They can watch a note take shape in real time or replay it later.',
      headings: ['Finding time for a call', 'Sending the path of a pen', 'Smoother strokes on slow networks'],
    },
  },
  bandroid: {
    zh: {
      intro: 'Bandroid 让操作员在同一张地图上安排巡检路线、分配机器人，跟踪每台设备的进度并处理异常。',
      headings: ['任务、点位和设备分散在各处', '从地图开始安排巡检', '把原型与研发逐项对齐'],
    },
    en: {
      intro:
        'Bandroid gives operators a map for planning routes, assigning robots to inspection points, tracking progress and handling exceptions.',
      headings: ['Matching routes to robots', 'Starting with the map', 'Defining the scope with engineers'],
    },
  },
  pomodozone: {
    zh: {
      intro: 'PomodoZone 是为学习场景设计的桌面计时器。把手机放到指定位置就能开始计时，抬眼就能看到剩余进度。',
      headings: ['启动计时器时看见了通知', '让桌面感知手机的位置', '两轮测试后的使用反馈'],
    },
    en: {
      intro:
        'PomodoZone is a desk timer for study sessions. Putting your phone down starts the clock, and lights show your progress at a glance.',
      headings: [
        'Notifications before a session',
        'Sensing the phone on the desk',
        'Feedback after two rounds of testing',
      ],
    },
  },
  greenrhythm: {
    zh: {
      intro: 'GreenRhythm 把定时提醒和土壤湿度检测结合起来，帮助刚开始养植物的人判断这一次是否需要浇水。',
      headings: ['日历看不到土壤的变化', '先提醒，再检查湿度', '两周试运行中的调整'],
    },
    en: {
      intro:
        'GreenRhythm pairs scheduled reminders with a soil moisture check so new plant owners can decide whether to water on a given day.',
      headings: ['The limits of a calendar', 'A reminder, then a moisture check', 'Two weeks of fine-tuning'],
    },
  },
}

function projectoDetails(zh: boolean) {
  return {
    role: zh ? projectoProject.roleCn : projectoProject.role,
    dates: projectoProject.year,
    tech: zh ? '计算机视觉 / 投影 / 机械臂' : 'Computer vision / Projection / Robotics',
    question: zh
      ? 'AI 如何看见真实桌面，并把反馈放回物体旁边？'
      : 'How can AI respond beside the object you point to?',
    context: zh
      ? '阅读纸质资料、比较样品或整理手写笔记时，人们经常在桌面和电脑之间切换。离开现场后，一句“这里需要改”很难再对应到具体的位置。'
      : 'Reading a paper, comparing samples and filing handwritten notes all involve switching between a desk and a screen. Once you leave the desk, a comment like “change this” loses its reference.',
    decision: zh
      ? '摄像头识别手势和桌面物体，系统把画面坐标换算成投影位置。例如，用手圈出段落后，解释会出现在文字旁边，问题还可以存为复习提醒。'
      : 'The camera detects gestures and objects. The system maps their positions to the projector. For example, circle a paragraph and a short explanation appears beside it, with the option to save a review reminder.',
    result: zh
      ? '8 次情境访谈和 16 次任务走查留下了 28 条异常记录。长时间运行后，投影位置会轻微漂移，下一版计划采用重心更低的台灯式底座。'
      : 'Eight interviews and 16 task walkthroughs produced 28 failure notes. Slight projection drift over long sessions informed the plan for a lamp-like base with a lower center of gravity.',
  }
}

// Keep the document in the same scroll flow as the header and related projects.
// Only the part underneath the browser toolbar moves while the frame is pinned.
function useChapters(id: string, lang: Language) {
  const track = useRef<HTMLDivElement>(null)
  const anchors = useRef<number[]>([])
  const [active, setActive] = useState(0)

  useLayoutEffect(() => {
    const rail = track.current!
    const outer = rail.closest<HTMLElement>('.scroller')!
    const frame = rail.querySelector<HTMLElement>('.browser')!
    const body = rail.querySelector<HTMLElement>('.browser__body')!
    const doc = body.querySelector<HTMLElement>('.doc')!
    const sections = Array.from(doc.querySelectorAll<HTMLElement>('section'))
    let origin = 0
    let travel = 0

    function sync() {
      const y = outer.scrollTop
      body.scrollTop = Math.min(travel, Math.max(0, y - origin))
      const index = anchors.current.reduce((current, anchor, i) => (y >= anchor - 2 ? i : current), 0)
      setActive(index)
    }

    function measure() {
      const stickyTop = parseFloat(getComputedStyle(frame).top)
      origin = rail.offsetTop - stickyTop
      if (rail.offsetParent === rail.parentElement) origin += rail.parentElement!.offsetTop
      // The desktop browser can be taller than the visible card on wide screens.
      // Leave enough room to expose the last row before the chrome scrolls away.
      const overflow = Math.max(0, frame.offsetHeight + stickyTop - outer.clientHeight)
      doc.style.setProperty('--case-overflow', overflow + 'px')
      doc.style.setProperty('--case-body-height', body.clientHeight + 'px')
      travel = Math.max(0, doc.offsetHeight - body.clientHeight)
      rail.style.height = frame.offsetHeight + travel + 'px'

      // Short cases have no extra media between rows. Preserve distinct stops
      // for the final chapters even when several fit in the last viewport.
      const separation = Math.min(110, travel / sections.length)
      const inset = sections[0].offsetTop
      anchors.current = sections.map((section, i) => {
        const latest = travel - (sections.length - 1 - i) * separation
        return origin + Math.min(section.offsetTop - inset, latest)
      })
      sync()
    }
    let pending = 0
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(pending)
      pending = requestAnimationFrame(measure)
    })
    observer.observe(body)
    observer.observe(doc)
    observer.observe(outer)
    outer.addEventListener('scroll', sync, { passive: true })
    measure()
    return () => {
      observer.disconnect()
      cancelAnimationFrame(pending)
      outer.removeEventListener('scroll', sync)
    }
  }, [id, lang])

  function jump(i: number) {
    if (anchors.current[i] !== undefined) scrollToY(anchors.current[i])
  }

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const tabs = event.currentTarget.querySelectorAll('button')
    const index = Array.from(tabs).indexOf(event.target as HTMLButtonElement)
    const next = (
      {
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      } as Record<string, number>
    )[event.key]
    if (next === undefined) return
    event.preventDefault()
    tabs[next].focus({ preventScroll: true })
    jump(next)
  }
  return { track, active, jump, onKey }
}

type CaseProps = { lang: Language; id: string; onDemo: () => void }

export function Case({ lang, id, onDemo }: CaseProps) {
  const zh = lang === 'zh'
  const projects = projectsFor(lang)
  const index = projects.findIndex((p) => p.id === id)
  const item = projects[index]
  const demo = item.layout === 'projecto'
  const info = demo ? projectoDetails(zh) : item
  const { intro, headings } = outlines[id][lang]
  const paragraphs = [info.context, info.decision, info.result]
  const tabs = zh
    ? ['项目概览', '设计挑战', '设计过程', '项目结果']
    : ['Overview', 'Challenges', 'What I did', 'Outcome']
  const { track, active, jump, onKey } = useChapters(id, lang)
  const title = (i: number) => (
    <div className="doc__title">
      <span className="tag">
        <small>{i + 1}</small>
        {tabs[i]}
      </span>
      {i === 0 ? <h2>{info.question}</h2> : <h3>{headings[i - 1]}</h3>}
    </div>
  )
  const back = (
    <svg viewBox="0 0 13 13" aria-hidden="true">
      <path
        fill="currentColor"
        d="M6.78.22a.75.75 0 0 1 0 1.06L2.58 5.4h9.67a.75.75 0 0 1 0 1.5H2.59l4.18 4.09a.75.75 0 1 1-1.05 1.07L.23 6.69a.75.75 0 0 1 0-1.07L5.72.22a.75.75 0 0 1 1.06 0Z"
      />
    </svg>
  )
  return (
    <main>
      <div className="project-head reveal">
        <h1>{item.name}</h1>
        {demo ? (
          <button type="button" className="pill pill--dark" onClick={onDemo}>
            {zh ? '打开交互案例' : 'Open interactive case'}
            <External />
          </button>
        ) : (
          <span className="pill pill--dark is-static">{zh ? '产品原型' : 'Prototype'}</span>
        )}
      </div>

      <div ref={track} className="browser-track reveal">
        <div className="browser">
          <div className="chrome">
            <div
              className="chrome__tabs"
              role="tablist"
              aria-label={zh ? '案例章节' : 'Case study sections'}
              onKeyDown={onKey}
            >
              <img className="chrome__lights" src="/images/traffic.svg" alt="" />
              {tabs.map((name, i) => (
                <button
                  type="button"
                  key={i}
                  id={'chapter-' + i}
                  role="tab"
                  aria-label={name}
                  className={'tab' + (i === active ? ' is-active' : '')}
                  aria-controls={'section-' + i}
                  aria-selected={i === active}
                  tabIndex={i === active ? 0 : -1}
                  title={name}
                  onClick={() => jump(i)}
                >
                  <img src={'/icons/' + id + '.svg'} alt="" />
                  <span>{name}</span>
                </button>
              ))}
            </div>
            <div className="chrome__bar">
              <div className="chrome__nav">
                {active ? (
                  <button
                    type="button"
                    onClick={() => jump(active - 1)}
                    aria-label={zh ? '上一节' : 'Previous section'}
                  >
                    {back}
                  </button>
                ) : (
                  <a href={paths.works} aria-label={zh ? '返回作品' : 'Back to works'}>
                    {back}
                  </a>
                )}
                <button
                  type="button"
                  disabled={active === tabs.length - 1}
                  onClick={() => jump(active + 1)}
                  aria-label={zh ? '下一节' : 'Next section'}
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 13 13"
                    className={active === tabs.length - 1 ? 'is-off' : ''}
                  >
                    <path
                      fill="currentColor"
                      d="M6.22.22a.75.75 0 0 0 0 1.06l4.2 4.12H.75a.75.75 0 1 0 0 1.5h9.66l-4.18 4.09a.75.75 0 1 0 1.05 1.07l5.5-5.37a.75.75 0 0 0 0-1.07L7.28.22a.75.75 0 0 0-1.06 0Z"
                    />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => jump(0)}
                  aria-label={zh ? '返回概览' : 'Return to overview'}
                >
                  <svg aria-hidden="true" viewBox="0 0 14 13">
                    <path
                      fill="currentColor"
                      d="M1.5 6.5a5 5 0 0 1 8.78-3.28L8 5.5h5.5V0l-2.16 2.16A6.5 6.5 0 1 0 12.35 9.33a.75.75 0 0 0-1.35-.66A5 5 0 0 1 1.5 6.5Z"
                    />
                  </svg>
                </button>
              </div>
              <div className="chrome__url">
                <svg aria-hidden="true" viewBox="0 0 8 11">
                  <path
                    fill="currentColor"
                    fillRule="evenodd"
                    d="M4 0a2.5 2.5 0 0 0-2.5 2.5v1H1a1 1 0 0 0-1 1v5a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-5a1 1 0 0 0-1-1h-.5v-1A2.5 2.5 0 0 0 4 0Zm1.5 3.5v-1a1.5 1.5 0 1 0-3 0v1h3Z"
                  />
                </svg>
                {zh ? tabs[active] : 'Project ' + tabs[active]}
              </div>
              <svg aria-hidden="true" className="chrome__menu" viewBox="0 0 3 13">
                <circle cx="1.5" cy="1.5" r="1.5" fill="#606367" />
                <circle cx="1.5" cy="6.5" r="1.5" fill="#606367" />
                <circle cx="1.5" cy="11.5" r="1.5" fill="#606367" />
              </svg>
            </div>
          </div>

          <div
            className="browser__body"
            role="region"
            aria-label={item.name + (zh ? ' 项目案例' : ' case study')}
          >
            <article className="doc">
              <section className="doc__intro" id="section-0" role="tabpanel" aria-labelledby="chapter-0">
                {title(0)}
                <p>{intro}</p>
                <ul className="meta">
                  <li>
                    <span>{zh ? '角色' : 'Role'}</span>
                    {info.role}
                  </li>
                  <li>
                    <span>{zh ? '时间' : 'Dates'}</span>
                    {info.dates}
                  </li>
                  <li>
                    <span>{zh ? '技术' : 'Tools'}</span>
                    {info.tech}
                  </li>
                </ul>
              </section>
              <div className="media">
                <figure className="full">
                  <img src={'/projects/' + id + '.webp'} alt={item.category} />
                  {item.layout === 'standard' && item.concept && (
                    <figcaption>{zh ? 'AI 生成的项目概念图' : 'AI-generated concept image'}</figcaption>
                  )}
                </figure>
              </div>
              {paragraphs.map((paragraph, i) => (
                <Fragment key={i}>
                  <section
                    className="doc__row"
                    id={'section-' + (i + 1)}
                    role="tabpanel"
                    aria-labelledby={'chapter-' + (i + 1)}
                  >
                    {title(i + 1)}
                    <div className="doc__copy">
                      <p>{paragraph}</p>
                    </div>
                  </section>
                  {demo && i === 0 && (
                    <div className="media">
                      <figure className="full">
                        <img
                          loading="lazy"
                          src="/projects/projecto/images/interaction-annotation.png"
                          alt={zh ? '纸面标注和投影反馈' : 'Projected feedback on a printed page'}
                        />
                      </figure>
                    </div>
                  )}
                  {demo && i === 1 && (
                    <div className="media">
                      <div className="media__row">
                        <figure className="half">
                          <img
                            loading="lazy"
                            src="/projects/projecto/process/images/process-build-01.jpg"
                            alt={zh ? '原型整机装配' : 'Prototype assembly'}
                          />
                        </figure>
                        <figure className="half">
                          <img
                            loading="lazy"
                            src="/projects/projecto/process/images/process-build-02.jpg"
                            alt={zh ? '摄像头与投影头' : 'Camera and projection module'}
                          />
                        </figure>
                      </div>
                      <figure className="full">
                        <img
                          loading="lazy"
                          src="/projects/projecto/process/images/process-calibration-01.jpg"
                          alt={zh ? '识别界面调试' : 'Testing gesture recognition'}
                        />
                      </figure>
                    </div>
                  )}
                </Fragment>
              ))}
            </article>
          </div>
        </div>
      </div>

      <section className="window" aria-label={zh ? '更多作品' : 'More works'}>
        <div className="window__bar">
          <img src="/images/traffic.svg" alt="" />
          {zh ? '更多作品' : 'More works'}
        </div>
        <div className="window__frame">
          {[1, 2, 3].map((offset) => (
            <WorkCard key={offset} item={projects[(index + offset) % projects.length]} />
          ))}
        </div>
      </section>
    </main>
  )
}
