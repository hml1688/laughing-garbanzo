import { useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import { ArrowLeftIcon } from '@phosphor-icons/react/dist/csr/ArrowLeft'
import { ArrowRightIcon } from '@phosphor-icons/react/dist/csr/ArrowRight'
import { FileIcon } from '@phosphor-icons/react/dist/csr/File'
import { projectsFor, site, type Language } from '../content'
import { projectoProject } from '../projecto/project'
import './papers.css'

export const noteIds = ['note0', 'note1', 'note2', 'note3'] as const
type NoteId = (typeof noteIds)[number]
export type PageId = 'resume' | 'about' | NoteId | (string & {})
type PageProps = { id: PageId; lang: Language }
type ReaderProps = PageProps & {
  onClose: () => void
  onRead: (id: PageId) => void
  onDemo: () => void
}
type Story = {
  title: string
  intro: string[]
  subtitle: string
  body: string[]
  reflection: string
  closing: string
}
type Note = { project: string } & Record<Language, Story>

const notes: Record<NoteId, Note> = {
  note0: {
    project: 'bondnote',
    zh: {
      title: '写到一半，停了一下',
      intro: [
        '把一句话发给家人，对方收到的是写完的那一刻。我想过，如果能把写字的过程一起寄过去，会怎么样？',
        '做 BondNote 时，我和十多个人聊过远距离联系。发消息很方便，可有些情绪很难用几个字表达。视频能看见彼此，又得刚好两个人都有空。',
        '我做了一对手写设备。你在这边落笔，那边就跟着出现一笔。如果对方没在桌前，回来还能把这句话从头看一遍。',
      ],
      subtitle: '只传笔尖走过的路',
      body: [
        '要让两块屏幕上的笔迹几乎同时出现，每次落笔时传多少数据很关键。我比较了墨水屏和 TFT 的响应，最后选了 TFT 触控屏，用 WebSocket 发送笔尖的坐标。',
        '我用贝塞尔曲线把这些点连起来。单次传输的数据量减少了约 90%，网络不稳时，笔画也能连贯一些。',
      ],
      reflection: '另一张桌子上',
      closing:
        '只盯着写字的那块屏幕，很容易把注意力放在线条顺不顺、跟不跟手上。试用的人还提到了两件小事。提醒的灯亮得太突然，机身也有点厚。我们重新调整了灯光和内部布线。想象一下，另一张桌子上的人可能正在读书。这样一条慢慢写完的消息，也该轻轻地到达。',
    },
    en: {
      title: 'A pause in the middle of a word',
      intro: [
        'When I send a message home, my family sees the sentence at the instant I finish it. What would it feel like to send the act of writing it, too?',
        'For BondNote I talked to more than ten people about staying in touch. Texting was easy, but some feelings were hard to put into a few words. A video call felt close, provided both people happened to be free.',
        'I made a pair of writing devices. Put your pen down on one, and the stroke appears on the other. If nobody is at the other desk, they can replay the note when they get back.',
      ],
      subtitle: 'Sending the path of the pen',
      body: [
        'To make both strokes appear almost at once, I had to keep each message small. I compared the response of e-paper and TFT, chose a TFT touchscreen and sent the coordinates over WebSocket.',
        'Bézier curves connected the points. We cut the data in each transmission by about 90%, which helped keep strokes smooth on a weak connection.',
      ],
      reflection: 'At the other desk',
      closing:
        'With the screen right under the pen, it’s easy to focus on the smoothness of the line. Testers pointed out two other details. The light came on too abruptly, and the case felt thick. We softened the light and rerouted the wiring. I like to picture someone at the other desk, halfway through a book. A handwritten note deserves a gentle arrival.',
    },
  },
  note1: {
    project: 'bevolution',
    zh: {
      title: '机械臂连上了吗？',
      intro: [
        '一个刚接触机械臂的人，想教它完成一个动作。可在它动起来之前，先得在终端里依次执行好几段命令。',
        '把这些命令都敲完，还剩下一个很朴素的问题。它到底连上了吗？如果没连上，又该从哪一步重来？',
        '在白泽汇智做 Bevolution 时，我负责梳理从接入设备、采集动作到训练模型、仿真验证的操作过程。连接是其中的第一关。',
      ],
      subtitle: '每次按下按钮之后',
      body: [
        '我把终端命令封装进分步按钮。用户每按一次，就能看到这一步的状态，再决定是否继续。这样一来，连接过程中发生了什么，就有迹可循。',
        '原型里的设备连接流程从八个操作节点缩到三个核心步骤。我也参与了机械臂和训练模型的接入选型，梳理不同设备在这几个步骤里需要什么信息。',
      ],
      reflection: '下一步可以做什么',
      closing:
        '设备接入后，用户还要采集动作数据。对第一次使用的人来说，看到机械臂已经就绪，知道可以开始采集，这两件事要连在一起。回头看这次改动，我会把那句“连上了吗”留在测试问题里。即使只剩一个按钮，按完还需要猜，人仍然会停在那里。',
    },
    en: {
      title: 'Is the robot arm connected?',
      intro: [
        'Imagine picking up a robot arm for the first time. You want to teach it a motion. Before it can move, you have to run a sequence of commands in a terminal.',
        'At the end of that sequence there is a surprisingly basic question. Is the arm actually connected? If it isn’t, where do you start again?',
        'At Baize Huizhi I worked on Bevolution, a platform for learning robotics. I mapped out the path from connecting a device to collecting motion data, training a model and testing it in simulation. Setup was the first hurdle.',
      ],
      subtitle: 'After each click',
      body: [
        'I wrapped the commands in a series of buttons. Each action showed its status before asking the user to continue. That gave people a way to trace what had happened during setup.',
        'In the prototype, eight actions became three main steps. I also helped evaluate which arms and training models to support, looking at the information different devices needed during setup.',
      ],
      reflection: 'What comes next?',
      closing:
        'Once the arm is connected, it’s time to collect motion data. A beginner needs to know both that the device is ready and that they can start recording. Looking back, I would keep that first question in the test. Even a single button can leave someone stranded if they have to guess what happened after they pressed it.',
    },
  },
  note2: {
    project: 'pomodozone',
    zh: {
      title: '放下手机就开始',
      intro: [
        '想专心读一会儿书，拿起手机准备开个计时器，先看见了屏幕上的消息。计时还没开始，注意力已经跑远了。',
        '我想试试把动作倒过来。把手机放回桌上，就从这一刻开始计时。',
        '我给 PomodoZone 装了超声波传感器，用它来判断手机有没有放到指定位置。小屏幕显示时间，灯带显示进度，人坐在旁边，用余光就能看到。',
      ],
      subtitle: '提示要轻到什么程度',
      body: [
        '计时器还得回答另一个问题。提示太轻，容易错过。声音太大，或灯光变化太明显，又会把人从手头的事情里拽出来。',
        '我把原型带进真实的学习场景。经过两轮共 54 人次的测试，调整了音量、灯光进度和防误触机制。',
      ],
      reflection: '手空出来了',
      closing:
        '迭代后，用户给反馈自然度的评分从 3.5 升到了 4.2，给继续使用意愿的评分从 3.8 升到了 4.4。在深度体验环节，83% 的用户觉得它比手机应用更容易帮助自己进入专注状态。对我来说，最值得留下的设计还是最开始那个动作。手机放好了，手就空出来翻书了。',
    },
    en: {
      title: 'Put the phone down to begin',
      intro: [
        'You sit down to read and pick up your phone to set a timer. A message catches your eye. The timer hasn’t even started, and you’re already thinking about something else.',
        'I wanted to try reversing that gesture. What if putting your phone down was enough to start the clock?',
        'I fitted PomodoZone with an ultrasonic sensor to detect the phone in its spot. A small display shows the time. A strip of light shows progress at the edge of your vision.',
      ],
      subtitle: 'How quiet can a signal be?',
      body: [
        'A timer has another problem to solve. It’s easy to miss a faint signal. A loud one, or too much of a change in the light, can pull you out of whatever you’re doing.',
        'I took the prototype into real study sessions. Across 54 sessions in two rounds I adjusted the volume, the progress lights and the way the device handled accidental triggers.',
      ],
      reflection: 'A free hand',
      closing:
        'After those changes, the rating for how natural the feedback felt rose from 3.5 to 4.2. Intent to keep using the timer went from 3.8 to 4.4. In the in-depth trial, 83% said it was easier to settle into focused work with the device than with a phone app. My favorite detail is still the first gesture. Once you set the phone down, your hand is free to turn the page.',
    },
  },
  note3: {
    project: 'greenrhythm',
    zh: {
      title: '日历看不见花盆里的土',
      intro: [
        '假设每周日给植物浇水。周日到了，花盆里的土摸起来还是湿的。这时候，一条准时出现的浇水提醒反而让人有些为难。',
        '我希望 GreenRhythm 能保留日历的好处。新手可以先建立一个照看植物的习惯，到了时间，再看这盆植物今天需要什么。',
      ],
      subtitle: '提醒之后，再看一眼湿度',
      body: [
        '我把这件事拆成三个动作。先用键盘设定周期，等设备提醒，再通过灯带看土壤湿度。传感器负责读数，主控和显示模块之间用 MQTT 传递数据。',
        '在两周的试运行里，我反复检查提醒能否按时出现、湿度阈值是否可信，还有浇完水后状态能否正确重置。',
        '最后一项很容易漏掉。人已经把水壶放回去了，灯带却还保持着刚才的状态，这次浇水就像还没结束。我根据试运行的情况调整了阈值和操作顺序。',
      ],
      reflection: '下个星期天',
      closing:
        '如果下个星期天土壤还是湿的，去看一眼，放下水壶，这依然算是好好照看了植物。现在我更愿意把日历上的那一格理解成“去看一眼植物”。至于要不要浇水，可以留给花盆里的土来回答。',
    },
    en: {
      title: 'A calendar can’t see the soil',
      intro: [
        'Say you water your plants every Sunday. Sunday comes around and the soil still feels damp. A perfectly punctual watering reminder leaves you with a small dilemma.',
        'I wanted GreenRhythm to keep what was useful about a calendar. A new plant owner can build a habit of checking in, then see what this particular plant needs today.',
      ],
      subtitle: 'One more look after the reminder',
      body: [
        'I split the interaction into three actions. Set an interval on the keypad, wait for a reminder, then check the moisture level on a strip of lights. A sensor reads the soil, and MQTT carries data between the controller and the display.',
        'Over a two-week trial I kept checking the timing of the reminders, the moisture threshold and whether the device reset correctly after watering.',
        'That last detail is easy to miss. If you’ve already put the watering can away and the lights still show the old reading, the task feels unfinished. I used the trial to adjust the threshold and the order of operations.',
      ],
      reflection: 'Next Sunday',
      closing:
        'If the soil is still damp next Sunday, walking away with a full watering can is an entirely reasonable way to look after a plant. I like to think of that square on the calendar as a little appointment to look in on it. The soil can tell you whether to water.',
    },
  },
}

function noteFor(id: PageId) {
  return noteIds.includes(id as NoteId) ? notes[id as NoteId] : undefined
}

export function pageTitle(id: PageId, lang: Language) {
  if (id === 'resume') return lang === 'zh' ? '郝佳杰的简历' : 'Jiajie Hao’s résumé'
  if (id === 'about') return lang === 'zh' ? '关于我' : 'About me'
  return noteFor(id)?.[lang].title ?? projectsFor(lang).find((p) => p.id === id)?.name ?? ''
}

type ReadAction = { onRead?: ReaderProps['onRead'] }

function ProjectLink({ id, onRead }: { id: string } & ReadAction) {
  const name = projectsFor('en').find((p) => p.id === id)?.name
  return onRead ? (
    <button type="button" className="fp-ink" onClick={() => onRead(id)}>
      {name}
    </button>
  ) : (
    <span className="fp-ink">{name}</span>
  )
}

function About({ lang, onRead }: Pick<PageProps, 'lang'> & ReadAction) {
  const project = (id: string) => <ProjectLink id={id} onRead={onRead} />
  return (
    <article className="fp-prose">
      {lang === 'zh' ? (
        <>
          <h1>我喜欢看人第一次用原型</h1>
          <p>你好，我是郝佳杰，一名专注于具身智能与智能硬件的技术产品经理。</p>
          <p>
            我在河北工业大学学物联网工程，后来在伦敦大学学院（UCL）读互联环境硕士。我喜欢做一些可以直接放在桌上，交到别人手里的东西。
          </p>
          <p>
            做出第一批原型后，我开始留意人拿到设备后的第一个动作。比如，想让计时器开始工作，你会去找一个开关，还是直接把手机放下？
          </p>
          <p>我把第二种动作做成了 {project('pomodozone')}。超声波传感器感知到手机，屏幕和灯带就开始计时。</p>
          <h2>手写的过程</h2>
          <p>做 {project('bondnote')} 时，我想知道，两个人隔着很远，能不能一起看着一句话慢慢写完？</p>
          <p>
            我做了一对手写设备。笔尖划过这边的屏幕，另一边也渐渐出现相同的笔迹。错过了落笔的那一刻，还能从头回放。试用的人觉得灯光提醒太突然，我们就把它调得柔和一些。
          </p>
          <h2>让机器人动起来</h2>
          <p>
            在白泽汇智实习时，我给第一次接触机械臂的人做设备连接流程，也给巡检团队设计多台机器人的调度工具。在{' '}
            {project('bandroid')} 里，操作员可以在同一张地图上安排路线、分配机器人和处理异常。
          </p>
          <p>
            从一块小屏幕到一整张地图，我一直关心同一件事。人在做完一个动作之后，能不能看懂设备给出的回应？
          </p>
        </>
      ) : (
        <>
          <h1>Watching the first try</h1>
          <p>I’m Jiajie Hao, a technical product manager working on robotics and smart hardware.</p>
          <p>
            I studied Internet of Things Engineering at Hebei University of Technology and went on to study
            Connected Environments at University College London. I like making things I can set on a desk and
            put in someone’s hands.
          </p>
          <p>
            When I started building prototypes, I found myself watching the very first thing a person did with
            a device. To start a timer, for example, would you look for a switch or just put your phone down?
          </p>
          <p>
            I built that second gesture into {project('pomodozone')}. When an ultrasonic sensor detects the
            phone, the clock starts and a strip of lights tracks progress.
          </p>
          <h2>Watching a note take shape</h2>
          <p>
            With {project('bondnote')} I wondered if two people far apart could watch a sentence take shape
            together.
          </p>
          <p>
            I made a pair of handwriting devices. Move a pen across one screen and the same strokes emerge on
            the other. Miss the moment and you can still play it back. Testers found the notification light
            abrupt, so we softened it.
          </p>
          <h2>Getting a robot moving</h2>
          <p>
            During my internship at Baize Huizhi, I worked on device setup for people using a robot arm for
            the first time. I also designed tools for inspection teams. In {project('bandroid')}, an operator
            can plan routes, assign robots and handle exceptions on one map.
          </p>
          <p>
            From a tiny touchscreen to a map of an entire site, I keep coming back to the same question. After
            someone takes an action, can they tell how the device responded?
          </p>
        </>
      )}
      {onRead && (
        <img
          className="fp-portrait"
          src="/portraits/portrait.jpg"
          alt={lang === 'zh' ? '郝佳杰' : 'Jiajie Hao'}
        />
      )}
    </article>
  )
}

function Resume({ lang, onRead }: Pick<PageProps, 'lang'> & ReadAction) {
  const zh = lang === 'zh'
  const projects = projectsFor(lang)
  const link = (text: string, href: string) => (onRead ? <a href={href}>{text}</a> : <span>{text}</span>)
  const items = [
    [
      'bevolution',
      '将终端命令改为带状态提示的分步按钮，在原型中把机械臂连接从八个操作节点简化为三步。',
      'Replaced terminal commands with guided controls, reducing robot arm setup from eight actions to three in the prototype.',
    ],
    [
      'bandroid',
      '将路线、巡检点、机器人分配和异常处理集中在同一张地图上，完成产品需求文档及 60 多页原型。',
      'Brought routes, checkpoints, robot assignment and issue handling onto one map. Delivered a specification and over 60 prototype screens.',
    ],
    [
      'projecto',
      '结合投影、计算机视觉、语音与机械臂，帮助用户阅读纸质资料、定位桌面物品和归档笔记。',
      'Combined projection, computer vision, voice and a robotic arm for reading printed documents, finding objects and archiving notes.',
    ],
    [
      'bondnote',
      '设计一对可以同步和回放手写笔迹的设备。通过坐标传输和贝塞尔曲线平滑，将单次传输量减少约 90%。',
      'Designed paired devices for live handwriting and replay. Compact coordinates and Bézier curves cut data per transmission by about 90%.',
    ],
    [
      'greenrhythm',
      '用土壤湿度读数和灯带提示浇水需求。在两周试运行中校准湿度阈值并检查浇水后的提醒重置。',
      'Paired watering reminders with soil moisture readings. Tuned the threshold and checked the reset process during a two-week trial.',
    ],
    [
      'pomodozone',
      '用超声波传感器检测手机，放下手机即可计时。根据两轮共 54 人次测试调整音量、灯光和防误触机制。',
      'Built a timer that starts when you set your phone down. Refined sound, lighting and accidental trigger prevention over 54 test sessions.',
    ],
  ]
  return (
    <article className="fp-cv">
      <section>
        <h1>{zh ? '郝佳杰' : 'Jiajie Hao'}</h1>
        <div className="fp-address">
          {link('haojiajie.me', '/classic/')}
          {link(site.email, 'mailto:' + site.email)}
          {link(site.phone, 'tel:' + site.phone.replaceAll(' ', ''))}
        </div>
      </section>
      <section>
        <h2>{zh ? '项目经历' : 'Experience'}</h2>
        <div>
          {items.map(([id, cn, en]) => {
            const p = projects.find((item) => item.id === id)!
            return (
              <div className="fp-job" key={id}>
                <img src={'/icons/' + id + '.svg'} alt="" width="28" height="28" />
                <div>
                  <h3>
                    <ProjectLink id={id} onRead={onRead} /> <span>{p.category}</span>
                  </h3>
                  <small>
                    {p.layout === 'projecto'
                      ? [projectoProject.year, zh ? projectoProject.roleCn : projectoProject.role].join(' · ')
                      : [p.dates, p.role].join(' · ')}
                  </small>
                  <p>{zh ? cn : en}</p>
                </div>
              </div>
            )
          })}
        </div>
      </section>
      <section>
        <h2>{zh ? '教育背景' : 'Education'}</h2>
        <div>
          <h3>
            {zh ? '伦敦大学学院' : 'University College London'} <span>UCL</span>
          </h3>
          <p>{zh ? '互联环境硕士' : 'MSc Connected Environments'}</p>
          <h3>{zh ? '河北工业大学' : 'Hebei University of Technology'}</h3>
          <p>{zh ? '物联网工程' : 'Internet of Things Engineering'}</p>
        </div>
      </section>
      <section>
        <h2>{zh ? '工具与技术' : 'Tools & skills'}</h2>
        <div>
          <h3>{zh ? '产品设计与验证' : 'Product design'}</h3>
          <p>
            {zh ? 'Figma、用户访谈、交互原型、任务走查' : 'Figma, interviews, prototyping, task walkthroughs'}
          </p>
          <h3>{zh ? '硬件与通信' : 'Hardware & connectivity'}</h3>
          <p>Arduino, ESP32, MQTT, WebSocket, Node.js, MongoDB</p>
        </div>
      </section>
    </article>
  )
}

function Project({
  id,
  lang,
  onRead,
  onDemo,
}: PageProps & ReadAction & Partial<Pick<ReaderProps, 'onDemo'>>) {
  const zh = lang === 'zh'
  const projects = projectsFor(lang)
  const index = projects.findIndex((p) => p.id === id)
  if (index < 0) return null
  const p = projects[index]
  const prev = projects[(index - 1 + projects.length) % projects.length]
  const next = projects[(index + 1) % projects.length]
  const study = p.layout === 'projecto'
  return (
    <article className="fp-prose">
      <div className="fp-meta">
        {study ? projectoProject.year : p.dates} · {p.category}
      </div>
      <h1>{p.name}</h1>
      <p>{study ? (zh ? projectoProject.roleCn : projectoProject.role) : p.role}</p>
      <figure>
        <img src={'/projects/' + p.id + '.webp'} alt={p.category} />
        {!study && p.concept && (
          <figcaption>{zh ? 'AI 生成的项目概念图' : 'AI-generated concept image'}</figcaption>
        )}
      </figure>
      {study ? (
        <>
          <h2>{zh ? '把解释投在纸上' : 'An answer on the page'}</h2>
          <p>
            {zh
              ? '读到纸上的一个陌生概念时，我希望能在原地把它弄懂。用手圈出问题，ProjecTo 会在旁边投出简短的解释，并把问题存成复习提醒。'
              : 'When a reader circles a question on paper, ProjecTo projects a short explanation beside it and saves the question as a study reminder.'}
          </p>
          <p>
            {zh
              ? '原型把摄像头、投影、语音和机械臂结合到一起。除了辅助阅读，它还能定位桌面上的物品，并将笔记归档。'
              : 'The prototype combines a camera, a projector, voice input and a robotic arm. It can also help locate objects on the desk and archive notes.'}
          </p>
          {onDemo && (
            <button className="fp-ink" type="button" onClick={onDemo}>
              {zh ? '打开完整互动案例' : 'Open the interactive case study'} <ArrowRightIcon size={18} />
            </button>
          )}
          <h2>{zh ? '在桌面上验证' : 'Testing at the desk'}</h2>
          <p>
            {zh
              ? '在 8 次情境访谈和 16 次任务走查中，我记录了 28 条异常案例。长时间运行后，投影位置会轻微漂移。下一版计划把重心移低，改用台灯式底座。'
              : 'Eight interviews and sixteen task walkthroughs yielded 28 failure notes. The projection drifted slightly over longer sessions, prompting a plan for a lamp-like base with a lower center of gravity.'}
          </p>
          <img
            src="/projects/projecto/images/validation-evidence.png"
            alt={zh ? '桌面原型测试记录' : 'Desktop prototype test records'}
            loading="lazy"
          />
        </>
      ) : (
        <>
          <h2>{p.question}</h2>
          <p>{p.context}</p>
          <p>{p.decision}</p>
          <h2>{zh ? '结果与反馈' : 'Results and feedback'}</h2>
          <p>{p.result}</p>
          <div className="fp-meta">{p.tech}</div>
        </>
      )}
      {onRead && (
        <nav className="fp-neighbors" aria-label={zh ? '浏览项目' : 'Browse projects'}>
          <button
            type="button"
            onClick={() => onRead(prev.id)}
            aria-label={(zh ? '上一个项目 ' : 'Previous project ') + prev.name}
          >
            <ArrowLeftIcon size={18} /> {prev.name}
          </button>
          <button
            type="button"
            onClick={() => onRead(next.id)}
            aria-label={(zh ? '下一个项目 ' : 'Next project ') + next.name}
          >
            {next.name} <ArrowRightIcon size={18} />
          </button>
        </nav>
      )}
    </article>
  )
}

function Page({ id, lang, onRead, onDemo }: PageProps & ReadAction & Partial<Pick<ReaderProps, 'onDemo'>>) {
  if (id === 'resume') return <Resume lang={lang} onRead={onRead} />
  if (id === 'about') return <About lang={lang} onRead={onRead} />
  const note = noteFor(id)
  if (!note) return <Project id={id} lang={lang} onRead={onRead} onDemo={onDemo} />
  const story = note[lang]
  return (
    <article className="fp-prose">
      <div className="fp-meta">
        {pageTitle(note.project, lang)} · {lang === 'zh' ? '项目笔记' : 'Project notes'}
      </div>
      <h1>{story.title}</h1>
      {story.intro.map((line) => (
        <p key={line}>{line}</p>
      ))}
      <h2>{story.subtitle}</h2>
      {story.body.map((line) => (
        <p key={line}>{line}</p>
      ))}
      <h2>{story.reflection}</h2>
      <p>{story.closing}</p>
      <p>
        {lang === 'zh' ? '查看项目 ' : 'View project '}
        <ProjectLink id={note.project} onRead={onRead} />
      </p>
    </article>
  )
}

export function Paper({ id, lang }: PageProps) {
  return (
    <div className="fp-sheet" lang={lang} aria-hidden="true">
      <div className="fp-mini">
        <Page id={id} lang={lang} />
      </div>
    </div>
  )
}

export function Reader({ id, lang, onClose, onRead, onDemo }: ReaderProps) {
  const surface = useRef<HTMLDivElement>(null)
  const zh = lang === 'zh'
  useLayoutEffect(() => {
    const origin = document.activeElement
    return () => {
      if (origin instanceof HTMLElement && origin.isConnected) origin.focus({ preventScroll: true })
    }
  }, [])
  useLayoutEffect(() => {
    surface.current!.scrollTop = 0
    surface.current!.focus({ preventScroll: true })
  }, [id])

  function keepFocus(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'Tab') return
    const controls = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('a[href], button')).filter(
      (control) => control.getClientRects().length > 0,
    )
    const first = controls[0]
    const last = controls[controls.length - 1]
    if (e.shiftKey && (document.activeElement === first || document.activeElement === surface.current)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  return (
    <div
      className="fp-reader"
      role="dialog"
      aria-modal="true"
      aria-label={pageTitle(id, lang)}
      tabIndex={-1}
      ref={surface}
      lang={lang}
      onKeyDown={keepFocus}
      data-lenis-prevent
    >
      <div className="fp-reading" key={id}>
        <Page id={id} lang={lang} onRead={onRead} onDemo={onDemo} />
        {id === 'resume' && (
          <a className="fp-download" download href={'/files/jiajie-' + lang + '.pdf'}>
            <FileIcon size={20} aria-hidden="true" /> {zh ? '下载简历 PDF' : 'Download PDF'}
          </a>
        )}
      </div>
      <div className="fp-toolbar">
        <button type="button" onClick={onClose} aria-label={zh ? '关闭阅读器' : 'Close reader'}>
          <ArrowLeftIcon size={22} aria-hidden="true" />
        </button>
        {id === 'resume' && (
          <a download href={'/files/jiajie-' + lang + '.pdf'}>
            <FileIcon size={22} aria-hidden="true" /> {zh ? '下载简历 PDF' : 'Download PDF'}
          </a>
        )}
      </div>
    </div>
  )
}
