import { bindMotion } from './pool/roomMotion'
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { ArrowRightIcon } from '@phosphor-icons/react/dist/csr/ArrowRight'
import { ArrowUpRightIcon } from '@phosphor-icons/react/dist/csr/ArrowUpRight'
import { CalendarBlankIcon } from '@phosphor-icons/react/dist/csr/CalendarBlank'
import { DeviceMobileIcon } from '@phosphor-icons/react/dist/csr/DeviceMobile'
import { LightbulbIcon } from '@phosphor-icons/react/dist/csr/Lightbulb'
import { MapPinIcon } from '@phosphor-icons/react/dist/csr/MapPin'
import { QuestionIcon } from '@phosphor-icons/react/dist/csr/Question'
import { UserIcon } from '@phosphor-icons/react/dist/csr/User'
import { WrenchIcon } from '@phosphor-icons/react/dist/csr/Wrench'
import { projectsFor, type Language } from '../content'
import { projectoProject } from '../projecto/project'
import './case.css'

type Props = {
  id: string
  lang: Language
  go: (id: string) => void
  openStudy: () => void
}

type Caption = [zh: string, en: string]
type Detail = {
  platform: Caption
  solution: Caption
  process: Caption
  outcome: Caption
  stats: [value: string, unit: string, zh: string, en: string][]
}

const details: Record<string, Detail> = {
  projecto: {
    platform: ['桌面投影装置', 'Desktop projection'],
    solution: [
      '让机械臂把解释和提示投到手指指向的地方。',
      'An arm projects the answer right where you point.',
    ],
    process: ['圈出一段话，解释就出现在纸上', 'Circle a passage to see an explanation on the page'],
    outcome: ['投影偏了，指的还是同一处吗？', 'When a projection drifts, what is it pointing at?'],
    stats: [
      ['8', '', '情境访谈', 'Interviews'],
      ['16', '', '任务走查', 'Walkthroughs'],
      ['28', '', '异常记录', 'Failure cases'],
    ],
  },
  bevolution: {
    platform: ['机械臂学习平台', 'Robot learning'],
    solution: [
      '把终端命令变成分步按钮，随时显示连接状态。',
      'Guided controls show whether the arm is connected at each step.',
    ],
    process: ['连接成功之后，怎么让机械臂学会动作？', 'From a connected arm to a learned motion'],
    outcome: ['从八个操作节点到三步连接', 'From eight actions to three steps'],
    stats: [
      ['3', '', '连接步骤', 'Setup steps'],
      ['6', '', '设计模块', 'Modules'],
      ['30', '+', '功能', 'Features'],
    ],
  },
  bondnote: {
    platform: ['双端触控设备', 'Paired touchscreens'],
    solution: [
      '两块手写屏同步笔画，没赶上的人可以稍后回放。',
      'Two screens share each stroke, live or on replay.',
    ],
    process: ['把落笔的节奏也传过去', 'Keeping the rhythm of handwriting'],
    outcome: ['笔画传得更轻，提醒也更柔和', 'Less data and a gentler light'],
    stats: [
      ['10', '+', '访谈', 'Interviews'],
      ['2', '', '互联设备', 'Devices'],
      ['≈90', '%', '传输量减少', 'Less data'],
    ],
  },
  bandroid: {
    platform: ['机器人巡检平台', 'Fleet management'],
    solution: [
      '在同一张地图上安排路线、分派任务、处理异常。',
      'One map for planning routes, assigning robots and handling incidents.',
    ],
    process: ['从一个巡检点开始安排任务', 'Start with an inspection point'],
    outcome: ['让任务、设备与远控接得起来', 'Connecting tasks, devices and remote control'],
    stats: [
      ['8', '+', '模块', 'Modules'],
      ['60', '+', '原型页面', 'Screens'],
    ],
  },
  pomodozone: {
    platform: ['桌面计时器', 'Desktop timer'],
    solution: ['把手机放上计时器，专注计时就开始了。', 'Put the phone down on the timer to start a session.'],
    process: ['不用点亮手机，也能看见进度', 'See the time left without waking the phone'],
    outcome: ['两轮测试后，反馈更自然了', 'Refining feedback over two rounds of testing'],
    stats: [
      ['2', '', '测试轮次', 'Rounds'],
      ['54', '', '测试人次', 'Test sessions'],
      ['83', '%', '更易专注', 'Easier focus'],
    ],
  },
  greenrhythm: {
    platform: ['物联网设备', 'IoT device'],
    solution: [
      '按设定的周期提醒浇水，再用土壤湿度判断是否需要。',
      'A scheduled reminder checks moisture before you water.',
    ],
    process: ['让灯光显示土壤的状态', 'Showing soil moisture with light'],
    outcome: ['浇过水后，提醒要及时复位', 'Resetting the reminder after watering'],
    stats: [
      ['3', '', '操作步骤', 'Steps'],
      ['2', '', '试运行周数', 'Weeks on trial'],
    ],
  },
}

const projection = {
  zh: {
    question: 'AI 怎么知道我指着桌上的哪一处？',
    context:
      '读纸质资料时，手指已经停在想问的那一行。拿起手机、拍照、打字，又要把位置描述一遍。我想让这个手势本身就能发起提问。',
    decision:
      '摄像头识别纸面、物体和手势，系统把画面里的位置换算成桌面上的投影坐标。我为第一版选了三件具体的事。读纸时，解释贴在圈出的段落旁边。找东西时，光落到目标物附近。整理笔记时，手写内容和口述判断连同位置一起存下来。',
    result:
      '走查中记录的 28 个异常涉及标定漂移、误识别、投影遮挡、语音歧义，以及隐私和安全问题。长时间运行后，投影会轻微偏移。下一版计划降低底座重心，让装置像台灯一样稳，同时让人随时看得见摄像头状态和暂停键。',
  },
  en: {
    question: 'How can AI tell what I’m pointing at on a desk?',
    context:
      'My finger is already on the line I want to ask about. Taking a photo and typing a question means describing the same spot again. I wanted the gesture itself to start the conversation.',
    decision:
      'A camera detects paper, objects and gestures. The system maps those positions to projection coordinates on the desk. I picked three tasks for the first prototype. An explanation appears beside a circled passage. A light points to a missing object. Handwritten notes stay attached to their location and the spoken comment that went with them.',
    result:
      'The 28 failure cases included calibration drift, misidentification, blocked projections, ambiguous commands, and privacy and safety concerns. After long sessions the projection shifted slightly. Plans for the next version include a low, lamp-like base, a visible camera indicator and a pause control.',
  },
}

const media = '/projects/projecto/'
const localeIndex = { zh: 0, en: 1 } as const

function ProjectStudy({ lang, openStudy }: Pick<Props, 'lang' | 'openStudy'>) {
  const zh = lang === 'zh'
  return (
    <>
      <figure className="reader-figure">
        <img
          src={media + 'images/interaction-annotation.png'}
          width="2418"
          height="834"
          loading="lazy"
          alt={
            zh
              ? '手指圈出纸面内容，投影沿着选区显示注解'
              : 'A finger selects a region on paper and the projection adds an annotation'
          }
        />
      </figure>
      <section className="reader-section">
        <h2>{zh ? '让摄像头和投影对准同一个点' : 'Aligning camera and projector'}</h2>
        <p>
          {zh
            ? '我改装了投影模组和连接件，试了不同的安装角度和固定方式。联调时，我先看摄像头能否认出手势，再看机械臂移动后，投影是否还落在预期的位置。'
            : 'I modified the projector mount and tested different angles and fastenings. During calibration, I checked that the camera recognised the gesture and that the projection still landed where I expected after the arm moved.'}
        </p>
        <button type="button" className="study-link" onClick={openStudy}>
          {zh ? '查看完整案例，操作三维机械臂' : 'Explore the full case and try the 3D arm'}
          <ArrowUpRightIcon weight="bold" aria-hidden="true" />
        </button>
      </section>
      <figure className="reader-figure">
        <video
          src={media + 'process/videos/process-real-01.mp4'}
          poster={media + 'process/posters/process-real-01.jpg'}
          controls
          playsInline
          muted
          preload="none"
          width="1280"
          height="720"
          aria-label={zh ? '桌面投影原型实测' : 'Testing the desktop projection prototype'}
        />
      </figure>
    </>
  )
}

function useReader(id: string) {
  const room = useRef<HTMLDivElement>(null)
  const stops = useRef<number[]>([])
  const [current, setCurrent] = useState(0)

  useLayoutEffect(() => {
    const root = room.current!
    const story = root.querySelector('article')!
    const anchors = Array.from(root.querySelectorAll<HTMLElement>('[data-chapter]'))
    const rail = root.querySelector<HTMLElement>('.reader-nav')!
    const topBlur = root.querySelector<HTMLElement>('.reader-edge.top')!
    const bottomBlur = root.querySelector<HTMLElement>('.reader-edge.bottom')!
    root.scrollTop = 0
    const release = bindMotion(root)

    const update = () => {
      const y = Math.max(0, root.scrollTop)
      root.classList.toggle('scrolled', y > 24)
      const distance = Math.max(0, root.scrollHeight - root.clientHeight - y)
      const positions = stops.current
      let index = 0
      while (y > 0 && index + 1 < positions.length && y + 1 >= positions[index + 1]) index++
      setCurrent(index)
      const span = positions[index + 1] - positions[index]
      const fraction = span > 0 ? (y - positions[index]) / span : 0
      rail.style.setProperty('--progress', String((index + fraction) / (positions.length - 1)))
      topBlur.style.opacity = String(Math.min(1, y / 70))
      bottomBlur.style.opacity = String(Math.min(1, y / 70, distance / 70))
    }

    const measure = () => {
      const max = root.scrollHeight - root.clientHeight
      const frame = root.getBoundingClientRect()
      const scale = frame.height / root.clientHeight || 1
      rail.hidden = max <= 0
      const inset = Math.min(120, root.clientHeight * 0.15)
      // Short case studies may fit several sections in the final viewport.
      // Reserve distinct scroll positions for those stops as well.
      const step = Math.min(root.clientHeight * 0.17, max / anchors.length)
      const points = anchors.map(
        (node) => (node.getBoundingClientRect().top - frame.top) / scale + root.scrollTop - inset,
      )
      let limit = max
      for (let i = points.length - 1; i > 0; i--) {
        points[i] = Math.min(limit, points[i])
        limit = points[i] - step
      }
      points[0] = 0
      stops.current = points
      update()
    }
    const resize = new ResizeObserver(measure)
    resize.observe(root)
    resize.observe(story)
    measure()
    root.addEventListener('scroll', update, { passive: true })
    return () => {
      release()
      resize.disconnect()
      root.removeEventListener('scroll', update)
    }
  }, [id])

  function jump(index: number) {
    room.current?.scrollTo({
      top: stops.current[index],
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }

  return { room, current, jump }
}

export default function CasePage({ id, lang, go, openStudy }: Props) {
  const { room, current, jump } = useReader(id)
  const works = projectsFor(lang)
  const index = works.findIndex((item) => item.id === id)
  const item = works[index]
  const next = works[(index + 1) % works.length]
  const zh = lang === 'zh'
  const copy = details[id]
  const local = localeIndex[lang]
  const isStudy = item.layout === 'projecto'
  const story = isStudy ? projection[lang] : item
  const role = isStudy ? (zh ? projectoProject.roleCn : projectoProject.role) : item.role
  const dates = isStudy ? projectoProject.year : item.dates
  const tools = isStudy
    ? zh
      ? ['投影', '视觉', '语音', '机械臂']
      : ['Projection', 'Vision', 'Speech', 'Robotics']
    : item.tech.split(' / ')
  const fields = [
    [UserIcon, zh ? '角色' : 'Role', role],
    [CalendarBlankIcon, zh ? '时间' : 'Timeline', dates],
    [DeviceMobileIcon, zh ? '平台' : 'Platform', copy.platform[local]],
    [
      WrenchIcon,
      zh ? '工具' : 'Tools',
      <ul className="cm-tools">
        {tools.map((tool) => (
          <li key={tool}>{tool}</li>
        ))}
      </ul>,
    ],
  ] as const
  const chapters = zh
    ? ['项目概览', '问题与方案', '设计过程', '项目结果']
    : ['Overview', 'Approach', 'Process', 'Outcome']
  const cover = '/projects/' + id + '.webp'
  const callToAction = zh ? '打开 ProjecTo 完整互动案例' : 'Open the full interactive ProjecTo case study'

  return (
    <div ref={room} className="room shown case-reader" role="region" aria-label={item.name} tabIndex={0}>
      <div className="reader-measure">
        <article key={id} className="story reader-story">
          <header className="case-head" data-chapter>
            <section className="case-hero" aria-label={item.name}>
              {isStudy ? (
                <button
                  className="case-media"
                  onClick={openStudy}
                  type="button"
                  aria-label={callToAction}
                  title={callToAction}
                >
                  <video
                    src={media + 'videos/v5_s.mp4'}
                    poster={cover}
                    playsInline
                    muted
                    loop
                    autoPlay={!matchMedia('(prefers-reduced-motion: reduce)').matches}
                  />
                </button>
              ) : (
                <div className="case-media">
                  <img
                    src={cover}
                    fetchPriority="high"
                    alt={item.name + (zh ? ' 项目概念图' : ' concept image')}
                  />
                </div>
              )}
            </section>
            <div className="case-title">
              <img className="case-icon" src={'/icons/' + id + '.webp'} alt="" />
              <div className="case-name">
                <h1 className="ptitle">
                  <span>{item.name}</span>
                </h1>
                <p className="pline">{item.category}</p>
              </div>
            </div>
            <dl className="case-meta" data-chapter>
              {fields.map(([Icon, label, value]) => (
                <div key={label} className="cm">
                  <dt>
                    <i aria-hidden="true">
                      <Icon weight="bold" />
                    </i>
                    {label}
                  </dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <div className="case-ps">
              <section className="case-card prob">
                <h2 className="k">
                  <i aria-hidden="true">
                    <QuestionIcon weight="bold" />
                  </i>
                  {zh ? '问题' : 'Problem'}
                </h2>
                <p className="big">{story.question}</p>
              </section>
              <section className="case-card sol">
                <h2 className="k">
                  <i aria-hidden="true">
                    <LightbulbIcon weight="bold" />
                  </i>
                  {zh ? '方案' : 'Solution'}
                </h2>
                <p className="big">{copy.solution[local]}</p>
              </section>
            </div>
            <div className="case-sumrow">
              <p className="case-sum">{story.context}</p>
              <div className="case-stats">
                {copy.stats.map(([n, unit, cn, en]) => (
                  <div key={en}>
                    <b>
                      {n}
                      {unit && <i>{unit}</i>}
                    </b>
                    <span>{zh ? cn : en}</span>
                  </div>
                ))}
              </div>
            </div>
          </header>
          <section className="reader-section" data-chapter>
            <h2>{copy.process[local]}</h2>
            <p>{story.decision}</p>
          </section>
          {isStudy && <ProjectStudy lang={lang} openStudy={openStudy} />}
          <section className="reader-section" data-chapter>
            <h2>{copy.outcome[local]}</h2>
            <p>{story.result}</p>
            {isStudy ? (
              <button className="study-link" onClick={openStudy} type="button">
                {callToAction}
                <ArrowUpRightIcon weight="bold" aria-hidden="true" />
              </button>
            ) : (
              item.concept && (
                <small>
                  {zh ? '封面为 AI 生成的项目概念图。' : 'The cover is an AI-generated concept image.'}
                </small>
              )
            )}
          </section>
          <button className="next case-next" type="button" onClick={() => go(next.id)}>
            <span>
              <span className="k">{zh ? '下一个项目' : 'Next project'}</span>
              <b>{next.name}</b>
            </span>
            <img src={'/icons/' + next.id + '.webp'} alt="" />
            <i aria-hidden="true">
              <ArrowRightIcon weight="bold" />
            </i>
          </button>
        </article>
      </div>
      <div className="reader-edge top" aria-hidden="true" />
      <div className="reader-edge bottom" aria-hidden="true" />
      <nav
        className="reader-nav"
        aria-label={zh ? '项目目录' : 'Project contents'}
        style={{ '--stop': current } as CSSProperties}
      >
        <MapPinIcon weight="fill" size={18} aria-hidden="true" />
        {chapters.map((label, i) => (
          <button
            key={label}
            type="button"
            aria-current={i === current ? 'location' : undefined}
            onClick={() => jump(i)}
          >
            {label}
          </button>
        ))}
      </nav>
    </div>
  )
}
