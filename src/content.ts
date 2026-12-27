import { projectoProject } from './projecto/project'

export type Language = 'zh' | 'en'
type CaseCopy = {
  category: string
  role: string
  question: string
  context: string
  decision: string
  result: string
}
type Project = {
  id: string
  name: string
  concept: boolean
  dates: string
  tech: string
} & Record<Language, CaseCopy>

const portfolio: Project[] = [
  {
    id: 'bevolution',
    name: 'Bevolution',
    concept: true,
    dates: '2026.06 — 09',
    tech: 'SO101 / PiPER / ACT / SmolVLA',
    zh: {
      category: '机器人 AI 开发平台',
      role: '白泽汇智 · 技术产品经理实习生',
      question: '第一次接触机械臂，能不能三步就连上？',
      context:
        '初学者想教机械臂完成一个动作，却要先在终端里手动执行多段命令。设备有没有连上、哪一步出了错，都很难判断。',
      decision:
        '我把设备接入、数据采集、模型训练和仿真验证串成一条学习路径。连接时，把原来的命令封装为分步按钮，每一步都给出状态提示，再引导用户继续。',
      result:
        '在原型里，设备连接从 8 个操作节点简化为 3 个核心步骤。我负责 6 个模块、30 多项功能的设计，并参与机械臂和训练模型的接入选型。',
    },
    en: {
      category: 'Robot learning platform',
      role: 'Technical Product Intern · Baize Huizhi',
      question: 'Can a beginner connect a robot arm in three steps?',
      context:
        'Before teaching the arm a single motion, newcomers had to run a series of terminal commands. It was hard to tell whether the arm was connected or where the process had gone wrong.',
      decision:
        'I mapped a path from device setup through data collection and model training to simulation. I turned command sequences into guided actions, with feedback at each step.',
      result:
        'The prototype reduced device setup from eight actions to three core steps. I designed six modules and over 30 features and helped evaluate which arms and training models to support.',
    },
  },
  {
    id: 'bondnote',
    name: 'BondNote',
    concept: true,
    dates: '2025.07 — 09',
    tech: 'ESP32 / TFT / Node.js / WebSocket / MongoDB',
    zh: {
      category: '成对互联手写设备',
      role: '产品负责人 · 硬件原型',
      question: '隔着很远，怎么让家人看到你写字的过程？',
      context:
        '在十多次访谈中，我听到一个两难的选择。发消息方便，却很难传递情绪。开视频能看见彼此，又需要两个人同时有空。',
      decision:
        '我把想法做成一对手写设备。一端落笔，另一端就逐笔显示，错过了也能回放。我比较了墨水屏和 TFT 的响应，选用 TFT 触控屏，并用 WebSocket 在两端传递坐标。',
      result:
        '为了让弱网下的笔画更连贯，我用轻量坐标和贝塞尔曲线平滑笔迹，单次传输数据量减少约 90%。试用者觉得提醒太突然、机身偏厚，我们据此调整了灯光和内部布线。',
    },
    en: {
      category: 'Connected handwriting devices',
      role: 'Product lead · Hardware prototype',
      question: 'What if someone far away could watch you write?',
      context:
        'Across more than ten interviews, a tension kept surfacing. Text was convenient but felt impersonal. Video felt intimate but required both people to be free at the same time.',
      decision:
        'I designed paired devices that mirror handwriting stroke by stroke and replay it later. After comparing e-paper and TFT displays, I chose a TFT touchscreen and used WebSocket to transmit coordinates.',
      result:
        'Compact coordinates and Bézier smoothing cut the data per transmission by about 90%. Testers also found the light abrupt and the enclosure thick, so we softened the light and rerouted the wiring.',
    },
  },
  {
    id: 'bandroid',
    name: 'Bandroid',
    concept: true,
    dates: '2026.06 — 09',
    tech: 'Figma / SLAM / Multi-robot scheduling',
    zh: {
      category: '多机器人巡检管控平台',
      role: '白泽汇智 · 技术产品经理实习生',
      question: '多台机器人在巡检，下一步该看哪里？',
      context:
        '原平台能配置设备，也能执行任务，但各项功能分散在不同入口。要完成一趟巡检，操作员需要自己把任务、点位和机器人对应起来。',
      decision:
        '我把地图设为操作入口。从创建任务、配置巡检点、分配机器人，到监控执行和处理异常，围绕同一张地图明确每一步要看什么、能做什么。',
      result:
        '参与平台 2.0 重构时，我设计了任务、设备、导航和远控等 8 个以上模块的衔接，交付产品需求文档和 60 多页原型，并与研发梳理建图、语义地图和多机分配的实现边界。',
    },
    en: {
      category: 'Robot fleet management',
      role: 'Technical Product Intern · Baize Huizhi',
      question: 'Where should an operator look during a fleet inspection?',
      context:
        'The platform could configure devices and run tasks, but the features lived in separate places. Operators had to piece together the relationship between routes, checkpoints and robots.',
      decision:
        'I made the map the starting point. Operators could plan a task, configure stops, assign robots, follow progress and handle exceptions in the same spatial context.',
      result:
        'For the 2.0 redesign, I connected eight-plus modules, delivered a requirements document and over 60 prototype screens, and scoped mapping and task allocation with engineers.',
    },
  },
  {
    id: 'pomodozone',
    name: 'PomodoZone',
    concept: true,
    dates: '2024.11 — 2025.01',
    tech: 'Arduino / LCD / LED',
    zh: {
      category: '环境感知专注计时器',
      role: '独立产品负责人 · 硬件原型',
      question: '开始专注，为什么还得先拿起手机？',
      context: '打开计时应用时，屏幕上的消息也会一起出现。我想把开始专注的动作换成放下手机。',
      decision:
        '我用超声波传感器判断手机是否就位，让屏幕、灯带和声音共同提示进度。在真实学习场景里完成两轮、共 54 人次测试后，又调整了音量、灯光进度和防误触机制。',
      result:
        '在深度体验环节，83% 的用户认为它比手机应用更容易帮助自己进入专注状态。迭代后，反馈自然度评分由 3.5 升至 4.2，继续使用意愿由 3.8 升至 4.4。',
    },
    en: {
      category: 'Sensor-based focus timer',
      role: 'Independent product lead · Hardware prototype',
      question: 'Why pick up your phone to start focusing?',
      context:
        'Opening a timer app also exposes you to messages on the screen. I wanted the act of putting the phone down to start the session.',
      decision:
        'An ultrasonic sensor detects the phone. Light, sound and a small display show progress. Across 54 test sessions in two rounds, I refined volume, progress lighting and accidental trigger prevention.',
      result:
        'In the in-depth trial, 83% said the device made focusing easier than a phone app. After iteration, naturalness of feedback rose from 3.5 to 4.2 and intent to keep using it from 3.8 to 4.4.',
    },
  },
  {
    id: 'greenrhythm',
    name: 'GreenRhythm',
    concept: true,
    dates: '2025.02 — 04',
    tech: 'Arduino MKR WiFi 1010 / NeoPixel / MQTT',
    zh: {
      category: '智能植物养护系统',
      role: '独立产品负责人 · 物联网原型',
      question: '到了浇水的日子，土壤真的缺水吗？',
      context:
        '新手常常按日历浇水，浇了多少又只能凭感觉。我希望提醒既能配合人的日程，也能反映植物的实际状态。',
      decision:
        '我把操作拆成设定周期、到期提醒、湿度校验三个步骤。用户用键盘设定周期，土壤传感器读取湿度，灯带给出状态反馈。主控与显示模块通过 MQTT 通信。',
      result:
        '在两周试运行里，我反复检查提醒是否按时触发、湿度阈值是否可信，以及每次浇水后状态能否正确重置，再据此调整阈值和操作顺序。',
    },
    en: {
      category: 'Connected plant care',
      role: 'Independent product lead · IoT prototype',
      question: 'It’s watering day. Is the soil actually dry?',
      context:
        'New plant owners often water by the calendar and gauge the amount by feel. I wanted a reminder that respected a routine and responded to the soil.',
      decision:
        'I designed three steps. Set a schedule on the keypad, get a reminder, then check moisture through a light strip. MQTT separates the controller from the display.',
      result:
        'During a two-week trial I checked reminder timing, moisture thresholds and whether the state reset after watering. I used the findings to refine the thresholds and the order of actions.',
    },
  },
]

export type LocalProject = Project & CaseCopy

export const projectsFor = (language: Language) => [
  {
    id: projectoProject.id,
    name: projectoProject.name,
    category: language === 'zh' ? '多模态桌面 AI 助手' : 'Multimodal desktop copilot',
    layout: 'projecto' as const,
  },
  ...portfolio.map((p) => ({ ...p, ...p[language], layout: 'standard' as const })),
]
export const site = {
  phone: '+86 155 1181 2772',
  email: 'JennieHao1688@outlook.com',
  github: 'hml1688',
}
