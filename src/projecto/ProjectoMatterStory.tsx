import { LoopVideo } from './LoopVideo'
import { useState } from 'react'
import RobotArmHero from './RobotArmHero'
import { useLang } from './LanguageContext'
import { projectoProject } from './project'
import { MatterButton } from './matter/MatterButton'
import { MotionPreset } from './matter/MotionPreset'
import { TextShimmer } from './matter/TextShimmer'

type Lang = 'cn' | 'en'
type Localized = { cn: string; en: string }

function t(lang: Lang, value: Localized) {
  return value[lang]
}

const SNAPSHOT_CARDS = [
  {
    label: { cn: '项目类型', en: 'Project Type' },
    value: { cn: '多模态桌面 Copilot 原型', en: 'Multimodal Desktop Copilot Prototype' },
  },
  {
    label: { cn: '核心问题', en: 'Core Question' },
    value: {
      cn: 'AI 如何看见真实桌面，并把反馈放回物体旁边？',
      en: 'How can AI see the real desk and return feedback beside objects?',
    },
  },
  {
    label: { cn: '项目分工', en: 'Project roles' },
    value: { cn: projectoProject.roleCn, en: projectoProject.role },
  },
  {
    label: { cn: '产出', en: 'Deliverables' },
    value: {
      cn: '交互原型、硬件装置、系统流程、Poji 角色设定',
      en: 'Interaction prototype, hardware device, system flow, Poji persona',
    },
  },
]

const USE_CASES = [
  {
    badge: { cn: '纸质阅读', en: 'Paper Reading' },
    title: {
      cn: '让解释贴在文字旁边，而不是回到聊天框。',
      en: 'Keep explanations beside the text, not inside chat.',
    },
    quote: {
      cn: '圈出段落或指向公式后，系统识别纸面区域，投出摘要、关键概念和待复习提醒。',
      en: 'After circling a paragraph or pointing at a formula, the system recognizes the paper region and projects summaries, key concepts, and review reminders.',
    },
    image: '/projects/projecto/images/interaction-annotation.png',
  },
  {
    badge: { cn: '物品定位', en: 'Object Locating' },
    title: {
      cn: '把“帮我找这个”变成桌面上的空间指引。',
      en: 'Turn “help me find this” into a spatial cue on the desk.',
    },
    quote: {
      cn: '视觉模型识别样品和手势，投影直接靠近目标物，减少屏幕和实物之间的往返确认。',
      en: 'Vision detects samples and pointing gestures, then projects near the target object to reduce back-and-forth between screen and desk.',
    },
    image: '/projects/projecto/images/interaction-gesture.png',
  },
  {
    badge: { cn: '笔记归档', en: 'Note Archiving' },
    title: {
      cn: '把临时纸面判断保存成可再次调用的记忆。',
      en: 'Save temporary paper-side decisions as reusable memory.',
    },
    quote: {
      cn: '手写笔记、口头判断和位置关系被合并成提醒记录，下一轮工作能从同一个桌面语境继续。',
      en: 'Handwritten notes, spoken judgment, and spatial context become reminder records so the next work loop can resume from the same desk context.',
    },
    image: '/projects/projecto/images/interaction-handwriting.png',
  },
]

const SYSTEM_GROUPS = [
  {
    group: { cn: '看见', en: 'Observe' },
    title: {
      cn: '摄像头和视觉模型把桌面转成可读状态。',
      en: 'Camera and vision models turn the desk into readable state.',
    },
    items: [
      { cn: '纸面区域', en: 'Paper regions' },
      { cn: '物体目标框', en: 'Object boxes' },
      { cn: '手势关键点', en: 'Hand landmarks' },
    ],
  },
  {
    group: { cn: '理解', en: 'Understand' },
    title: { cn: '语音和手势被解析成受控任务。', en: 'Speech and gestures are parsed into bounded tasks.' },
    items: [
      { cn: 'ASR 文本', en: 'ASR transcript' },
      { cn: '意图解析', en: 'Intent parser' },
      { cn: '任务状态', en: 'Task state' },
    ],
  },
  {
    group: { cn: '编排', en: 'Route' },
    title: {
      cn: 'v1 是受约束工具路由，而不是开放式自治 Agent。',
      en: 'v1 is constrained tool routing, not an open-ended autonomous agent.',
    },
    items: [
      { cn: '规划边界', en: 'Planning guard' },
      { cn: '工具选择', en: 'Tool selection' },
      { cn: '状态检查', en: 'State guard' },
    ],
  },
  {
    group: { cn: '行动', en: 'Act' },
    title: {
      cn: '反馈被投回纸面、物体旁和下一轮记忆。',
      en: 'Feedback returns to paper, objects, and the next memory loop.',
    },
    items: [
      { cn: '投影 UI', en: 'Projection UI' },
      { cn: '机械臂姿态', en: 'Arm pose' },
      { cn: '提醒存储', en: 'Reminder store' },
    ],
  },
]

const PIPELINE_STEPS = [
  {
    code: '01',
    title: { cn: '输入', en: 'Input' },
    body: {
      cn: '用户说话或指向纸张、样品、临时笔记。',
      en: 'The user speaks or points to paper, samples, and notes.',
    },
  },
  {
    code: '02',
    title: { cn: '感知', en: 'Perceive' },
    body: {
      cn: '提取物体框、纸面区域、手势关键点与语音文本。',
      en: 'Extract boxes, paper regions, hand landmarks, and speech text.',
    },
  },
  {
    code: '03',
    title: { cn: '对齐', en: 'Align' },
    body: {
      cn: '把像素坐标映射到真实桌面的投影坐标。',
      en: 'Map pixels into projection coordinates on the physical desk.',
    },
  },
  {
    code: '04',
    title: { cn: '路由', en: 'Route' },
    body: {
      cn: '判断要读纸、找物、归档，还是生成提醒。',
      en: 'Route to reading, locating, archiving, or reminders.',
    },
  },
  {
    code: '05',
    title: { cn: '调用', en: 'Call' },
    body: {
      cn: '调用视觉、语音、投影、机械臂和记忆模块。',
      en: 'Call vision, speech, projection, arm, and memory tools.',
    },
  },
  {
    code: '06',
    title: { cn: '反馈', en: 'Feedback' },
    body: {
      cn: '把解释、指引或提醒放回目标附近。',
      en: 'Return explanations, pointers, or reminders near the target.',
    },
  },
]

const POJI_MEDIA = [
  {
    code: '01',
    label: { cn: '概念循环', en: 'Concept Loop' },
    title: {
      cn: '系统状态被转译成可识别的角色信号。',
      en: 'System state becomes a readable character signal.',
    },
    video: '/projects/projecto/videos/poji-concept-loop.mp4',
  },
  {
    code: '02',
    label: { cn: '桌面场景', en: 'Desk Scene' },
    title: { cn: '抽象 agent 被放回真实桌面。', en: 'The abstract agent is grounded back on the desk.' },
    video: '/projects/projecto/videos/poji-concept-scene.mp4',
  },
  {
    code: '03',
    label: { cn: '投影触摸', en: 'Projected Touch' },
    title: {
      cn: '理解结果必须落到用户正在操作的位置。',
      en: 'Understanding needs to land where the user is acting.',
    },
    video: '/projects/projecto/videos/poji-projection-touch.mp4',
  },
  {
    code: '04',
    label: { cn: '现场交互', en: 'Field Interaction' },
    title: { cn: '真实原型进入桌面任务现场。', en: 'The physical prototype enters a real desk task.' },
    video: '/projects/projecto/process/videos/process-real-01.mp4',
  },
]

const POJI_CONCEPT_VIDEO = {
  label: { cn: '概念视频', en: 'Concept Video' },
  title: {
    cn: 'Poji 将桌面伙伴的角色设定转化为可观看的概念片段。',
    en: 'Poji turns the desk-companion role into a visible concept sequence.',
  },
  video: '/projects/projecto/videos/poji-field-demo.mp4',
}

const PROCESS_MEDIA_SOURCE = [
  {
    code: '01',
    type: 'video',
    orientation: 'wide',
    title: { cn: '桌面投影闭环测试', en: 'Desktop projection loop test' },
    body: {
      cn: '验证摄像头、投影和桌面目标之间的基础反馈节奏。',
      en: 'Testing the feedback rhythm between camera, projection, and desk targets.',
    },
    src: '/projects/projecto/process/videos/process-real-01.mp4',
    poster: '/projects/projecto/process/posters/process-real-01.jpg',
  },
  {
    code: '02',
    type: 'video',
    orientation: 'wide',
    title: { cn: '交互状态联调', en: 'Interaction-state tuning' },
    body: {
      cn: '识别状态、投影提示和用户动作被串联为可观察的闭环流程。',
      en: 'Recognition state, projected cues, and user action are connected into an observable closed loop.',
    },
    src: '/projects/projecto/process/videos/process-real-02.mp4',
    poster: '/projects/projecto/process/posters/process-real-02.jpg',
  },
  {
    code: '03',
    type: 'video',
    orientation: 'tall',
    title: { cn: '机械臂姿态验证', en: 'Arm-pose validation' },
    body: {
      cn: '测试机械臂在桌面半径内的站立、伸展和停靠姿态。',
      en: 'Checking stand, extend, and rest poses inside the desk radius.',
    },
    src: '/projects/projecto/process/videos/process-real-03.mp4',
    poster: '/projects/projecto/process/posters/process-real-03.jpg',
  },
  {
    code: '04',
    type: 'video',
    orientation: 'tall',
    title: { cn: '投影与动作同步', en: 'Projection-motion sync' },
    body: {
      cn: '观察实体动作和投影反馈是否能在同一个桌面节奏里成立。',
      en: 'Checking whether physical motion and projection share one desk rhythm.',
    },
    src: '/projects/projecto/process/videos/process-real-04.mp4',
    poster: '/projects/projecto/process/posters/process-real-04.jpg',
  },
  {
    code: '05',
    type: 'video',
    orientation: 'tall',
    title: { cn: '样机现场验证', en: 'Prototype field validation' },
    body: {
      cn: '用真实设备验证系统是否能从实验台进入稳定的桌面场景。',
      en: 'Testing whether the physical rig can move from bench setup into a stable desk scenario.',
    },
    src: '/projects/projecto/process/videos/process-real-05.mp4',
    poster: '/projects/projecto/process/posters/process-real-05.jpg',
  },
  {
    code: '06',
    type: 'video',
    orientation: 'tall',
    title: { cn: '短流程校验', en: 'Short-loop check' },
    body: {
      cn: '快速复测关键动作，确认投影、姿态和用户触发没有脱节。',
      en: 'Retesting key actions so projection, pose, and triggers stay connected.',
    },
    src: '/projects/projecto/process/videos/process-real-06.mp4',
    poster: '/projects/projecto/process/posters/process-real-06.jpg',
  },
  {
    code: '07',
    type: 'image',
    orientation: 'tall',
    title: { cn: '整机装配版本', en: 'Full assembly version' },
    body: {
      cn: '带外壳、线缆和底座的整机版本，用于检查重心和桌面占位。',
      en: 'Full assembly with housing, cables, and base for checking center of gravity and footprint.',
    },
    src: '/projects/projecto/process/images/process-build-01.jpg',
    width: 1080,
    height: 1440,
  },
  {
    code: '08',
    type: 'image',
    orientation: 'tall',
    title: { cn: '摄像头与投影头', en: 'Camera-projector head' },
    body: {
      cn: '白色打印件集成摄像头、投影模组和舵机关节。',
      en: 'The printed module integrates camera, projector, and servo joints.',
    },
    src: '/projects/projecto/process/images/process-build-02.jpg',
    width: 1080,
    height: 1440,
  },
  {
    code: '09',
    type: 'image',
    orientation: 'tall',
    title: { cn: '结构草图对照', en: 'Structure sketch check' },
    body: {
      cn: '把机械臂结构草图贴在现场，用于对照关节位置和布线空间。',
      en: 'Comparing arm sketches with the physical rig to check joints and cable space.',
    },
    src: '/projects/projecto/process/images/process-build-03.jpg',
    width: 1080,
    height: 1440,
  },
  {
    code: '10',
    type: 'image',
    orientation: 'wide',
    title: { cn: '识别界面调试', en: 'Recognition UI debugging' },
    body: {
      cn: '电脑端显示手势和状态识别结果，用于调整输入判定。',
      en: 'Laptop view showing gesture and state recognition for input tuning.',
    },
    src: '/projects/projecto/process/images/process-calibration-01.jpg',
    width: 1440,
    height: 1080,
  },
  {
    code: '11',
    type: 'image',
    orientation: 'tall',
    title: { cn: '投影模组改装', en: 'Projector-module modification' },
    body: {
      cn: '手工改装投影模组和连接件，验证装配角度与固定方式。',
      en: 'Hand-modifying the projector module and connector to test angle and fixation.',
    },
    src: '/projects/projecto/process/images/process-projector-01.jpg',
    width: 1080,
    height: 1440,
  },
] as const

const PROCESS_MEDIA_POSITION_OVERRIDES = {
  '02': 1,
  '08': 2,
  '09': 3,
  '07': 4,
  '11': 5,
  '01': 11,
} as const

const PROCESS_MEDIA = (() => {
  type ProcessMediaItem = (typeof PROCESS_MEDIA_SOURCE)[number]
  const ordered: Array<ProcessMediaItem | undefined> = Array(PROCESS_MEDIA_SOURCE.length).fill(undefined)
  const pinnedCodes = new Set(Object.keys(PROCESS_MEDIA_POSITION_OVERRIDES))

  PROCESS_MEDIA_SOURCE.forEach((item) => {
    const position =
      PROCESS_MEDIA_POSITION_OVERRIDES[item.code as keyof typeof PROCESS_MEDIA_POSITION_OVERRIDES]
    if (position) ordered[position - 1] = item
  })

  const remaining = PROCESS_MEDIA_SOURCE.filter((item) => !pinnedCodes.has(item.code))
  let remainingIndex = 0

  return ordered.map((item) => item ?? remaining[remainingIndex++]).filter(Boolean) as ProcessMediaItem[]
})()

const PERSONAS = [
  {
    role: { cn: '法律工作者', en: 'Legal Worker' },
    name: { cn: '林悦，32 岁，诉讼律师', en: 'Lin Yue, 32, litigation lawyer' },
    image: '/projects/projecto/images/persona-legal.jpg',
    scene: { cn: '庭前准备 / 合同风险复核', en: 'Pre-hearing preparation / contract risk review' },
    quote: {
      cn: '我需要确认纸面上的风险点，但不能每次都把批注重新搬回电脑。',
      en: 'I need to confirm risks on paper without re-entering every annotation back into the computer.',
    },
    need: {
      cn: '把条款、证据和待核查风险快速关联起来。',
      en: 'Link clauses, evidence, and review risks quickly.',
    },
    loop: {
      cn: '指向条款后，ProjecTo 在纸旁投出摘要、相似条款和待核查提醒。',
      en: 'After pointing at a clause, ProjecTo projects summaries, similar clauses, and review reminders.',
    },
  },
  {
    role: { cn: '学生', en: 'Student' },
    name: { cn: '陈澈，24 岁，研究生', en: 'Chen Che, 24, graduate student' },
    image: '/projects/projecto/images/persona-student.jpg',
    scene: {
      cn: '夜间自习 / 论文与教材交叉阅读',
      en: 'Night study / switching between papers and textbooks',
    },
    quote: {
      cn: '我不想为了查一个概念就离开当前这页，回来的时候思路已经断了。',
      en: 'I do not want to leave the current page to check one concept and lose my train of thought.',
    },
    need: {
      cn: '不离开纸面就能获得解释，并把问题沉淀成复习队列。',
      en: 'Get explanations without leaving paper and turn questions into a review queue.',
    },
    loop: {
      cn: '圈出题目后，投影直接给出简短解释，并把问题保存成复习提醒。',
      en: 'After circling a question, projection gives a short explanation and saves it as a review reminder.',
    },
  },
  {
    role: { cn: '设计师', en: 'Designer' },
    name: { cn: '周岚，29 岁，工业设计师', en: 'Zhou Lan, 29, industrial designer' },
    image: '/projects/projecto/images/persona-designer.jpg',
    scene: {
      cn: '样机评审前 / 草图与材质样本对照',
      en: 'Before prototype review / comparing sketches and samples',
    },
    quote: {
      cn: '修改意见往往发生在样机旁边，离开桌面后就很难说清我当时指的是哪一处。',
      en: 'Feedback happens beside the prototype; after leaving the desk it is hard to recover what I pointed at.',
    },
    need: {
      cn: '把物理样机上的反馈和后续修改动作绑定起来。',
      en: 'Bind feedback on physical prototypes to next design actions.',
    },
    loop: {
      cn: '指向样机后，ProjecTo 标出位置、记录设计理由，并把下一步动作留在桌面记忆里。',
      en: 'After pointing to a prototype, ProjecTo marks the location, records rationale, and keeps next steps in desk memory.',
    },
  },
]

const VALIDATION_NOTES = [
  {
    value: '8',
    label: { cn: '情境访谈', en: 'Contextual interviews' },
    body: {
      cn: '聚焦纸张、样品、临时笔记和电脑之间的切换，而不是泛泛询问是否需要机器人。',
      en: 'Focused on switching between paper, samples, notes, and laptop rather than asking whether people wanted a robot.',
    },
  },
  {
    value: '16',
    label: { cn: '任务走查', en: 'Task walkthroughs' },
    body: {
      cn: '围绕纸质阅读、物品定位、笔记归档三套闭环观察输入、投影反馈和恢复动作。',
      en: 'Observed input, projected feedback, and recovery across paper reading, object locating, and note archiving.',
    },
  },
  {
    value: '28',
    label: { cn: '异常案例记录', en: 'Failure-case notes' },
    body: {
      cn: '被归为标定漂移、误识别、投影遮挡、语音歧义、隐私与安全五类。',
      en: 'Grouped into calibration drift, misdetection, projection occlusion, speech ambiguity, and privacy/safety.',
    },
  },
]

const CONSTRAINTS = [
  {
    label: { cn: 'Agent 边界', en: 'Agent boundary' },
    body: {
      cn: 'v1 是任务状态机 + 工具路由器；LLM/VLM planner 被设计成下一版可替换模块。',
      en: 'v1 is a task state machine plus tool router; LLM/VLM planning is a replaceable v2 module.',
    },
  },
  {
    label: { cn: '空间稳定性', en: 'Spatial stability' },
    body: {
      cn: '长时间运行会产生轻微投影漂移，推动下一版转向低重心台灯形态。',
      en: 'Longer runs introduce projection drift, pushing the next form toward a lower-center lamp-like base.',
    },
  },
  {
    label: { cn: '安全与隐私', en: 'Safety & privacy' },
    body: {
      cn: '投影亮度、摄像头常驻和机械臂误动作需要清晰状态提示与可见暂停控制。',
      en: 'Projection brightness, always-on sensing, and arm misfires need clear state signals and visible pause controls.',
    },
  },
]

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  )
}

function ChevronIcon({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      {direction === 'left' ? <path d="m15 18-6-6 6-6" /> : <path d="m9 18 6-6-6-6" />}
    </svg>
  )
}

function SectionLabel({ children }: { children: string }) {
  return (
    <MotionPreset fade blur slide={{ direction: 'down', offset: 30 }}>
      <TextShimmer className="matter-section-label" duration={1.75}>
        {children}
      </TextShimmer>
    </MotionPreset>
  )
}

function ProjectoSnapshot({ lang }: { lang: Lang }) {
  return (
    <section className="matter-section snapshot-framework" aria-labelledby="projecto-snapshot-title">
      <div className="matter-container snapshot-grid">
        <div className="snapshot-copy">
          <SectionLabel>PROJECT SNAPSHOT</SectionLabel>
          <MotionPreset
            component="h2"
            id="projecto-snapshot-title"
            className="matter-heading snapshot-heading"
            fade
            blur
            slide={{ direction: 'down', offset: 42 }}
            delay={0.08}
          >
            {lang === 'cn'
              ? 'ProjecTo 让 AI 进入真实桌面工作流。'
              : 'ProjecTo brings AI into real desk workflows.'}
          </MotionPreset>
          <MotionPreset
            component="p"
            className="matter-lede"
            fade
            blur
            slide={{ direction: 'down', offset: 42 }}
            delay={0.16}
          >
            {lang === 'cn'
              ? '它把纸张、手势、样品和屏幕共同存在的工作现场视为输入，让 AI 感知桌面语境、调用合适工具，并把反馈投回用户正在处理的物体旁边。'
              : 'It treats a desk of paper, gestures, samples, and screens as input, allowing AI to perceive context, call the right tools, and return feedback beside the object being handled.'}
          </MotionPreset>

          <div className="snapshot-card-grid">
            {SNAPSHOT_CARDS.map((item, index) => (
              <MotionPreset
                key={t(lang, item.label)}
                className="snapshot-info-card"
                fade
                blur
                slide={{ direction: 'down', offset: 32 }}
                delay={0.18 + index * 0.06}
              >
                <span>{t(lang, item.label)}</span>
                <strong>{t(lang, item.value)}</strong>
              </MotionPreset>
            ))}
          </div>
        </div>

        <MotionPreset
          className="snapshot-cover-card"
          fade
          blur
          zoom={{ initialScale: 0.96, scale: 1 }}
          delay={0.16}
        >
          <img
            src={projectoProject.coverImage}
            alt={lang === 'cn' ? 'ProjecTo 桌面 AI 原型封面图' : 'ProjecTo desktop AI prototype cover image'}
            width={2752}
            height={1536}
            loading="lazy"
          />
          <div className="snapshot-cover-caption">
            <span>PROJECTO / 2025</span>
            <strong>{lang === 'cn' ? '桌面 AI 原型研究' : 'Desktop AI prototype study'}</strong>
          </div>
        </MotionPreset>
      </div>
    </section>
  )
}

function ProjectoUseCases({ lang }: { lang: Lang }) {
  const [current, setCurrent] = useState(0)
  const active = USE_CASES[current] ?? USE_CASES[0]
  const previous = () => setCurrent((value) => (value - 1 + USE_CASES.length) % USE_CASES.length)
  const next = () => setCurrent((value) => (value + 1) % USE_CASES.length)

  return (
    <section className="matter-section use-case-framework" aria-labelledby="projecto-use-cases-title">
      <div className="matter-container use-case-layout">
        <div className="use-case-copy">
          <SectionLabel>USE CASES</SectionLabel>
          <MotionPreset
            component="h2"
            id="projecto-use-cases-title"
            className="matter-heading"
            fade
            blur
            slide={{ direction: 'down', offset: 42 }}
            delay={0.08}
          >
            {lang === 'cn'
              ? '把桌面上的三类高频任务收束成可运行闭环。'
              : 'Three desk tasks become bounded, runnable loops.'}
          </MotionPreset>
          <MotionPreset
            component="p"
            className="matter-lede"
            fade
            blur
            slide={{ direction: 'down', offset: 42 }}
            delay={0.16}
          >
            {lang === 'cn'
              ? 'ProjecTo 将纸质阅读、物品定位与笔记归档组织成三类可切换的桌面能力。每个闭环都从真实桌面输入开始，并把反馈投回纸张、物体或笔记所在的位置。'
              : 'ProjecTo organizes paper reading, object locating, and note archiving into three switchable desk capabilities. Each loop starts from physical desk input and returns feedback beside the paper, object, or note in context.'}
          </MotionPreset>

          <div
            className="use-case-pills"
            role="tablist"
            aria-label={lang === 'cn' ? '核心用例' : 'Core use cases'}
          >
            {USE_CASES.map((item, index) => (
              <button
                key={t(lang, item.badge)}
                className={current === index ? 'is-active' : ''}
                type="button"
                role="tab"
                aria-selected={current === index}
                onClick={() => setCurrent(index)}
              >
                {t(lang, item.badge)}
              </button>
            ))}
          </div>

          <div className="use-case-controls">
            <MatterButton
              size="icon"
              onClick={previous}
              aria-label={lang === 'cn' ? '上一个用例' : 'Previous use case'}
            >
              <ChevronIcon direction="left" />
            </MatterButton>
            <MatterButton
              size="icon"
              onClick={next}
              aria-label={lang === 'cn' ? '下一个用例' : 'Next use case'}
            >
              <ChevronIcon direction="right" />
            </MatterButton>
          </div>
        </div>

        <MotionPreset
          className="use-case-visual-card"
          fade
          blur
          slide={{ direction: 'down', offset: 44 }}
          delay={0.14}
        >
          <div className="use-case-image-wrap">
            <img
              key={`${active.image}-backdrop`}
              className="use-case-media-backdrop"
              src={active.image}
              alt=""
              loading="lazy"
              aria-hidden
            />
            <div className="use-case-media-stage">
              <img
                key={`${active.image}-foreground`}
                className="use-case-media-foreground"
                src={active.image}
                alt={t(lang, active.title)}
                loading="lazy"
              />
            </div>
          </div>
          <div className="use-case-overlay">
            <span>
              {String(current + 1).padStart(2, '0')} / {t(lang, active.badge)}
            </span>
            <h3>{t(lang, active.title)}</h3>
            <p>{t(lang, active.quote)}</p>
            <ArrowIcon />
          </div>
        </MotionPreset>
      </div>
    </section>
  )
}

function ProjectoSystem({ lang }: { lang: Lang }) {
  const [activeGroup, setActiveGroup] = useState(2)
  const group = SYSTEM_GROUPS[activeGroup] ?? SYSTEM_GROUPS[0]

  return (
    <section className="matter-section system-framework" aria-labelledby="projecto-system-title">
      <div className="matter-container system-layout">
        <div className="system-left">
          <SectionLabel>SYSTEM FRAMEWORK</SectionLabel>
          <MotionPreset
            component="h2"
            id="projecto-system-title"
            className="system-rotator"
            fade
            blur
            slide={{ direction: 'down', offset: 48 }}
          >
            <span>{lang === 'cn' ? '我们让它' : 'We make it'}</span>
            <strong>{t(lang, group.group)}</strong>
          </MotionPreset>
          <MotionPreset
            component="p"
            className="matter-lede"
            fade
            blur
            slide={{ direction: 'down', offset: 36 }}
            delay={0.08}
          >
            {t(lang, group.title)}
          </MotionPreset>
          <div className="system-chip-row">
            {group.items.map((item) => (
              <span key={t(lang, item)}>{t(lang, item)}</span>
            ))}
          </div>
        </div>

        <MotionPreset
          className="system-right"
          fade
          blur
          slide={{ direction: 'down', offset: 48 }}
          delay={0.08}
        >
          <div className="system-group-list">
            {SYSTEM_GROUPS.map((item, index) => (
              <button
                key={t(lang, item.group)}
                className={activeGroup === index ? 'is-active' : ''}
                type="button"
                onClick={() => setActiveGroup(index)}
              >
                <span>{String(index + 1).padStart(2, '0')}</span>
                <strong>{t(lang, item.group)}</strong>
                <small>{t(lang, item.title)}</small>
              </button>
            ))}
          </div>
        </MotionPreset>
      </div>

      <MotionPreset
        className="matter-container system-diagram-card"
        fade
        blur
        slide={{ direction: 'down', offset: 42 }}
        delay={0.12}
      >
        <div className="system-diagram-copy">
          <span>SYSTEM MAP</span>
          <strong>
            {lang === 'cn'
              ? '感知、计算、投影与执行的闭环'
              : 'Perception, computation, projection, and execution loop'}
          </strong>
        </div>
        <div className="system-diagram-stage">
          <img
            src="/projects/projecto/images/system-routing-framework.png"
            alt={
              lang === 'cn'
                ? 'ProjecTo 系统框架图，展示感知、计算、投影和执行模块之间的路由关系'
                : 'ProjecTo system framework diagram showing routing between perception, computation, projection, and execution modules'
            }
            width={469}
            height={510}
            loading="lazy"
          />
        </div>
      </MotionPreset>

      <div className="matter-container pipeline-card">
        {PIPELINE_STEPS.map((step, index) => (
          <MotionPreset
            key={step.code}
            className="pipeline-step"
            fade
            blur
            slide={{ direction: 'down', offset: 34 }}
            delay={index * 0.045}
          >
            <span>{step.code}</span>
            <strong>{t(lang, step.title)}</strong>
            <p>{t(lang, step.body)}</p>
          </MotionPreset>
        ))}
      </div>
    </section>
  )
}

function PojiSection({ lang }: { lang: Lang }) {
  return (
    <section className="matter-section poji-framework" aria-labelledby="projecto-poji-title">
      <div className="matter-container poji-layout">
        <MotionPreset className="poji-avatar-panel" fade blur slide={{ direction: 'down', offset: 50 }}>
          <div className="poji-avatar-stage">
            <img
              src="/projects/projecto/images/poji-avatar.png"
              alt={
                lang === 'cn'
                  ? 'Poji，ProjecTo 的卡通形象和数字精灵'
                  : 'Poji, the cartoon and agent persona for ProjecTo'
              }
              width={1109}
              height={1536}
              loading="lazy"
            />
          </div>
          <div className="poji-avatar-copy">
            <span>POJI</span>
            <strong>{lang === 'cn' ? '可见的 Agent 角色' : 'Visible agent persona'}</strong>
            <p>
              {lang === 'cn'
                ? 'Poji 把系统状态转译成眼神、姿态和短反馈，让用户知道它正在看、正在理解、正在行动。'
                : 'Poji translates system state into eyes, posture, and short feedback so users know when it is seeing, understanding, and acting.'}
            </p>
          </div>
          <div className="poji-concept-video-card">
            <LoopVideo src={POJI_CONCEPT_VIDEO.video} label={t(lang, POJI_CONCEPT_VIDEO.label)} />
            <div className="poji-concept-video-copy">
              <span>{t(lang, POJI_CONCEPT_VIDEO.label)}</span>
              <strong>{t(lang, POJI_CONCEPT_VIDEO.title)}</strong>
            </div>
          </div>
        </MotionPreset>

        <div className="poji-copy">
          <SectionLabel>AGENT CHARACTER</SectionLabel>
          <MotionPreset
            component="h2"
            id="projecto-poji-title"
            className="matter-heading"
            fade
            blur
            slide={{ direction: 'down', offset: 44 }}
            delay={0.08}
          >
            {lang === 'cn'
              ? '角色不是额外包装，而是桌面 AI 可被信任的一部分。'
              : 'The character is not packaging; it is part of making desk AI trustworthy.'}
          </MotionPreset>
          <MotionPreset
            component="p"
            className="matter-lede"
            fade
            blur
            slide={{ direction: 'down', offset: 44 }}
            delay={0.14}
          >
            {lang === 'cn'
              ? '当摄像头、投影和机械臂同时存在时，用户需要明确知道系统处在什么状态。Poji 让抽象的 agent-like pipeline 变成一个可以被观察、等待和打断的桌面伙伴。'
              : 'When camera, projection, and arm motion coexist, users need clear state signals. Poji turns an abstract agent-like pipeline into a desk companion that can be observed, waited for, and interrupted.'}
          </MotionPreset>

          <div className="poji-media-grid">
            {POJI_MEDIA.map((item, index) => (
              <MotionPreset
                key={item.video}
                className="poji-media-card"
                fade
                blur
                slide={{ direction: 'down', offset: 34 }}
                delay={0.2 + index * 0.06}
              >
                <LoopVideo src={item.video} label={t(lang, item.label)} />
                <div>
                  <span>
                    {item.code} / {t(lang, item.label)}
                  </span>
                  <strong>{t(lang, item.title)}</strong>
                </div>
              </MotionPreset>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function ProcessSection({ lang }: { lang: Lang }) {
  return (
    <section className="matter-section process-framework" aria-labelledby="projecto-process-title">
      <div className="matter-container process-heading-row">
        <div>
          <SectionLabel>PROCESS LOG</SectionLabel>
          <MotionPreset
            component="h2"
            id="projecto-process-title"
            className="matter-heading"
            fade
            blur
            slide={{ direction: 'down', offset: 44 }}
            delay={0.08}
          >
            {lang === 'cn' ? '过程展示' : 'Process showcase'}
          </MotionPreset>
        </div>
        <MotionPreset
          component="p"
          className="matter-lede"
          fade
          blur
          slide={{ direction: 'down', offset: 44 }}
          delay={0.14}
        >
          {lang === 'cn'
            ? '这一组过程影像记录了 ProjecTo 的关键开发阶段：投影闭环、状态联调、机械姿态、现场验证、结构装配、识别界面与投影模组改装，呈现原型从概念到可运行系统的形成过程。'
            : "This process record documents ProjecTo's key development stages: projection loops, state tuning, arm poses, field validation, assembly, recognition UI, and projector-module modification, tracing the prototype from concept to working system."}
        </MotionPreset>
      </div>

      <div
        className="matter-container process-rail"
        aria-label={lang === 'cn' ? '真实过程素材' : 'Real process media'}
      >
        {PROCESS_MEDIA.map((item, index) => {
          const displayCode = String(index + 1).padStart(2, '0')

          return (
            <MotionPreset
              key={`${item.code}-${item.src}`}
              className={`process-card process-${item.orientation}${index < 2 ? ' is-featured' : ''}`}
              fade
              blur
              slide={{ direction: 'down', offset: 38 }}
              delay={index * 0.035}
            >
              <div className="process-media-frame">
                {item.type === 'video' ? (
                  <video
                    src={item.src}
                    poster={item.poster}
                    muted
                    loop
                    playsInline
                    controls
                    preload="none"
                    aria-label={t(lang, item.title)}
                  />
                ) : (
                  <img
                    src={item.src}
                    alt={t(lang, item.title)}
                    width={item.width}
                    height={item.height}
                    loading="lazy"
                  />
                )}
              </div>
              <div className="process-card-copy">
                <span>{displayCode}</span>
                <strong>{t(lang, item.title)}</strong>
                <p>{t(lang, item.body)}</p>
              </div>
            </MotionPreset>
          )
        })}
      </div>
    </section>
  )
}

function ProjectBackgroundSection({ lang }: { lang: Lang }) {
  const contextItems =
    lang === 'cn'
      ? ['纸张资料', '实体样品', '手势指向', '临时笔记']
      : ['Paper documents', 'Physical samples', 'Pointing gestures', 'Temporary notes']

  return (
    <section
      className="matter-section project-background-framework"
      aria-label={lang === 'cn' ? '项目背景' : 'Project Background'}
    >
      <div className="matter-container project-background-layout">
        <div className="project-background-copy">
          <SectionLabel>{lang === 'cn' ? '项目背景' : 'PROJECT BACKGROUND'}</SectionLabel>
          <MotionPreset
            component="h2"
            className="matter-heading"
            fade
            blur
            slide={{ direction: 'down', offset: 44 }}
            delay={0.08}
          >
            {lang === 'cn'
              ? '真实桌面工作，不会整齐地发生在屏幕里。'
              : 'Real desk work rarely happens neatly inside a screen.'}
          </MotionPreset>
          <MotionPreset
            component="p"
            className="matter-lede"
            fade
            blur
            slide={{ direction: 'down', offset: 44 }}
            delay={0.14}
          >
            {lang === 'cn'
              ? '法律工作者、学生和设计师都会把关键信息摊在桌面上：纸张、样品、手写笔记、屏幕资料和临时想法同时存在。ProjecTo 从这个混合现场出发，探索 AI 如何看见真实桌面、理解指向关系，并把反馈投回用户正在处理的物体旁边。'
              : 'Legal workers, students, and designers all spread critical context across the desk: paper, samples, handwritten notes, screen references, and temporary thoughts coexist. ProjecTo starts from that mixed workspace and explores how AI can see the physical desk, understand pointing, and return feedback beside the object being handled.'}
          </MotionPreset>
          <MotionPreset
            className="project-background-tags"
            fade
            blur
            slide={{ direction: 'down', offset: 28 }}
            delay={0.2}
          >
            {contextItems.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </MotionPreset>
        </div>

        <MotionPreset
          className="project-background-visual"
          fade
          blur
          slide={{ direction: 'down', offset: 46 }}
          delay={0.1}
        >
          <img
            src="/projects/projecto/images/background.jpg"
            alt={lang === 'cn' ? 'ProjecTo 桌面工作背景图' : 'ProjecTo desk work background'}
            width={1706}
            height={1279}
            loading="lazy"
          />
          <span className="project-background-pin screen">screen</span>
          <span className="project-background-pin paper">paper</span>
          <span className="project-background-pin note">notes</span>
          <span className="project-background-pin sample">sample</span>
        </MotionPreset>
      </div>
    </section>
  )
}

function PersonasSection({ lang }: { lang: Lang }) {
  const [active, setActive] = useState(0)
  const currentPersona = PERSONAS[active] ?? PERSONAS[0]

  return (
    <section className="matter-section personas-framework" aria-labelledby="projecto-personas-title">
      <div className="matter-container personas-layout">
        <div className="personas-copy">
          <SectionLabel>REAL USERS</SectionLabel>
          <MotionPreset
            component="h2"
            id="projecto-personas-title"
            className="matter-heading"
            fade
            blur
            slide={{ direction: 'down', offset: 44 }}
            delay={0.08}
          >
            {lang === 'cn'
              ? '他们都需要弥补数字桌面和物理桌面的鸿沟。'
              : 'Three personas grounded in desk behavior, not abstract audience labels.'}
          </MotionPreset>
          <MotionPreset
            component="p"
            className="matter-lede"
            fade
            blur
            slide={{ direction: 'down', offset: 44 }}
            delay={0.14}
          >
            {lang === 'cn'
              ? '法律工作者、学生和设计师都依赖纸张、指向、样品和临时判断；区别在于他们要保存的上下文和之后要继续的任务不同。'
              : 'Legal workers, students, and designers all rely on paper, pointing, samples, and temporary judgment; what differs is the context they need to preserve and the next task they need to continue.'}
          </MotionPreset>
          <div
            className="persona-selector"
            role="tablist"
            aria-label={lang === 'cn' ? '用户画像' : 'Personas'}
          >
            {PERSONAS.map((persona, index) => (
              <button
                key={t(lang, persona.role)}
                type="button"
                className={active === index ? 'is-active' : ''}
                role="tab"
                aria-selected={active === index}
                onClick={() => setActive(index)}
              >
                <span>{String(index + 1).padStart(2, '0')}</span>
                {t(lang, persona.role)}
              </button>
            ))}
          </div>
        </div>

        <MotionPreset
          className="persona-feature-card"
          fade
          blur
          slide={{ direction: 'down', offset: 44 }}
          delay={0.12}
        >
          <div className="persona-image">
            <img
              key={currentPersona.image}
              src={currentPersona.image}
              alt={t(lang, currentPersona.name)}
              loading="lazy"
            />
          </div>
          <div className="persona-details">
            <span>{t(lang, currentPersona.role)}</span>
            <h3>{t(lang, currentPersona.name)}</h3>
            <blockquote>“{t(lang, currentPersona.quote)}”</blockquote>
            <dl>
              <div>
                <dt>{lang === 'cn' ? '场景' : 'Scene'}</dt>
                <dd>{t(lang, currentPersona.scene)}</dd>
              </div>
              <div>
                <dt>{lang === 'cn' ? '需求' : 'Need'}</dt>
                <dd>{t(lang, currentPersona.need)}</dd>
              </div>
              <div>
                <dt>{lang === 'cn' ? '闭环' : 'Loop'}</dt>
                <dd>{t(lang, currentPersona.loop)}</dd>
              </div>
            </dl>
          </div>
        </MotionPreset>
      </div>
    </section>
  )
}

function ValidationSection({ lang }: { lang: Lang }) {
  return (
    <section className="matter-section validation-framework" aria-labelledby="projecto-validation-title">
      <div className="matter-container validation-layout">
        <div className="validation-copy">
          <SectionLabel>VALIDATION & LIMITS</SectionLabel>
          <MotionPreset
            component="h2"
            id="projecto-validation-title"
            className="matter-heading"
            fade
            blur
            slide={{ direction: 'down', offset: 44 }}
            delay={0.08}
          >
            {lang === 'cn'
              ? '系统能力被限定在可解释、可验证的桌面闭环内。'
              : 'The system is scoped to explainable, verifiable desk loops.'}
          </MotionPreset>
          <MotionPreset
            component="p"
            className="matter-lede"
            fade
            blur
            slide={{ direction: 'down', offset: 44 }}
            delay={0.14}
          >
            {lang === 'cn'
              ? 'ProjecTo v1 被定义为受约束的多模态桌面管线：系统感知桌面、解析明确意图、选择相应工具并返回可见反馈。它刻意限制在固定任务闭环内，以保证交互过程可解释、可暂停、可验证。'
              : 'ProjecTo v1 is defined as a bounded multimodal desktop pipeline: it perceives the desk, parses explicit intent, selects the appropriate tool, and returns visible feedback. Its scope stays inside fixed task loops so the interaction remains explainable, pausable, and verifiable.'}
          </MotionPreset>
        </div>

        <MotionPreset
          className="validation-image-card"
          fade
          blur
          slide={{ direction: 'down', offset: 44 }}
          delay={0.12}
        >
          <img
            src="/projects/projecto/images/validation-evidence.png"
            alt={lang === 'cn' ? 'ProjecTo 验证证据图' : 'ProjecTo validation evidence'}
            width={1536}
            height={1024}
            loading="lazy"
          />
        </MotionPreset>
      </div>

      <div className="matter-container validation-notes">
        {VALIDATION_NOTES.map((item, index) => (
          <MotionPreset
            key={t(lang, item.label)}
            className="validation-note"
            fade
            blur
            slide={{ direction: 'down', offset: 34 }}
            delay={index * 0.06}
          >
            <span>{item.value}</span>
            <strong>{t(lang, item.label)}</strong>
            <p>{t(lang, item.body)}</p>
          </MotionPreset>
        ))}
      </div>

      <div className="matter-container constraints-row">
        {CONSTRAINTS.map((item, index) => (
          <MotionPreset
            key={t(lang, item.label)}
            className="constraint-card"
            fade
            blur
            slide={{ direction: 'down', offset: 34 }}
            delay={0.1 + index * 0.06}
          >
            <strong>{t(lang, item.label)}</strong>
            <p>{t(lang, item.body)}</p>
          </MotionPreset>
        ))}
      </div>
    </section>
  )
}

function ClosingSection({ lang }: { lang: Lang }) {
  return (
    <section className="matter-section closing-framework" aria-labelledby="projecto-closing-title">
      <div className="matter-container closing-card">
        <img
          src="/projects/projecto/images/reflection-desk.png"
          alt={lang === 'cn' ? 'ProjecTo 桌面反思图' : 'ProjecTo reflection desk image'}
          width={1672}
          height={941}
          loading="lazy"
        />
        <div className="closing-content">
          <MotionPreset fade blur slide={{ direction: 'down', offset: 40 }}>
            <TextShimmer className="matter-section-label" duration={1.75}>
              REFLECTION
            </TextShimmer>
          </MotionPreset>
          <MotionPreset
            component="h2"
            id="projecto-closing-title"
            className="matter-heading"
            fade
            blur
            slide={{ direction: 'down', offset: 44 }}
            delay={0.08}
          >
            {lang === 'cn'
              ? 'ProjecTo 的价值不是替代桌面，而是把 AI 放回真实工作发生的位置。'
              : 'ProjecTo does not replace the desk; it puts AI back where real work happens.'}
          </MotionPreset>
          <MotionPreset
            component="p"
            className="matter-lede"
            fade
            blur
            slide={{ direction: 'down', offset: 44 }}
            delay={0.14}
          >
            {lang === 'cn'
              ? '后续迭代将聚焦投影定位稳定性、可见隐私控制和低重心硬件形态，让这个多模态闭环进一步接近可长期共处的桌面产品。'
              : 'Future iterations will focus on projection alignment stability, visible privacy controls, and a lower-center hardware form, bringing the multimodal loop closer to a long-term desk product.'}
          </MotionPreset>
          <MatterButton
            size="lg"
            onClick={(event) =>
              event.currentTarget.closest('dialog')?.scrollTo({
                top: 0,
                behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
              })
            }
          >
            {lang === 'cn' ? '回到开头' : 'Back to top'}
            <ArrowIcon />
          </MatterButton>
        </div>
      </div>
    </section>
  )
}

export default function ProjectoMatterStory() {
  const { lang } = useLang()

  return (
    <>
      <RobotArmHero project={projectoProject} />
      <section className="projecto-matter-root">
        <ProjectBackgroundSection lang={lang} />
        <PersonasSection lang={lang} />
        <ProjectoSnapshot lang={lang} />
        <ProjectoUseCases lang={lang} />
        <ProjectoSystem lang={lang} />
        <PojiSection lang={lang} />
        <ProcessSection lang={lang} />
        <ValidationSection lang={lang} />
        <ClosingSection lang={lang} />
      </section>
    </>
  )
}
