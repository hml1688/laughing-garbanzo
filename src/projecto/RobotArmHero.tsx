import { useEffect, useRef, useState } from "react"
import type { CSSProperties } from "react"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"
import { useLang } from "./LanguageContext"
import { MotionPreset } from "./matter/MotionPreset"
import type { Project } from "./project"

const COPY = {
  title: {
    en: "Let AI step onto the desk.",
    cn: "让 AI 走上桌面。",
  },
  definition: {
    en: "ProjecTo is a multimodal copilot prototype for the desk.",
    cn: "ProjecTo 是桌面上的多模态 Copilot 原型。",
  },
  role:        { en: "Project roles", cn: "项目分工" },
  year:        { en: "Year",        cn: "年份" },
  disciplines: { en: "Functions", cn: "功能" },
  tagline:  {
    en: "It combines a robotic arm, projector, camera, speech recognition, and vision models into one desktop device, then routes bounded tasks into projection, arm motion, and saved reminders.",
    cn: "它将机械臂、投影仪、摄像头、语音识别和视觉模型集成到一台桌面设备中，让 AI 能够看见桌面内容、理解用户意图，并通过投影标注与机械臂动作给出反馈。",
  },
  poseFree:    { en: "Free",    cn: "自由" },
  poseRest:    { en: "Rest",    cn: "休息" },
  poseStand:   { en: "Stand",   cn: "站立" },
  poseExtend:  { en: "Extend",  cn: "伸展" },
  demoOn:       { en: "Run Notes",  cn: "运行笔记" },
  demoOff:      { en: "Stop Notes", cn: "停止笔记" },
  demoLabel:    { en: "Notes",      cn: "笔记" },
  sceneProject: { en: "Project",    cn: "投影" },
  sceneScreen:  { en: "Screen",     cn: "屏幕" },
  sceneGesture: { en: "Gesture",    cn: "手势" },
}

// Hand animation test by SantosGabriel, CC-BY 4.0, via Sketchfab.
const PROJECTO_HAND_MODEL_PATH = "/projects/projecto/models/hand-animation-test.glb"
const PROJECTO_HAND_CURSOR = "none"
const PROJECTO_HAND_INDEX_BASE_BONE = "DIR_Jnt_MtCarp_Ind_017"
const PROJECTO_HAND_INDEX_TIP_BONE = "DIR_Jnt_Flng04_Ind_021"
const PROJECTO_HAND_LOCAL_FINGER_DIRECTION = [0, 0, -1] as const
const PROJECTO_HAND_LOCAL_PALM_NORMAL = [0.7021, 0.7121, 0] as const
const PROJECTO_GESTURE_ROBOT_VIDEOS = {
  stay: "/projects/projecto/videos/gestures/stay.mp4",
  left: "/projects/projecto/videos/gestures/go-left.mp4",
  right: "/projects/projecto/videos/gestures/go-right.mp4",
} as const

type ProjectionGestureMode =
  | "tap"
  | "twoFingerMove"
  | "pinchZoom"
  | "lift"
  | "lower"
  | "clawRotate"
  | "swipeLeft"
  | "swipeRight"

type ProjectionRobotClip = keyof typeof PROJECTO_GESTURE_ROBOT_VIDEOS
type ProjectionPanelId = "home" | "notes" | "vision" | "keyboard"

type ProjectionMenuItem = {
  id: ProjectionPanelId
  label: { en: string; cn: string }
  shortLabel: { en: string; cn: string }
  angle: number
}

type ProjectionRobotState = {
  robotX: number
  robotY: number
  targetX: number
  targetY: number
  clip: ProjectionRobotClip
  started: boolean
  menuOpen: boolean
  scale: number
  height: number
  rotation: number
  page: number
  pulse: number
  isMoving: boolean
  activePanel: ProjectionPanelId | null
  menuFocus: ProjectionPanelId | null
  menuOpenedAt: number
  menuHoldStartedAt: number
  menuHoldProgress: number
  moveStartX: number
  moveStartY: number
  moveStartedAt: number
  jump: number
}

type ProjectionPointerState = {
  active: boolean
  x: number
  y: number
  startX: number
  startY: number
  hasDragged: boolean
  startScale: number
  startHeight: number
  startRotation: number
  startedAt: number
  lastAt: number
}

type ProjectionGestureOption = {
  mode: ProjectionGestureMode
  key: string
  label: { en: string; cn: string }
  hint: { en: string; cn: string }
}

const PROJECTION_GESTURE_OPTIONS: ProjectionGestureOption[] = [
  { mode: "tap", key: "1", label: { en: "One Finger", cn: "单指" }, hint: { en: "Tap to start; hold for 550ms to open the radial menu.", cn: "轻按启动；按住 550ms 呼出圆形菜单。" } },
  { mode: "twoFingerMove", key: "2", label: { en: "Two-finger Move", cn: "双指移动" }, hint: { en: "Click or drag to send the robot to a target.", cn: "点击或拖动，让机器人移动到目标点。" } },
  { mode: "pinchZoom", key: "3", label: { en: "Pinch Zoom", cn: "两指捏合" }, hint: { en: "Open thumb and index; press to pinch and drag to scale.", cn: "拇指和食指张开，按下时捏合；拖动改变缩放。" } },
  { mode: "lift", key: "4", label: { en: "Lift", cn: "四指上弯" }, hint: { en: "Press or drag upward to raise the projection.", cn: "按下或上拖抬高投影层。" } },
  { mode: "lower", key: "5", label: { en: "Lower", cn: "四指下弯" }, hint: { en: "Press or drag downward to lower the projection.", cn: "按下或下拖拉低投影层。" } },
  { mode: "clawRotate", key: "6", label: { en: "Claw Rotate", cn: "钳形旋转" }, hint: { en: "Press into a claw and drag horizontally to rotate.", cn: "按下形成夹持，水平拖动旋转投影对象。" } },
  { mode: "swipeLeft", key: "7", label: { en: "Swipe Left", cn: "左扫界面" }, hint: { en: "Press and sweep left to move to the previous page.", cn: "按下向左扫动，切换到上一页。" } },
  { mode: "swipeRight", key: "8", label: { en: "Swipe Right", cn: "右扫界面" }, hint: { en: "Press and sweep right to move to the next page.", cn: "按下向右扫动，切换到下一页。" } },
]

const PROJECTION_GESTURE_BY_KEY = PROJECTION_GESTURE_OPTIONS.reduce(
  (acc, option) => {
    acc[option.key] = option.mode
    return acc
  },
  {} as Record<string, ProjectionGestureMode>,
)

const PROJECTION_MENU_HOLD_SECONDS = 0.55
const PROJECTION_MENU_ITEMS: ProjectionMenuItem[] = [
  {
    id: "home",
    label: { en: "Home Control", cn: "家居控制" },
    shortLabel: { en: "Home", cn: "家居" },
    angle: -Math.PI / 2,
  },
  {
    id: "notes",
    label: { en: "Notes", cn: "笔记" },
    shortLabel: { en: "Notes", cn: "笔记" },
    angle: 0,
  },
  {
    id: "vision",
    label: { en: "Object ID", cn: "物体识别" },
    shortLabel: { en: "Vision", cn: "识别" },
    angle: Math.PI / 2,
  },
  {
    id: "keyboard",
    label: { en: "Keyboard", cn: "键盘输入" },
    shortLabel: { en: "Keys", cn: "键盘" },
    angle: Math.PI,
  },
]

const HERO_FEATURES = {
  en: ["Paper Reading", "Object Locating", "Note Archiving", "Tool Routing"],
  cn: ["纸质阅读", "物品定位", "笔记归档", "工具路由"],
}

const SPEC_STATS = {
  en: [
    { label: "Height", value: "520MM" },
    { label: "Extension", value: "450MM" },
    { label: "Weight", value: "2.8KG" },
    { label: "Servos", value: "5" },
    { label: "Brightness", value: "200ANSI" },
    { label: "System", value: "DESKTOP" },
  ],
  cn: [
    { label: "高度", value: "520MM" },
    { label: "延伸长度", value: "450MM" },
    { label: "重量", value: "2.8KG" },
    { label: "舵机数量", value: "5" },
    { label: "投影亮度", value: "200ANSI" },
    { label: "系统", value: "DESKTOP" },
  ],
}

const SPEC_POINTS = [
  {
    id: "vision",
    x: "45.6%",
    y: "22.7%",
    callout: {
      lineX: "0px",
      lineY: "-1px",
      lineRotate: "4deg",
      lineScaleX: "1.44",
      lineScaleY: "0.72",
      cardX: "clamp(180px, 18vw, 245px)",
      cardY: "-12px",
    },
    title: { en: "Vision Head", cn: "视觉头部" },
    body: {
      en: "A cylindrical end-effector co-locates sensing and projection so the desk can be read and annotated from the same moving viewpoint.",
      cn: "圆柱形端执行器把感知和投影放在同一移动视角中，让系统能读取桌面并在原位标注。",
    },
    details: [
      {
        label: { en: "Modules", cn: "型号" },
        value: {
          en: "DSJ-2062-309 RGB camera + Philips PicoPix PPX4010 pico-projector.",
          cn: "DSJ-2062-309 RGB 摄像头 + Philips PicoPix PPX4010 微型投影仪。",
        },
      },
      {
        label: { en: "Optics", cn: "光学" },
        value: {
          en: "1280 x 720 at 30 fps, 95 deg FOV; PPX4010 outputs 854 x 480 WVGA at about 100 lm.",
          cn: "摄像头 1280 x 720 / 30fps、约 95 度视场；投影为 854 x 480 WVGA、约 100 流明。",
        },
      },
      {
        label: { en: "Autofocus", cn: "自动对焦" },
        value: {
          en: "A 360 deg mini servo drives a 16.8 mm PLA friction wheel; Laplace + Tenengrad scoring picks focus in coarse/fine search.",
          cn: "360 度微型舵机驱动 16.8mm PLA 摩擦轮；用 Laplace + Tenengrad 清晰度评分做粗/精两阶段搜索。",
        },
      },
    ],
    image: {
      src: "/projects/projecto/images/robot-arm-vision-head-structure.png",
      alt: {
        en: "Vision head internal camera and projection module structure",
        cn: "视觉头部内部摄像头与投影模组结构图",
      },
    },
  },
  {
    id: "arm",
    x: "54.6%",
    y: "31%",
    callout: {
      lineX: "0px",
      lineY: "-1px",
      lineRotate: "-10deg",
      lineScaleX: "0.78",
      lineScaleY: "0.76",
      cardX: "clamp(84px, 10vw, 150px)",
      cardY: "46px",
    },
    title: { en: "Actuated Arm", cn: "机械臂关节" },
    body: {
      en: "The SO-ARM101 motion chain is kept open and programmable, then simplified for a lightweight camera-projector payload.",
      cn: "SO-ARM101 的开放式运动链被保留，并为轻量摄像头-投影端执行器做了简化改装。",
    },
    details: [
      {
        label: { en: "Arm", cn: "型号" },
        value: {
          en: "LeRobot SO-ARM101 follower arm; original 6 DoF, with the stock gripper removed for ProjecTo.",
          cn: "LeRobot SO-ARM101 follower arm；原始 6 自由度，ProjecTo 移除末端夹爪。",
        },
      },
      {
        label: { en: "Servos", cn: "舵机" },
        value: {
          en: "Feetech STS3215 bus servos with metal gears, 12-bit magnetic encoders, TTL half-duplex serial feedback.",
          cn: "Feetech STS3215 总线舵机，金属齿轮、12-bit 磁编码器、TTL 半双工串行反馈。",
        },
      },
      {
        label: { en: "Joint map", cn: "关节映射" },
        value: {
          en: "Five active joints: base ID1, shoulder-pitch ID2, elbow ID3, wrist-roll ID4, wrist-pitch ID5.",
          cn: "五个有效关节：base ID1、shoulder-pitch ID2、elbow ID3、wrist-roll ID4、wrist-pitch ID5。",
        },
      },
    ],
    image: {
      src: "/projects/projecto/images/robot-arm-joint-structure.png",
      alt: {
        en: "Annotated robot arm joint structure diagram",
        cn: "机械臂关节结构标注图",
      },
    },
  },
  {
    id: "base",
    x: "56.9%",
    y: "89.5%",
    callout: {
      lineX: "0px",
      lineY: "-1px",
      lineRotate: "-18deg",
      lineScaleX: "1.26",
      lineScaleY: "-1.12",
      cardX: "clamp(80px, 10vw, 150px)",
      cardY: "-228px",
    },
    title: { en: "Desktop Base", cn: "桌面底座" },
    body: {
      en: "The base anchors power, control, and posture routing, turning recognition events into projection output and arm motion.",
      cn: "底座承担稳定、供电与控制路由，把识别事件转成投影输出和机械臂姿态调整。",
    },
    details: [
      {
        label: { en: "Controller", cn: "控制" },
        value: {
          en: "Python on Windows, using an event bus to coordinate vision, PyQt6 projection UI, and arm commands.",
          cn: "系统最终运行在 Windows + Python，通过事件总线协调视觉、PyQt6 投影界面和机械臂指令。",
        },
      },
      {
        label: { en: "Pipeline", cn: "流程" },
        value: {
          en: "OpenCV manages frames, MediaPipe detects hand/body keypoints, and YOLOv8 handles object detection.",
          cn: "OpenCV 做帧管理，MediaPipe 识别手部/人体关键点，YOLOv8 负责物体检测分类。",
        },
      },
      {
        label: { en: "Output", cn: "输出" },
        value: {
          en: "Recognition drives HDMI projection feedback and arm repositioning; each move can trigger servo-based autofocus.",
          cn: "识别结果驱动 HDMI 投影反馈和机械臂调姿；每次移动都会触发独立对焦舵机。",
        },
      },
    ],
  },
] as const

const SCROLL_TEXT = {
  en: "Scroll down * Scroll down * ",
  cn: "继续向下 * 继续向下 * ",
}

const SCRAMBLE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
const HIDE_ROBOT_ARM_HEAD_CAP = false
const HIDE_ROBOT_ARM_HEAD_FACE_PLATE = true
const HIDE_ROBOT_ARM_HEAD_CENTER_CAP = false
const ROBOT_ARM_HEAD_SCREEN_NAME = "projecto-robot-arm-head-screen"
const HERO_ARM_POINTER_YAW_LEFT = 0.46
const HERO_ARM_POINTER_YAW_RIGHT = 0.68
const HERO_ARM_POINTER_HEAD_PITCH = 0.36

type RobotArmHeadScreenMode = "expression" | "status"
type RobotArmScreenTask = "paper" | "locate" | "notes" | "route"
type RobotArmScreenPhase = "live" | "scan" | "target" | "confirm" | "run" | "done"
type RobotArmScreenGesture =
  | "none"
  | "tap"
  | "hold"
  | "drag"
  | "swipe-left"
  | "swipe-right"
  | "swipe-up"
  | "swipe-down"

type RobotArmScreenTouch = {
  visible: boolean
  active: boolean
  x: number
  y: number
  startX: number
  startY: number
  dx: number
  dy: number
  dragging: boolean
  startedAt: number
  lastAt: number
  duration: number
  gesture: RobotArmScreenGesture
  gestureId: number
}

type RobotArmScreenState = {
  taskIndex: number
  phase: RobotArmScreenPhase
  phaseStartedAt: number
  detailOpen: boolean
  candidateIndex: number
  targetX: number
  targetY: number
  handledGestureId: number
}

const ROBOT_ARM_SCREEN_TASKS: Array<{
  id: RobotArmScreenTask
  short: string
  label: string
  scan: string
  target: string
  confirm: string
  run: string
  done: string
  rows: Array<[string, string]>
}> = [
  {
    id: "paper",
    short: "READ",
    label: "Paper Reading",
    scan: "SCAN PAPER",
    target: "ALIGN REGION",
    confirm: "PROJECT NOTE",
    run: "PROJECTING",
    done: "SUMMARY READY",
    rows: [["CAM", "PAPER"], ["OCR", "LOCK"], ["PICO", "NOTE"]],
  },
  {
    id: "locate",
    short: "LOCATE",
    label: "Object Locating",
    scan: "MATCH DESK",
    target: "LOCK OBJECT",
    confirm: "PROJECT CUE",
    run: "POINTING",
    done: "OBJECT FOUND",
    rows: [["VISION", "BOX"], ["QUERY", "MATCH"], ["PICO", "CUE"]],
  },
  {
    id: "notes",
    short: "NOTES",
    label: "Note Archiving",
    scan: "CAPTURE NOTE",
    target: "PICK MEMORY",
    confirm: "SAVE MEMORY",
    run: "ARCHIVING",
    done: "MEMORY SAVED",
    rows: [["ASR", "TEXT"], ["PAPER", "CLIP"], ["MEM", "READY"]],
  },
  {
    id: "route",
    short: "ROUTE",
    label: "Tool Routing",
    scan: "CHECK FLOW",
    target: "INSPECT NODE",
    confirm: "PAUSE ROUTE",
    run: "PAUSING",
    done: "FLOW PAUSED",
    rows: [["INPUT", "OK"], ["GUARD", "ON"], ["TOOLS", "BOUND"]],
  },
]

const ROBOT_ARM_SCREEN_ROUTE_STEPS = ["INPUT", "PERCEIVE", "ALIGN", "ROUTE", "CALL", "FEEDBACK"]

function clamp01(value: number) {
  return THREE.MathUtils.clamp(value, 0, 1)
}

type RobotArmHeadScreenDisplay = {
  texture: THREE.CanvasTexture
  update: (state: {
    time: number
    lookX: number
    lookY: number
    speed: number
    touch?: RobotArmScreenTouch
    force?: boolean
  }) => void
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

// Keep the opening film independent of the two WebGL contexts and their models.
function useNearViewer(ref: React.RefObject<HTMLElement | null>) {
  const [near, setNear] = useState(false)
  useEffect(() => {
    const target = ref.current
    if (!target) return
    const root = target.closest("dialog")
    const margin = Math.ceil((root?.clientHeight || window.innerHeight) * 1.5)
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      setNear(true)
    }, { root, rootMargin: `${margin}px 0px` })
    observer.observe(target)
    return () => observer.disconnect()
  }, [ref])
  return near
}

function animateInView(target: HTMLElement, draw: () => void, onPause?: () => void) {
  let frame = 0
  let stopped = false
  const run = () => {
    if (stopped) return
    frame = requestAnimationFrame(run)
    draw()
  }
  const observer = new IntersectionObserver(([entry]) => {
    if (stopped) return
    cancelAnimationFrame(frame)
    if (entry.isIntersecting) frame = requestAnimationFrame(run)
    else onPause?.()
  }, { root: target.closest("dialog") })
  observer.observe(target)
  return () => {
    stopped = true
    observer.disconnect()
    cancelAnimationFrame(frame)
  }
}

function disposeMaterialWithTextures(material: THREE.Material) {
  const texturedMaterial = material as THREE.Material & {
    map?: THREE.Texture | null
    emissiveMap?: THREE.Texture | null
    alphaMap?: THREE.Texture | null
    normalMap?: THREE.Texture | null
    roughnessMap?: THREE.Texture | null
    metalnessMap?: THREE.Texture | null
  }

  texturedMaterial.map?.dispose()
  texturedMaterial.emissiveMap?.dispose()
  texturedMaterial.alphaMap?.dispose()
  texturedMaterial.normalMap?.dispose()
  texturedMaterial.roughnessMap?.dispose()
  texturedMaterial.metalnessMap?.dispose()
  material.dispose?.()
}

function disposeSceneResources(scene: THREE.Object3D) {
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (mesh.geometry) mesh.geometry.dispose?.()
    const mat = mesh.material as THREE.Material | THREE.Material[] | undefined
    if (Array.isArray(mat)) mat.forEach((m) => disposeMaterialWithTextures(m))
    else if (mat) disposeMaterialWithTextures(mat)
  })
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + width - r, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + r)
  ctx.lineTo(x + width, y + height - r)
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
  ctx.lineTo(x + r, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

type ProjectoHandPoseMode =
  | "default"
  | "single"
  | "twoFinger"
  | "pinch"
  | "lift"
  | "lower"
  | "claw"
  | "swipeLeft"
  | "swipeRight"

type ProjectoHandOrientationMode = "point" | "palmUp" | "palmDown" | "palmLeft"
type ProjectoHandPoseTuple = [number, number, number]
type ProjectoHandPoseEditTarget = "initial" | "pressed"
type ProjectoHandPoseOverrideEntry = Partial<Record<ProjectoHandPoseEditTarget, ProjectoHandPoseTuple>>
type ProjectoHandPoseOverrides = Partial<Record<ProjectoHandPoseMode, Record<string, ProjectoHandPoseOverrideEntry>>>
type ProjectoHandPoseSnapshot = Record<string, Record<ProjectoHandPoseEditTarget, ProjectoHandPoseTuple>>

const PROJECTO_HAND_POSE_DEBUG_STORAGE_KEY = "projecto-hand-pose-debug-v1"

const PROJECTO_HAND_POSE_MODE_BY_PROJECTION: Record<ProjectionGestureMode, ProjectoHandPoseMode> = {
  tap: "single",
  twoFingerMove: "twoFinger",
  pinchZoom: "pinch",
  lift: "lift",
  lower: "lower",
  clawRotate: "claw",
  swipeLeft: "swipeLeft",
  swipeRight: "swipeRight",
}

const PROJECTO_HAND_POSE_DEBUG_BONES: Array<{
  id: string
  label: { en: string; cn: string }
}> = [
  { id: "DIR_Jnt_Flng01_Ind_018", label: { en: "Index base", cn: "食指根部" } },
  { id: "DIR_Jnt_Flng02_Ind_019", label: { en: "Index middle", cn: "食指中段" } },
  { id: "DIR_Jnt_Flng03_Ind_020", label: { en: "Index tip", cn: "食指末段" } },
  { id: "DIR_Jnt_MtCarp_Dedao_022", label: { en: "Thumb root", cn: "拇指根部" } },
  { id: "DIR_Jnt_Flng01_Dedao_023", label: { en: "Thumb base", cn: "拇指第一段" } },
  { id: "DIR_Jnt_Flng02_Dedao_024", label: { en: "Thumb middle", cn: "拇指第二段" } },
  { id: "DIR_Jnt_Flng03_Dedao_025", label: { en: "Thumb tip", cn: "拇指末段" } },
  { id: "DIR_Jnt_Flng01_Meio_013", label: { en: "Middle base", cn: "中指根部" } },
  { id: "DIR_Jnt_Flng02_Meio_014", label: { en: "Middle middle", cn: "中指中段" } },
  { id: "DIR_Jnt_Flng03_Meio_015", label: { en: "Middle tip", cn: "中指末段" } },
  { id: "DIR_Jnt_Flng01_Anelar_08", label: { en: "Ring base", cn: "无名指根部" } },
  { id: "DIR_Jnt_Flng02_Anelar_09", label: { en: "Ring middle", cn: "无名指中段" } },
  { id: "DIR_Jnt_Flng03_Anelar_010", label: { en: "Ring tip", cn: "无名指末段" } },
  { id: "DIR_Jnt_Flng01_Mind_03", label: { en: "Pinky base", cn: "小指根部" } },
  { id: "DIR_Jnt_Flng02_Mind_04", label: { en: "Pinky middle", cn: "小指中段" } },
  { id: "DIR_Jnt_Flng03_Mind_05", label: { en: "Pinky tip", cn: "小指末段" } },
]

const cloneHandPoseTuple = (value: ProjectoHandPoseTuple): ProjectoHandPoseTuple => [
  Number(value[0].toFixed(4)),
  Number(value[1].toFixed(4)),
  Number(value[2].toFixed(4)),
]

const vectorToHandPoseTuple = (value: THREE.Vector3): ProjectoHandPoseTuple => [
  Number(value.x.toFixed(4)),
  Number(value.y.toFixed(4)),
  Number(value.z.toFixed(4)),
]

type ProjectoHandActor = {
  group: THREE.Group
  setModel: (model: THREE.Object3D) => void
  setOpacity: (value: number) => void
  setGesturePose: (mode: ProjectoHandPoseMode) => void
  setPressed: (pressed: boolean) => void
  setPoseOverrides: (overrides: ProjectoHandPoseOverrides) => void
  getPoseSnapshot: (mode: ProjectoHandPoseMode) => ProjectoHandPoseSnapshot
  update: (dt: number) => void
}

function createProjectoHandActor(): ProjectoHandActor {
  const group = new THREE.Group()
  const modelSlot = new THREE.Group()
  group.add(modelSlot)
  group.visible = false

  const materials: Array<{ material: THREE.MeshPhysicalMaterial; baseOpacity: number }> = []
  const tipInRig = new THREE.Vector3()
  const indexBaseInRig = new THREE.Vector3()
  const indexTipInRig = new THREE.Vector3()
  const indexDirection = new THREE.Vector3()
  const alignQuaternion = new THREE.Quaternion()
  const handRollQuaternion = new THREE.Quaternion()
  const poseVectorZero = new THREE.Vector3()
  const bonePoseTweens: Array<{
    bone: THREE.Object3D
    base: THREE.Euler
    poses: Partial<Record<ProjectoHandPoseMode, THREE.Vector3>>
    pressedPoses: Partial<Record<ProjectoHandPoseMode, THREE.Vector3>>
    press: THREE.Vector3
  }> = []
  let currentPoseMode: ProjectoHandPoseMode = "default"
  let currentPressed = false
  let fingerTapAmount = 0
  let poseOverrides: ProjectoHandPoseOverrides = {}

  const configureBonePose = (model: THREE.Object3D) => {
    bonePoseTweens.length = 0
    const makePose = (value: [number, number, number]) => new THREE.Vector3(...value)
    const add = (
      name: string,
      poses: Partial<Record<ProjectoHandPoseMode, [number, number, number]>>,
      press: [number, number, number] = [0, 0, 0],
      pressedPoses: Partial<Record<ProjectoHandPoseMode, [number, number, number]>> = {},
    ) => {
      const bone = model.getObjectByName(name)
      if (!bone) return
      const vectorPoses = Object.entries(poses).reduce(
        (acc, [key, value]) => {
          acc[key as ProjectoHandPoseMode] = makePose(value)
          return acc
        },
        {} as Partial<Record<ProjectoHandPoseMode, THREE.Vector3>>,
      )
      const vectorPressedPoses = Object.entries(pressedPoses).reduce(
        (acc, [key, value]) => {
          acc[key as ProjectoHandPoseMode] = makePose(value)
          return acc
        },
        {} as Partial<Record<ProjectoHandPoseMode, THREE.Vector3>>,
      )
      bonePoseTweens.push({
        bone,
        base: bone.rotation.clone(),
        poses: vectorPoses,
        pressedPoses: vectorPressedPoses,
        press: new THREE.Vector3(...press),
      })
    }
    const curledMind: [number, number, number] = [0.03, -0.08, -1.18]
    const curledMindMid: [number, number, number] = [0.02, -0.06, -1.28]
    const curledMindTip: [number, number, number] = [0, -0.04, -1.04]
    const curledRing: [number, number, number] = [0.02, -0.04, -1.22]
    const curledRingMid: [number, number, number] = [0.02, -0.04, -1.3]
    const curledRingTip: [number, number, number] = [0, -0.02, -1.06]
    const curledMiddle: [number, number, number] = [0.02, 0, -1.24]
    const curledMiddleMid: [number, number, number] = [0.02, 0, -1.32]
    const curledMiddleTip: [number, number, number] = [0, 0, -1.08]
    const curledThumbBase: [number, number, number] = [0.18, 0.42, 0.34]
    const curledThumb: [number, number, number] = [0.1, 0.34, -0.7]
    const curledThumbMid: [number, number, number] = [0.08, 0.22, -0.62]
    const curledThumbTip: [number, number, number] = [0.04, 0.14, -0.46]
    const indexExtended: [number, number, number] = [0, 0, 0.08]
    const indexTipExtended: [number, number, number] = [0, 0, 0.04]
    const thumbStill: [number, number, number] = [0, 0, 0]
    const fourFingerLiftBase: [number, number, number] = [-0.4, 0, -0.04]
    const fourFingerLiftMid: [number, number, number] = [-0.22, 0, -0.028]
    const fourFingerLiftTip: [number, number, number] = [-0.12, 0, -0.016]
    const fourFingerLiftPressedBase: [number, number, number] = [-0.56, 0, -0.052]
    const fourFingerLiftPressedMid: [number, number, number] = [-0.5, 0, -0.038]
    const fourFingerLiftPressedTip: [number, number, number] = [-0.34, 0, -0.022]
    const fourFingerLowerBase: [number, number, number] = [0.48, 0, -0.08]
    const fourFingerLowerMid: [number, number, number] = [0.08, 0, -0.04]
    const fourFingerLowerTip: [number, number, number] = [0.04, 0, -0.02]
    const straightFinger: [number, number, number] = [0, 0, 0.04]
    const straightFingerTip: [number, number, number] = [0, 0, 0.02]

    add("DIR_Jnt_Flng01_Mind_03", {
      single: curledMind,
      twoFinger: curledMind,
      pinch: curledMind,
      claw: [0.02, -0.04, -0.68],
      lift: [fourFingerLiftBase[0], 0.25, fourFingerLiftBase[2]],
      lower: [fourFingerLowerBase[0], -0.1, fourFingerLowerBase[2]],
      swipeLeft: [-0.34, -0.28, -0.08],
      swipeRight: [straightFinger[0], -0.05, straightFinger[2]],
    }, [0, 0, 0], {
      lift: [fourFingerLiftPressedBase[0], 0.3, fourFingerLiftPressedBase[2]],
      lower: [0.66, -0.1, -0.1],
      claw: [0.02, -0.04, -0.68],
      swipeLeft: [-0.54, -0.42, -0.12],
      swipeRight: [straightFinger[0], 0.02, straightFinger[2]],
    })
    add("DIR_Jnt_Flng02_Mind_04", {
      single: curledMindMid,
      twoFinger: curledMindMid,
      pinch: curledMindMid,
      claw: [0, -0.02, -0.52],
      lift: [fourFingerLiftMid[0], 0.08, fourFingerLiftMid[2]],
      lower: [fourFingerLowerMid[0], -0.05, fourFingerLowerMid[2]],
      swipeLeft: [-0.08, -0.12, -0.04],
      swipeRight: [straightFinger[0], -0.02, straightFinger[2]],
    }, [0, 0, 0], {
      lift: [fourFingerLiftPressedMid[0], 0.095, fourFingerLiftPressedMid[2]],
      lower: [0.12, -0.05, -0.06],
      claw: [0, -0.02, -0.52],
      swipeLeft: [-0.12, -0.18, -0.06],
      swipeRight: [straightFinger[0], 0.02, straightFinger[2]],
    })
    add("DIR_Jnt_Flng03_Mind_05", {
      single: curledMindTip,
      twoFinger: curledMindTip,
      pinch: curledMindTip,
      claw: [0, -0.02, -0.42],
      lift: [fourFingerLiftTip[0], 0.04, fourFingerLiftTip[2]],
      lower: [fourFingerLowerTip[0], -0.03, fourFingerLowerTip[2]],
      swipeLeft: [-0.04, -0.08, -0.03],
      swipeRight: [straightFingerTip[0], -0.01, straightFingerTip[2]],
    }, [0, 0, 0], {
      lift: [fourFingerLiftPressedTip[0], 0.047, fourFingerLiftPressedTip[2]],
      lower: [0.06, -0.03, -0.03],
      claw: [0, -0.02, -0.42],
      swipeLeft: [-0.06, -0.1, -0.04],
      swipeRight: [straightFingerTip[0], 0.01, straightFingerTip[2]],
    })
    add("DIR_Jnt_Flng01_Anelar_08", {
      single: curledRing,
      twoFinger: curledRing,
      pinch: curledRing,
      claw: [0.01, -0.02, -0.56],
      lift: [fourFingerLiftBase[0], 0.09, fourFingerLiftBase[2]],
      lower: [fourFingerLowerBase[0], -0.05, fourFingerLowerBase[2]],
      swipeLeft: [-0.34, -0.22, -0.08],
      swipeRight: [straightFinger[0], -0.02, straightFinger[2]],
    }, [0, 0, 0], {
      lift: [fourFingerLiftPressedBase[0], 0.11, fourFingerLiftPressedBase[2]],
      lower: [0.64, -0.05, -0.1],
      claw: [0.01, -0.02, -0.56],
      swipeLeft: [-0.52, -0.34, -0.12],
      swipeRight: [straightFinger[0], 0.03, straightFinger[2]],
    })
    add("DIR_Jnt_Flng02_Anelar_09", {
      single: curledRingMid,
      twoFinger: curledRingMid,
      pinch: curledRingMid,
      claw: [0, -0.02, -0.46],
      lift: [fourFingerLiftMid[0], 0.03, fourFingerLiftMid[2]],
      lower: [fourFingerLowerMid[0], -0.02, fourFingerLowerMid[2]],
      swipeLeft: [-0.08, -0.1, -0.04],
      swipeRight: [straightFinger[0], -0.01, straightFinger[2]],
    }, [0, 0, 0], {
      lift: [fourFingerLiftPressedMid[0], 0.036, fourFingerLiftPressedMid[2]],
      lower: [0.12, -0.02, -0.06],
      claw: [0, -0.02, -0.46],
      swipeLeft: [-0.12, -0.15, -0.06],
      swipeRight: [straightFinger[0], 0.02, straightFinger[2]],
    })
    add("DIR_Jnt_Flng03_Anelar_010", {
      single: curledRingTip,
      twoFinger: curledRingTip,
      pinch: curledRingTip,
      claw: [0, -0.01, -0.38],
      lift: [fourFingerLiftTip[0], 0.014, fourFingerLiftTip[2]],
      lower: [fourFingerLowerTip[0], -0.02, fourFingerLowerTip[2]],
      swipeLeft: [-0.04, -0.06, -0.03],
      swipeRight: [straightFingerTip[0], -0.01, straightFingerTip[2]],
    }, [0, 0, 0], {
      lift: [fourFingerLiftPressedTip[0], 0.017, fourFingerLiftPressedTip[2]],
      lower: [0.06, -0.02, -0.03],
      claw: [0, -0.01, -0.38],
      swipeLeft: [-0.06, -0.08, -0.04],
      swipeRight: [straightFingerTip[0], 0.01, straightFingerTip[2]],
    })
    add("DIR_Jnt_Flng01_Meio_013", {
      single: curledMiddle,
      twoFinger: [0, 0.1, 0.06],
      pinch: [0.02, 0, -0.58],
      claw: [0.01, 0, -0.36],
      lift: [fourFingerLiftBase[0], -0.07, fourFingerLiftBase[2]],
      lower: fourFingerLowerBase,
      swipeLeft: [-0.34, -0.16, -0.08],
      swipeRight: straightFinger,
    }, [0, 0, 0], {
      twoFinger: [0.02, 0.1, -0.16],
      lift: [fourFingerLiftPressedBase[0], -0.09, fourFingerLiftPressedBase[2]],
      lower: [0.66, 0, -0.1],
      claw: [0.01, 0, -0.36],
      swipeLeft: [-0.52, -0.28, -0.12],
      swipeRight: [straightFinger[0], 0.06, straightFinger[2]],
    })
    add("DIR_Jnt_Flng02_Meio_014", {
      single: curledMiddleMid,
      twoFinger: [0, 0.085, 0.06],
      pinch: [0, 0, -0.48],
      claw: [0, 0, -0.32],
      lift: [fourFingerLiftMid[0], -0.025, fourFingerLiftMid[2]],
      lower: fourFingerLowerMid,
      swipeLeft: [-0.08, -0.08, -0.04],
      swipeRight: straightFinger,
    }, [0, 0, 0], {
      twoFinger: [0.02, 0.085, -0.14],
      lift: [fourFingerLiftPressedMid[0], -0.03, fourFingerLiftPressedMid[2]],
      lower: [0.12, 0, -0.06],
      claw: [0, 0, -0.32],
      swipeLeft: [-0.12, -0.14, -0.06],
      swipeRight: [straightFinger[0], 0.04, straightFinger[2]],
    })
    add("DIR_Jnt_Flng03_Meio_015", {
      single: curledMiddleTip,
      twoFinger: [0, 0.06, 0.03],
      pinch: [0, 0, -0.36],
      claw: [0, 0, -0.26],
      lift: [fourFingerLiftTip[0], -0.012, fourFingerLiftTip[2]],
      lower: fourFingerLowerTip,
      swipeLeft: [-0.04, -0.05, -0.03],
      swipeRight: straightFingerTip,
    }, [0, 0, 0], {
      twoFinger: [0.01, 0.06, -0.08],
      lift: [fourFingerLiftPressedTip[0], -0.015, fourFingerLiftPressedTip[2]],
      lower: [0.06, 0, -0.03],
      claw: [0, 0, -0.26],
      swipeLeft: [-0.06, -0.08, -0.04],
      swipeRight: [straightFingerTip[0], 0.03, straightFingerTip[2]],
    })
    add("DIR_Jnt_MtCarp_Dedao_022", {
      single: curledThumbBase,
      twoFinger: curledThumbBase,
      pinch: [-0.1, 0.32, 0.16],
      claw: [0.24, 0.62, 0.22],
      lift: thumbStill,
      lower: thumbStill,
      swipeLeft: thumbStill,
      swipeRight: thumbStill,
    }, [0, 0, 0], {
      pinch: [-0.118, 0.385, 0.169],
      claw: [0.24, 0.62, 0.22],
    })
    add("DIR_Jnt_Flng01_Dedao_023", {
      single: curledThumb,
      twoFinger: curledThumb,
      pinch: [-0.04, 0.24, -0.1],
      claw: [0.14, 0.42, -0.26],
      lift: thumbStill,
      lower: thumbStill,
      swipeLeft: thumbStill,
      swipeRight: thumbStill,
    }, [0, 0, 0], {
      pinch: [-0.102, 0.576, -0.708],
      claw: [0.14, 0.42, -0.26],
    })
    add("DIR_Jnt_Flng02_Dedao_024", {
      single: curledThumbMid,
      twoFinger: curledThumbMid,
      pinch: [-0.03, 0.18, -0.08],
      claw: [0.1, 0.32, -0.22],
      lift: thumbStill,
      lower: thumbStill,
      swipeLeft: thumbStill,
      swipeRight: thumbStill,
    }, [0, 0, 0], {
      pinch: [-0.263, 0.422, -0.048],
      claw: [0.1, 0.32, -0.22],
    })
    add("DIR_Jnt_Flng03_Dedao_025", {
      single: curledThumbTip,
      twoFinger: curledThumbTip,
      pinch: [-0.02, 0.12, -0.04],
      claw: [0.06, 0.22, -0.16],
      lift: thumbStill,
      lower: thumbStill,
      swipeLeft: thumbStill,
      swipeRight: thumbStill,
    }, [0, 0, 0], {
      pinch: [-0.168, 0.534, -0.323],
      claw: [0.06, 0.22, -0.16],
    })

    add(
      "DIR_Jnt_Flng01_Ind_018",
      {
      single: indexExtended,
      twoFinger: [0, -0.1, 0.08],
      pinch: [0, 0.02, 0.04],
      claw: [0.06, 0.03, -0.28],
      lift: [fourFingerLiftBase[0], -0.19, fourFingerLiftBase[2]],
        lower: fourFingerLowerBase,
        swipeLeft: [-0.34, -0.1, -0.08],
        swipeRight: straightFinger,
      },
      [0, 0, -0.16],
      {
        twoFinger: [0.02, -0.1, -0.16],
        pinch: [0.063, 0.26, -0.87],
        claw: [0.06, 0.03, -0.28],
        lift: [-1.28, -0.2, -0.025],
        lower: [0.66, 0, -0.1],
        swipeLeft: [-0.52, -0.22, -0.12],
        swipeRight: [straightFinger[0], 0.08, straightFinger[2]],
      },
    )
    add(
      "DIR_Jnt_Flng02_Ind_019",
      {
        single: indexExtended,
        twoFinger: [0, -0.085, 0.08],
        pinch: [0, 0.02, 0.04],
        claw: [0.04, 0.02, -0.24],
        lift: [fourFingerLiftMid[0], -0.06, fourFingerLiftMid[2]],
        lower: fourFingerLowerMid,
        swipeLeft: [-0.08, -0.06, -0.04],
        swipeRight: straightFinger,
      },
      [0, 0, -0.12],
      {
        twoFinger: [0.02, -0.085, -0.14],
        pinch: [0.201, -0.076, -0.819],
        claw: [0.04, 0.02, -0.24],
        lift: [0.22, -0.05, 0.012],
        lower: [0.12, 0, -0.06],
        swipeLeft: [-0.12, -0.1, -0.06],
        swipeRight: [straightFinger[0], 0.05, straightFinger[2]],
      },
    )
    add(
      "DIR_Jnt_Flng03_Ind_020",
      {
        single: indexTipExtended,
        twoFinger: [0, -0.06, 0.04],
        pinch: [0, 0.01, 0.02],
        claw: [0.02, 0.01, -0.18],
        lift: [fourFingerLiftTip[0], -0.03, fourFingerLiftTip[2]],
        lower: fourFingerLowerTip,
        swipeLeft: [-0.04, -0.04, -0.03],
        swipeRight: straightFingerTip,
      },
      [0, 0, -0.07],
      {
        twoFinger: [0.01, -0.06, -0.08],
        pinch: [0.008, 0.062, -0.442],
        claw: [0.02, 0.01, -0.18],
        lift: [0.12, -0.024, 0.006],
        lower: [0.06, 0, -0.03],
        swipeLeft: [-0.06, -0.06, -0.04],
        swipeRight: [straightFingerTip[0], 0.03, straightFingerTip[2]],
      },
    )
  }

  const applyBonePose = () => {
    const pressAmount = currentPoseMode === "default" ? 0 : fingerTapAmount
    bonePoseTweens.forEach(({ bone, base, poses, pressedPoses, press }) => {
      const override = poseOverrides[currentPoseMode]?.[bone.name]
      const pose = poses[currentPoseMode] ?? poseVectorZero
      const pressedPose = pressedPoses[currentPoseMode]
      const poseX = override?.initial?.[0] ?? pose.x
      const poseY = override?.initial?.[1] ?? pose.y
      const poseZ = override?.initial?.[2] ?? pose.z
      const pressedX = override?.pressed?.[0] ?? pressedPose?.x
      const pressedY = override?.pressed?.[1] ?? pressedPose?.y
      const pressedZ = override?.pressed?.[2] ?? pressedPose?.z
      const hasPressedPose = pressedX !== undefined && pressedY !== undefined && pressedZ !== undefined
      const x = hasPressedPose ? THREE.MathUtils.lerp(poseX, pressedX, pressAmount) : poseX + press.x * pressAmount
      const y = hasPressedPose ? THREE.MathUtils.lerp(poseY, pressedY, pressAmount) : poseY + press.y * pressAmount
      const z = hasPressedPose ? THREE.MathUtils.lerp(poseZ, pressedZ, pressAmount) : poseZ + press.z * pressAmount
      bone.rotation.set(
        base.x + x,
        base.y + y,
        base.z + z,
      )
    })
  }

  const applyPressTransform = () => {
    const pressAmount = currentPoseMode === "default" ? 0 : fingerTapAmount
    const rotationAmount = currentPoseMode === "claw" ? pressAmount : 0
    modelSlot.position.z = currentPoseMode === "claw" ? 0 : -0.002 * pressAmount
    modelSlot.scale.setScalar(currentPoseMode === "claw" ? 1 : 1 - 0.003 * pressAmount)
    modelSlot.rotation.set(0, 0, rotationAmount * 0.44)
  }

  const createHandMaterial = () => {
    const material = new THREE.MeshPhysicalMaterial({
      color: 0xe2e0dc,
      roughness: 0.44,
      metalness: 0,
      clearcoat: 0.18,
      clearcoatRoughness: 0.54,
      transparent: true,
      opacity: 0.94,
      depthWrite: true,
      depthTest: true,
      side: THREE.FrontSide,
    })

    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          [
            "#include <common>",
            "varying vec3 vProjectoHandLocal;",
          ].join("\n"),
        )
        .replace(
          "#include <begin_vertex>",
          [
            "#include <begin_vertex>",
            "vProjectoHandLocal = position;",
          ].join("\n"),
        )
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying vec3 vProjectoHandLocal;",
        )
        .replace(
          "#include <dithering_fragment>",
          [
            "float projectoLengthFade = smoothstep(-8.0, 206.0, vProjectoHandLocal.y);",
            "float projectoWristFade = smoothstep(-42.0, 24.0, vProjectoHandLocal.y);",
            "float projectoIndexBand = 1.0 - smoothstep(18.0, 56.0, abs(vProjectoHandLocal.x - 49.0));",
            "float projectoTipGlow = smoothstep(174.0, 236.0, vProjectoHandLocal.y) * projectoIndexBand;",
            "float projectoHandFade = clamp(max(projectoLengthFade * 0.62, projectoWristFade * 0.34), 0.0, 1.0);",
            "vec3 projectoViewDir = normalize(vViewPosition);",
            "float projectoRim = pow(1.0 - clamp(abs(dot(normalize(normal), projectoViewDir)), 0.0, 1.0), 2.8);",
            "float projectoSoftRim = smoothstep(0.24, 0.96, projectoRim);",
            "gl_FragColor.rgb = mix(gl_FragColor.rgb * 0.28, gl_FragColor.rgb * 1.28, max(projectoHandFade, 0.22));",
            "gl_FragColor.rgb += vec3(0.26) * projectoTipGlow;",
            "gl_FragColor.rgb += vec3(0.2, 0.24, 0.28) * projectoSoftRim;",
            "#include <dithering_fragment>",
          ].join("\n"),
        )
    }

    materials.push({ material, baseOpacity: material.opacity })
    return material
  }

  const handMaterial = createHandMaterial()
  const rim = new THREE.PointLight(0xffffff, 0.28, 0.42)
  rim.position.set(0.018, -0.055, 0.075)
  group.add(rim)

  const setModel = (model: THREE.Object3D) => {
    modelSlot.clear()
    modelSlot.position.set(0, 0, 0)
    modelSlot.scale.setScalar(1)
    const modelRig = new THREE.Group()
    modelSlot.add(modelRig)
    modelRig.add(model)

    model.rotation.set(0, 0, 0)
    model.quaternion.identity()
    model.scale.setScalar(0.00118)
    model.position.set(0, 0, 0)

    model.traverse((child) => {
      const mesh = child as THREE.Mesh & { isSkinnedMesh?: boolean }
      if (!mesh.isMesh && !mesh.isSkinnedMesh) return
      mesh.castShadow = false
      mesh.receiveShadow = false
      mesh.renderOrder = 18
      mesh.material = handMaterial
      mesh.frustumCulled = false
    })

    const indexBase = model.getObjectByName(PROJECTO_HAND_INDEX_BASE_BONE)
    const indexTip = model.getObjectByName(PROJECTO_HAND_INDEX_TIP_BONE)
    if (indexBase && indexTip) {
      modelRig.updateMatrixWorld(true)
      indexBase.getWorldPosition(indexBaseInRig)
      indexTip.getWorldPosition(indexTipInRig)
      modelRig.worldToLocal(indexBaseInRig)
      modelRig.worldToLocal(indexTipInRig)
      indexDirection.copy(indexTipInRig).sub(indexBaseInRig).normalize()
      alignQuaternion.setFromUnitVectors(indexDirection, new THREE.Vector3(0, 0, -1))
      handRollQuaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.42)
      model.quaternion.copy(handRollQuaternion).multiply(alignQuaternion)
    }

    modelRig.updateMatrixWorld(true)
    if (indexTip) {
      indexTip.getWorldPosition(tipInRig)
      modelRig.worldToLocal(tipInRig)
      model.position.sub(tipInRig)
      model.position.z += 0.004
    }
    configureBonePose(model)
    applyBonePose()
  }

  const setGesturePose = (mode: ProjectoHandPoseMode) => {
    if (mode === currentPoseMode) return
    currentPoseMode = mode
    applyBonePose()
    applyPressTransform()
  }

  const setPressed = (pressed: boolean) => {
    if (pressed === currentPressed) return
    currentPressed = pressed
  }

  const setPoseOverrides = (overrides: ProjectoHandPoseOverrides) => {
    poseOverrides = overrides
    applyBonePose()
    applyPressTransform()
  }

  const getPoseSnapshot = (mode: ProjectoHandPoseMode) => {
    const snapshot: ProjectoHandPoseSnapshot = {}
    bonePoseTweens.forEach(({ bone, poses, pressedPoses, press }) => {
      const override = poseOverrides[mode]?.[bone.name]
      const pose = poses[mode] ?? poseVectorZero
      const initial = cloneHandPoseTuple(override?.initial ?? vectorToHandPoseTuple(pose))
      const pressedPose = pressedPoses[mode]
      const fallbackPressed: ProjectoHandPoseTuple = pressedPose
        ? vectorToHandPoseTuple(pressedPose)
        : [
            Number((initial[0] + press.x).toFixed(4)),
            Number((initial[1] + press.y).toFixed(4)),
            Number((initial[2] + press.z).toFixed(4)),
          ]
      snapshot[bone.name] = {
        initial,
        pressed: cloneHandPoseTuple(override?.pressed ?? fallbackPressed),
      }
    })
    return snapshot
  }

  const update = (dt: number) => {
    const tapTarget = currentPressed ? 1 : 0
    const tapEase = Math.min(1, dt * (currentPressed ? 22 : 14))
    fingerTapAmount += (tapTarget - fingerTapAmount) * tapEase
    if (Math.abs(fingerTapAmount - tapTarget) < 0.001) fingerTapAmount = tapTarget
    applyBonePose()
    applyPressTransform()
  }

  const setOpacity = (value: number) => {
    const amount = THREE.MathUtils.clamp(value, 0, 1)
    group.visible = amount > 0.18
    materials.forEach(({ material, baseOpacity }) => {
      material.opacity = baseOpacity * amount
    })
    rim.intensity = 0.28 * amount
  }
  setOpacity(0)

  return { group, setModel, setOpacity, setGesturePose, setPressed, setPoseOverrides, getPoseSnapshot, update }
}

function createRobotArmHeadScreenDisplay(mode: RobotArmHeadScreenMode = "expression"): RobotArmHeadScreenDisplay | null {
  if (typeof document === "undefined") return null

  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext("2d")
  if (!ctx) return null

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  texture.needsUpdate = true
  let lastUpdate = -Infinity
  const screenState: RobotArmScreenState = {
    taskIndex: 0,
    phase: "live",
    phaseStartedAt: 0,
    detailOpen: false,
    candidateIndex: 0,
    targetX: 0.5,
    targetY: 0.5,
    handledGestureId: -1,
  }

  const getTask = () => ROBOT_ARM_SCREEN_TASKS[screenState.taskIndex]

  const setPhase = (phase: RobotArmScreenPhase, time: number) => {
    if (screenState.phase === phase) return
    screenState.phase = phase
    screenState.phaseStartedAt = time
    if (phase === "live" || phase === "scan") {
      screenState.targetX = 0.5
      screenState.targetY = 0.5
    }
  }

  const switchTask = (direction: number, time: number) => {
    screenState.taskIndex =
      (screenState.taskIndex + direction + ROBOT_ARM_SCREEN_TASKS.length) % ROBOT_ARM_SCREEN_TASKS.length
    screenState.candidateIndex = 0
    screenState.detailOpen = false
    setPhase("live", time)
  }

  const processScreenGesture = (touch: RobotArmScreenTouch | undefined, time: number) => {
    if (touch?.active && touch.dragging && screenState.phase !== "live" && screenState.phase !== "run") {
      screenState.targetX = THREE.MathUtils.clamp(0.5 + touch.dx * 1.15, 0.18, 0.82)
      screenState.targetY = THREE.MathUtils.clamp(0.5 + touch.dy * 1.15, 0.2, 0.82)
      if (screenState.phase === "scan") setPhase("target", time)
    }

    if (!touch || touch.gesture === "none" || touch.gestureId === screenState.handledGestureId) return
    screenState.handledGestureId = touch.gestureId

    if (touch.gesture === "swipe-left") {
      switchTask(1, time)
      return
    }
    if (touch.gesture === "swipe-right") {
      switchTask(-1, time)
      return
    }
    if (touch.gesture === "swipe-up" || touch.gesture === "swipe-down") {
      screenState.detailOpen = touch.gesture === "swipe-up"
      return
    }
    if (touch.gesture === "drag") {
      screenState.targetX = THREE.MathUtils.clamp(0.5 + touch.dx * 1.15, 0.18, 0.82)
      screenState.targetY = THREE.MathUtils.clamp(0.5 + touch.dy * 1.15, 0.2, 0.82)
      if (screenState.phase !== "done") setPhase("target", time)
      return
    }
    if (touch.gesture === "hold") {
      if (screenState.phase === "confirm" || screenState.phase === "target") setPhase("run", time)
      else if (screenState.phase === "live") setPhase("scan", time)
      else if (screenState.phase === "done") setPhase("live", time)
      return
    }
    if (touch.gesture === "tap") {
      if (screenState.phase === "live") setPhase("scan", time)
      else if (screenState.phase === "scan") setPhase("target", time)
      else if (screenState.phase === "target") setPhase("confirm", time)
      else if (screenState.phase === "confirm") screenState.detailOpen = !screenState.detailOpen
      else if (screenState.phase === "done") setPhase("live", time)
    }
  }

  const advanceTimedPhase = (time: number) => {
    const elapsed = time - screenState.phaseStartedAt
    if (screenState.phase === "scan" && elapsed > 1.25) setPhase("target", time)
    if (screenState.phase === "run" && elapsed > 1.15) setPhase("done", time)
  }

  const applyCircularScreenMask = () => {
    ctx.save()
    ctx.globalCompositeOperation = "destination-in"
    const edge = ctx.createRadialGradient(256, 256, 92, 256, 256, 246)
    edge.addColorStop(0, "rgba(0, 0, 0, 1)")
    edge.addColorStop(0.78, "rgba(0, 0, 0, 1)")
    edge.addColorStop(1, "rgba(0, 0, 0, 0.74)")
    ctx.fillStyle = edge
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.restore()
  }

  const drawExpressionScreen = (time: number, lookX: number, lookY: number) => {
    const clampedLookX = THREE.MathUtils.clamp(lookX, -1, 1)
    const clampedLookY = THREE.MathUtils.clamp(lookY, -1, 1)
    const pulse = (Math.sin(time * 2.1) + 1) / 2
    const blinkCycle = time % 4.8
    const blink = blinkCycle < 0.18 ? Math.sin((blinkCycle / 0.18) * Math.PI) : 0

    const bg = ctx.createRadialGradient(240 + clampedLookX * 18, 218 - clampedLookY * 16, 20, 256, 256, 252)
    bg.addColorStop(0, "#211b0b")
    bg.addColorStop(0.48, "#070706")
    bg.addColorStop(1, "#010101")
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    const warm = `rgba(255, 225, 116, ${0.94 + pulse * 0.06})`
    const warmSoft = `rgba(255, 199, 74, ${0.48 + pulse * 0.24})`
    const eyeShiftX = clampedLookX * 44
    const eyeShiftY = -clampedLookY * 30
    const leftEyeX = 176 + eyeShiftX
    const rightEyeX = 336 + eyeShiftX
    const eyeY = 218 + eyeShiftY

    const withGlow = (draw: () => void, blur = 26) => {
      ctx.save()
      ctx.globalCompositeOperation = "lighter"
      ctx.shadowColor = warmSoft
      ctx.shadowBlur = blur
      draw()
      ctx.restore()
    }

    const drawCapsuleEye = (
      x: number,
      y: number,
      width: number,
      height: number,
      rotation = 0,
      blur = 30,
    ) => {
      withGlow(() => {
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(rotation)
        ctx.fillStyle = warm
        drawRoundedRect(ctx, -width / 2, -height / 2, width, height, Math.min(width, height) / 2)
        ctx.fill()
        ctx.restore()
      }, blur)
    }

    if (blink > 0.08) {
      const tilt = -0.13 + clampedLookX * 0.08
      drawCapsuleEye(leftEyeX, eyeY, 82, 40, tilt, 30)
      drawCapsuleEye(rightEyeX, eyeY, 82, 40, tilt, 30)
    } else {
      drawCapsuleEye(leftEyeX, eyeY, 68, 126, 0, 38)
      drawCapsuleEye(rightEyeX, eyeY, 68, 126, 0, 38)
    }
  }

  const drawScreenTouch = (touch: RobotArmScreenTouch, time: number) => {
    if (!touch.visible) return

    const x = THREE.MathUtils.clamp(touch.x, 0.08, 0.92) * canvas.width
    const y = THREE.MathUtils.clamp(touch.y, 0.08, 0.92) * canvas.height
    const ripple = ((time * 2.8) % 1)
    const activeDuration = touch.active ? Math.max(0, time - touch.startedAt) : touch.duration
    const label = touch.active && activeDuration > 0.36
      ? "HOLD"
      : touch.dragging
        ? "DRAG"
        : "TAP"

    ctx.save()
    ctx.globalCompositeOperation = "lighter"
    ctx.shadowColor = "rgba(255, 255, 255, 0.72)"
    ctx.shadowBlur = touch.active ? 30 : 18
    ctx.strokeStyle = touch.active
      ? "rgba(255, 255, 255, 0.9)"
      : "rgba(216, 238, 255, 0.58)"
    ctx.fillStyle = touch.active
      ? "rgba(255, 255, 255, 0.96)"
      : "rgba(225, 239, 250, 0.8)"
    ctx.lineWidth = 5

    ctx.globalAlpha = touch.active ? 0.58 : 0.34
    ctx.beginPath()
    ctx.arc(x, y, 38 + ripple * 22, 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalAlpha = touch.active ? 0.28 : 0.16
    ctx.beginPath()
    ctx.arc(x, y, 64 + ripple * 36, 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.beginPath()
    ctx.arc(x, y, touch.active ? 18 : 14, 0, Math.PI * 2)
    ctx.fill()

    const labelX = THREE.MathUtils.clamp(x + 24, 124, 354)
    const labelY = THREE.MathUtils.clamp(y - 26, 118, 388)
    ctx.shadowBlur = 12
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)"
    ctx.font = "700 18px ui-monospace, SFMono-Regular, Menlo, monospace"
    ctx.textAlign = "left"
    ctx.fillText(label, labelX, labelY)
    ctx.restore()
  }

  const drawScreenBase = (time: number) => {
    const pulse = (Math.sin(time * 2.4) + 1) / 2
    const scanY = 114 + ((time * 38) % 260)
    const bg = ctx.createRadialGradient(246, 210, 18, 256, 256, 252)
    bg.addColorStop(0, "#0a2224")
    bg.addColorStop(0.46, "#031012")
    bg.addColorStop(1, "#010303")
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    ctx.save()
    ctx.globalAlpha = 0.16
    ctx.strokeStyle = "#79f5df"
    ctx.lineWidth = 2
    for (let x = 86; x <= 426; x += 34) {
      ctx.beginPath()
      ctx.moveTo(x, 96)
      ctx.lineTo(x, 416)
      ctx.stroke()
    }
    for (let y = 96; y <= 416; y += 34) {
      ctx.beginPath()
      ctx.moveTo(86, y)
      ctx.lineTo(426, y)
      ctx.stroke()
    }
    ctx.restore()

    ctx.save()
    ctx.globalCompositeOperation = "lighter"
    ctx.shadowColor = "rgba(116, 255, 224, 0.72)"
    ctx.shadowBlur = 18
    ctx.strokeStyle = `rgba(116, 255, 224, ${0.42 + pulse * 0.34})`
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(108, scanY)
    ctx.lineTo(404, scanY)
    ctx.stroke()
    ctx.restore()
  }

  const drawModeDots = () => {
    const y = 412
    ROBOT_ARM_SCREEN_TASKS.forEach((task, index) => {
      const x = 124 + index * 88
      const selected = index === screenState.taskIndex
      ctx.save()
      ctx.globalAlpha = selected ? 1 : 0.48
      ctx.strokeStyle = selected ? "rgba(116, 255, 224, 0.85)" : "rgba(223, 254, 248, 0.28)"
      ctx.fillStyle = selected ? "rgba(116, 255, 224, 0.16)" : "rgba(2, 12, 14, 0.44)"
      ctx.lineWidth = selected ? 3 : 2
      drawRoundedRect(ctx, x - 35, y - 18, 70, 36, 18)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = selected ? "#eafffb" : "rgba(223, 254, 248, 0.58)"
      ctx.font = "700 13px ui-monospace, SFMono-Regular, Menlo, monospace"
      ctx.textAlign = "center"
      ctx.fillText(task.short.slice(0, 5), x, y + 5)
      ctx.restore()
    })
  }

  const drawProgressBar = (x: number, y: number, width: number, progress: number) => {
    ctx.strokeStyle = "rgba(223, 254, 248, 0.2)"
    ctx.lineWidth = 3
    drawRoundedRect(ctx, x, y, width, 18, 9)
    ctx.stroke()
    ctx.fillStyle = "rgba(116, 255, 224, 0.82)"
    drawRoundedRect(ctx, x + 6, y + 6, (width - 12) * clamp01(progress), 6, 3)
    ctx.fill()
  }

  const drawSystemRows = (rows: Array<[string, string]>, top = 244) => {
    rows.forEach(([label, value], index) => {
      const y = top + index * 42
      ctx.fillStyle = "rgba(223, 254, 248, 0.48)"
      ctx.font = "600 19px ui-monospace, SFMono-Regular, Menlo, monospace"
      ctx.textAlign = "left"
      ctx.fillText(label, 128, y)
      ctx.fillStyle = "#eafffb"
      ctx.font = "700 23px ui-monospace, SFMono-Regular, Menlo, monospace"
      ctx.fillText(value, 284, y)
      ctx.fillStyle = "rgba(116, 255, 224, 0.72)"
      ctx.beginPath()
      ctx.arc(392, y - 8, 5, 0, Math.PI * 2)
      ctx.fill()
    })
  }

  const drawTargetFrame = (touch?: RobotArmScreenTouch) => {
    const cx = 256 + (screenState.targetX - 0.5) * 170
    const cy = 278 + (screenState.targetY - 0.5) * 116
    const isDragging = Boolean(touch?.active && touch.dragging)
    ctx.save()
    ctx.globalCompositeOperation = "lighter"
    ctx.shadowColor = "rgba(116, 255, 224, 0.65)"
    ctx.shadowBlur = isDragging ? 26 : 16
    ctx.strokeStyle = isDragging ? "rgba(223, 254, 248, 0.92)" : "rgba(116, 255, 224, 0.72)"
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(cx - 55, cy - 38)
    ctx.lineTo(cx - 18, cy - 38)
    ctx.moveTo(cx + 18, cy - 38)
    ctx.lineTo(cx + 55, cy - 38)
    ctx.moveTo(cx - 55, cy + 38)
    ctx.lineTo(cx - 18, cy + 38)
    ctx.moveTo(cx + 18, cy + 38)
    ctx.lineTo(cx + 55, cy + 38)
    ctx.moveTo(cx - 55, cy - 38)
    ctx.lineTo(cx - 55, cy - 10)
    ctx.moveTo(cx - 55, cy + 10)
    ctx.lineTo(cx - 55, cy + 38)
    ctx.moveTo(cx + 55, cy - 38)
    ctx.lineTo(cx + 55, cy - 10)
    ctx.moveTo(cx + 55, cy + 10)
    ctx.lineTo(cx + 55, cy + 38)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(cx, cy, isDragging ? 10 : 7, 0, Math.PI * 2)
    ctx.fillStyle = "#eafffb"
    ctx.fill()
    ctx.restore()
  }

  const drawRoutePipeline = (time: number) => {
    const active = Math.floor((time - screenState.phaseStartedAt) * 3) % ROBOT_ARM_SCREEN_ROUTE_STEPS.length
    ROBOT_ARM_SCREEN_ROUTE_STEPS.forEach((step, index) => {
      const col = index % 2
      const row = Math.floor(index / 2)
      const x = 130 + col * 150
      const y = 228 + row * 48
      const isActive = screenState.phase === "run" ? index === active : index <= Math.min(active, 3)
      ctx.save()
      ctx.globalAlpha = isActive ? 1 : 0.42
      ctx.strokeStyle = isActive ? "rgba(116, 255, 224, 0.8)" : "rgba(223, 254, 248, 0.22)"
      ctx.fillStyle = isActive ? "rgba(116, 255, 224, 0.14)" : "rgba(2, 12, 14, 0.42)"
      ctx.lineWidth = 2
      drawRoundedRect(ctx, x, y, 116, 32, 8)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = isActive ? "#eafffb" : "rgba(223, 254, 248, 0.58)"
      ctx.font = "700 13px ui-monospace, SFMono-Regular, Menlo, monospace"
      ctx.textAlign = "center"
      ctx.fillText(step, x + 58, y + 21)
      ctx.restore()
    })
  }

  const drawStatusScreen = (time: number, speed: number, touch?: RobotArmScreenTouch) => {
    processScreenGesture(touch, time)
    advanceTimedPhase(time)

    const task = getTask()
    const pulse = (Math.sin(time * 2.4) + 1) / 2
    const elapsed = time - screenState.phaseStartedAt
    const holdProgress = touch?.active ? clamp01((time - touch.startedAt) / 0.55) : 0

    drawScreenBase(time)

    ctx.fillStyle = "rgba(223, 254, 248, 0.62)"
    ctx.font = "700 17px ui-monospace, SFMono-Regular, Menlo, monospace"
    ctx.textAlign = "center"
    ctx.fillText(`PROJECTO / ${screenState.phase.toUpperCase()}`, 256, 106)

    if (screenState.phase === "live") {
      ctx.fillStyle = "#dffef8"
      ctx.font = "700 54px ui-monospace, SFMono-Regular, Menlo, monospace"
      ctx.fillText(task.short, 256, 174)
      ctx.fillStyle = "rgba(223, 254, 248, 0.62)"
      ctx.font = "600 18px ui-monospace, SFMono-Regular, Menlo, monospace"
      ctx.fillText(task.label.toUpperCase(), 256, 206)
      drawSystemRows([["CAM", "READY"], ["SERVO", "5/5"], ["PICO", "200"], ["ROUTE", "LOCK"]], 250)
      drawProgressBar(132, 374, 248, THREE.MathUtils.clamp(0.68 + speed * 0.18 + pulse * 0.06, 0, 1))
      drawModeDots()
      ctx.fillStyle = "rgba(223, 254, 248, 0.52)"
      ctx.font = "700 14px ui-monospace, SFMono-Regular, Menlo, monospace"
      ctx.fillText("TAP START / SWIPE MODE", 256, 458)
    } else {
      const phaseTitle =
        screenState.phase === "scan"
          ? task.scan
          : screenState.phase === "target"
            ? task.target
            : screenState.phase === "confirm"
              ? task.confirm
              : screenState.phase === "run"
                ? task.run
                : task.done
      ctx.fillStyle = "rgba(223, 254, 248, 0.56)"
      ctx.font = "700 20px ui-monospace, SFMono-Regular, Menlo, monospace"
      ctx.fillText(task.short, 256, 142)
      ctx.fillStyle = "#eafffb"
      ctx.font = "700 39px ui-monospace, SFMono-Regular, Menlo, monospace"
      ctx.fillText(phaseTitle, 256, 190)

      if (screenState.phase === "scan") {
        drawSystemRows(task.rows, 244)
        drawProgressBar(132, 382, 248, clamp01(elapsed / 1.25))
      } else if (screenState.phase === "target") {
        drawTargetFrame(touch)
        drawProgressBar(132, 382, 248, 0.72 + pulse * 0.1)
        ctx.fillStyle = "rgba(223, 254, 248, 0.58)"
        ctx.font = "700 15px ui-monospace, SFMono-Regular, Menlo, monospace"
        ctx.fillText("DRAG TARGET / TAP CONFIRM", 256, 430)
      } else if (screenState.phase === "confirm") {
        drawTargetFrame(touch)
        ctx.save()
        ctx.globalCompositeOperation = "lighter"
        ctx.strokeStyle = "rgba(116, 255, 224, 0.28)"
        ctx.lineWidth = 10
        ctx.beginPath()
        ctx.arc(256, 330, 50, 0, Math.PI * 2)
        ctx.stroke()
        ctx.strokeStyle = "rgba(116, 255, 224, 0.88)"
        ctx.beginPath()
        ctx.arc(256, 330, 50, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * holdProgress)
        ctx.stroke()
        ctx.fillStyle = "#eafffb"
        ctx.font = "700 16px ui-monospace, SFMono-Regular, Menlo, monospace"
        ctx.fillText("HOLD", 256, 336)
        ctx.restore()
      } else if (screenState.phase === "run") {
        if (task.id === "route") drawRoutePipeline(time)
        else {
          drawSystemRows(task.rows, 234)
          drawProgressBar(132, 382, 248, clamp01(elapsed / 1.15))
        }
      } else {
        ctx.save()
        ctx.globalCompositeOperation = "lighter"
        ctx.strokeStyle = "rgba(116, 255, 224, 0.9)"
        ctx.lineWidth = 11
        ctx.lineCap = "round"
        ctx.beginPath()
        ctx.moveTo(190, 290)
        ctx.lineTo(238, 340)
        ctx.lineTo(332, 244)
        ctx.stroke()
        ctx.restore()
        ctx.fillStyle = "rgba(223, 254, 248, 0.62)"
        ctx.font = "700 16px ui-monospace, SFMono-Regular, Menlo, monospace"
        const resultId = task.id === "notes" ? `MEM-${screenState.candidateIndex + 24}` : "TAP RESET"
        ctx.fillText(resultId, 256, 384)
      }

      if (task.id === "route" && screenState.detailOpen) drawRoutePipeline(time)
      drawModeDots()
      ctx.fillStyle = "rgba(223, 254, 248, 0.5)"
      ctx.font = "700 14px ui-monospace, SFMono-Regular, Menlo, monospace"
      const prompt = screenState.phase === "confirm"
        ? "LONG PRESS TO EXECUTE"
        : screenState.phase === "done"
          ? "TAP BACK TO LIVE"
          : "SWIPE MODE / UP DETAIL"
      ctx.fillText(prompt, 256, 458)
    }

    if (screenState.detailOpen && screenState.phase !== "live") {
      ctx.save()
      ctx.fillStyle = "rgba(2, 12, 14, 0.76)"
      ctx.strokeStyle = "rgba(116, 255, 224, 0.38)"
      ctx.lineWidth = 2
      drawRoundedRect(ctx, 106, 214, 300, 122, 16)
      ctx.fill()
      ctx.stroke()
      drawSystemRows(task.rows, 252)
      ctx.restore()
    }

    if (screenState.phase !== "confirm" && touch?.active && (time - touch.startedAt) > 0.55) {
      ctx.save()
      ctx.globalAlpha = 0.7
      ctx.fillStyle = "rgba(116, 255, 224, 0.14)"
      ctx.strokeStyle = "rgba(116, 255, 224, 0.7)"
      ctx.lineWidth = 3
      drawRoundedRect(ctx, 154, 304, 204, 46, 23)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = "#eafffb"
      ctx.font = "700 15px ui-monospace, SFMono-Regular, Menlo, monospace"
      ctx.textAlign = "center"
      ctx.fillText("HOLD READY", 256, 333)
      ctx.restore()
    }

    if (touch?.visible) {
      ctx.fillStyle = `rgba(116, 255, 224, ${0.18 + pulse * 0.08})`
      ctx.beginPath()
      ctx.arc(256, 256, 158, 0, Math.PI * 2)
      ctx.fill()
      drawScreenTouch(touch, time)
    }
  }

  const update: RobotArmHeadScreenDisplay["update"] = ({
    time,
    lookX,
    lookY,
    speed,
    touch,
    force = false,
  }) => {
    if (!force && time - lastUpdate < 1 / 30) return
    lastUpdate = time

    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (mode === "status") drawStatusScreen(time, speed, touch)
    else drawExpressionScreen(time, lookX, lookY)
    applyCircularScreenMask()

    texture.needsUpdate = true
  }

  update({ time: 0, lookX: 0, lookY: 0, speed: 0, force: true })
  return { texture, update }
}

function tuneRobotArmMaterial(material: THREE.Material) {
  const mat = material as THREE.MeshStandardMaterial & {
    color?: THREE.Color
  }

  if (mat.color instanceof THREE.Color) {
    const maxChannel = Math.max(mat.color.r, mat.color.g, mat.color.b)
    if (maxChannel > 0.2) {
      mat.color.lerp(new THREE.Color(0x5f666c), 0.22)
      mat.color.multiplyScalar(0.92)
    }
  }

  mat.needsUpdate = true
}

function hasObjectAncestorNamed(object: THREE.Object3D, name: string) {
  let current: THREE.Object3D | null = object
  while (current) {
    if (current.name === name) return true
    current = current.parent
  }
  return false
}

function tuneRobotArmHeadCapMesh(mesh: THREE.Mesh) {
  if (!hasObjectAncestorNamed(mesh, "head")) return

  const tuneCapMaterial = (material: THREE.Material) => {
    const sourceName = material.name.replace(" / head-cap", "")
    const isCapFace = sourceName === "金属 (2).005"
    const isCapRim = sourceName === "金属 (1).004"
    const isCenterCap = sourceName === "金属.004"

    if (!isCapFace && !isCapRim && !isCenterCap) return material
    if (material.name.endsWith(" / head-cap") || material.name.endsWith(" / head-center-cap")) {
      return material
    }

    const capMaterial = material.clone() as THREE.MeshStandardMaterial
    capMaterial.name = `${sourceName} / ${isCenterCap ? "head-center-cap" : "head-cap"}`

    if (
      (isCapFace && HIDE_ROBOT_ARM_HEAD_FACE_PLATE) ||
      (isCenterCap && HIDE_ROBOT_ARM_HEAD_CENTER_CAP) ||
      (isCapRim && HIDE_ROBOT_ARM_HEAD_CAP)
    ) {
      capMaterial.visible = false
      capMaterial.transparent = true
      capMaterial.opacity = 0
      capMaterial.depthWrite = false
      capMaterial.colorWrite = false
      capMaterial.needsUpdate = true
      return capMaterial
    }

    if (isCapFace) {
      capMaterial.color.set(0x24282c)
      capMaterial.metalness = 0.82
      capMaterial.roughness = 0.28
      capMaterial.envMapIntensity = 1.1
    } else {
      capMaterial.color.set(0x6a7075)
      capMaterial.metalness = 1
      capMaterial.roughness = 0.16
      capMaterial.envMapIntensity = 1.18
    }

    capMaterial.needsUpdate = true
    return capMaterial
  }

  mesh.material = Array.isArray(mesh.material)
    ? mesh.material.map((material) => tuneCapMaterial(material))
    : tuneCapMaterial(mesh.material)
}

function addRobotArmHeadScreen(mesh: THREE.Mesh, mode: RobotArmHeadScreenMode) {
  if (!hasObjectAncestorNamed(mesh, "head")) return
  if (mesh.getObjectByName(ROBOT_ARM_HEAD_SCREEN_NAME)) return

  const screenDisplay = createRobotArmHeadScreenDisplay(mode)
  const screenMaterial = new THREE.MeshBasicMaterial({
    color: 0xfff5d6,
    map: screenDisplay?.texture,
    side: THREE.FrontSide,
    toneMapped: false,
    depthTest: true,
    depthWrite: false,
  })
  screenMaterial.name = "projecto-head-display"

  const screen = new THREE.Mesh(new THREE.CircleGeometry(0.0356, 128), screenMaterial)
  screen.name = ROBOT_ARM_HEAD_SCREEN_NAME
  screen.position.set(-0.0001732204109430313, 0.000631973147392273, 0.1283)
  screen.renderOrder = 10
  if (screenDisplay) screen.userData.projectoHeadScreenDisplay = screenDisplay
  mesh.add(screen)
}

function tuneRobotArmMesh(mesh: THREE.Mesh, screenMode: RobotArmHeadScreenMode) {
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
  materials.forEach((material) => tuneRobotArmMaterial(material))
  tuneRobotArmHeadCapMesh(mesh)
  addRobotArmHeadScreen(mesh, screenMode)
}

function MatterTextScramble({
  children,
  className,
  as: Component = "span",
  trigger = true,
  delay = 0,
  duration = 0.8,
  speed = 0.04,
}: {
  children: string
  className?: string
  as?: "span" | "strong"
  trigger?: boolean
  delay?: number
  duration?: number
  speed?: number
}) {
  const [displayText, setDisplayText] = useState(children)

  useEffect(() => {
    if (!trigger) return

    let interval: number | null = null
    const timeout = window.setTimeout(() => {
      if (prefersReducedMotion()) {
        setDisplayText(children)
        return
      }

      const steps = Math.max(1, Math.round(duration / speed))
      let step = 0

      interval = window.setInterval(() => {
        const progress = step / steps
        let next = ""

        for (let i = 0; i < children.length; i++) {
          const current = children[i]
          if (current === " ") {
            next += current
          } else if (progress * children.length > i) {
            next += current
          } else {
            next += SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)]
          }
        }

        setDisplayText(next)
        step += 1

        if (step > steps) {
          if (interval) window.clearInterval(interval)
          setDisplayText(children)
        }
      }, speed * 1000)
    }, delay * 1000)

    return () => {
      window.clearTimeout(timeout)
      if (interval) window.clearInterval(interval)
    }
  }, [children, delay, duration, speed, trigger])

  return <Component className={className}>{trigger ? displayText : children}</Component>
}

function MatterNumberTicker({
  value,
  trigger,
  delay = 0,
  duration = 0.8,
  decimalPlaces = 0,
}: {
  value: number
  trigger: boolean
  delay?: number
  duration?: number
  decimalPlaces?: number
}) {
  const [displayValue, setDisplayValue] = useState(0)

  useEffect(() => {
    if (!trigger) return

    let frame = 0
    let start = 0
    const timeout = window.setTimeout(() => {
      if (prefersReducedMotion()) {
        setDisplayValue(value)
        return
      }

      const tick = (now: number) => {
        if (!start) start = now
        const progress = Math.min(1, (now - start) / (duration * 1000))
        const eased = 1 - Math.pow(1 - progress, 3)
        setDisplayValue(value * eased)

        if (progress < 1) {
          frame = window.requestAnimationFrame(tick)
        } else {
          setDisplayValue(value)
        }
      }

      frame = window.requestAnimationFrame(tick)
    }, delay * 1000)

    return () => {
      window.clearTimeout(timeout)
      window.cancelAnimationFrame(frame)
    }
  }, [delay, duration, trigger, value])

  return <>{displayValue.toFixed(decimalPlaces)}</>
}

function MatterAnimatedSpecValue({
  value,
  trigger,
  delay,
}: {
  value: string
  trigger: boolean
  delay: number
}) {
  const numericMatch = value.match(/^(\d+(?:\.\d+)?)(.*)$/)

  if (numericMatch) {
    const numericValue = Number(numericMatch[1])
    const suffix = numericMatch[2]
    const decimalPlaces = numericMatch[1].includes(".") ? numericMatch[1].split(".")[1].length : 0

    return (
      <>
        <MatterNumberTicker
          value={numericValue}
          trigger={trigger}
          delay={delay}
          decimalPlaces={decimalPlaces}
        />
        {suffix}
      </>
    )
  }

  return (
    <MatterTextScramble trigger={trigger} delay={delay} duration={0.75}>
      {value}
    </MatterTextScramble>
  )
}

const matterFontStack =
  'var(--font-sans, Geist, Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif)'

const MATTER_HERO_CSS = `
.projecto-matter-scroll-scene {
  position: relative;
  overflow: clip;
  background: #000;
  --projecto-arm-offset: 0px;
  --projecto-arm-layer-shift: clamp(42px, 6vh, 72px);
}

.projecto-matter-hero {
  position: relative;
  isolation: isolate;
  display: flex;
  min-height: 100vh;
  flex-direction: column;
  overflow: hidden;
  background: #000;
  color: #fff;
  font-family: ${matterFontStack};
  --arm-top-padding: clamp(94px, 12vh, 116px);
  padding: var(--arm-top-padding) 0 1.5rem;
}

.projecto-matter-hero::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(ellipse at 55% 46%, rgba(150, 170, 190, 0.18), transparent 34%),
    linear-gradient(180deg, rgba(255, 255, 255, 0.04), transparent 32%, rgba(255, 255, 255, 0.03));
}

.projecto-matter-hero-model-shell {
  position: sticky;
  z-index: 4;
  top: 0;
  height: 100vh;
  margin-bottom: -100vh;
  width: 100%;
  pointer-events: none;
  filter: drop-shadow(0 42px 80px rgba(0, 0, 0, 0.45));
}

.projecto-matter-hero-model {
  position: absolute;
  left: 50%;
  top: 50vh;
  width: min(100vw, 1600px);
  aspect-ratio: 2 / 1;
  transform: translate(-50%, -50%) translateY(calc(var(--projecto-arm-offset) + var(--projecto-arm-layer-shift)));
  transform-origin: 50% 52%;
  pointer-events: none;
  will-change: transform, opacity;
}

.projecto-matter-hero-model.is-intro-ready {
  animation: projecto-matter-arm-arrive 2.25s cubic-bezier(0.2, 0.78, 0.2, 1) 0.08s both;
}

@keyframes projecto-matter-arm-arrive {
  0% {
    opacity: 0.94;
    transform: translate(-50%, -50%) translateY(calc(var(--projecto-arm-offset) + var(--projecto-arm-layer-shift))) scale(1.48);
  }

  42% {
    opacity: 1;
    transform: translate(-50%, -50%) translateY(calc(var(--projecto-arm-offset) + var(--projecto-arm-layer-shift))) scale(1.18);
  }

  78% {
    opacity: 1;
    transform: translate(-50%, -50%) translateY(calc(var(--projecto-arm-offset) + var(--projecto-arm-layer-shift))) scale(1.03);
  }

  100% {
    opacity: 1;
    transform: translate(-50%, -50%) translateY(calc(var(--projecto-arm-offset) + var(--projecto-arm-layer-shift))) scale(1);
  }
}

@keyframes projecto-matter-arm-arrive-mobile {
  0% {
    opacity: 0.94;
    transform: translate(-50%, -50%) translateY(calc(var(--projecto-arm-offset) + var(--projecto-arm-layer-shift))) scale(1.32);
  }

  42% {
    opacity: 1;
    transform: translate(-50%, -50%) translateY(calc(var(--projecto-arm-offset) + var(--projecto-arm-layer-shift))) scale(1.12);
  }

  78% {
    opacity: 1;
    transform: translate(-50%, -50%) translateY(calc(var(--projecto-arm-offset) + var(--projecto-arm-layer-shift))) scale(1.02);
  }

  100% {
    opacity: 1;
    transform: translate(-50%, -50%) translateY(calc(var(--projecto-arm-offset) + var(--projecto-arm-layer-shift))) scale(1);
  }
}

@media (max-width: 900px) {
  .projecto-matter-hero-model.is-intro-ready {
    animation-name: projecto-matter-arm-arrive-mobile;
  }
}

@media (prefers-reduced-motion: reduce) {
  .projecto-matter-hero-model.is-intro-ready {
    animation: none;
  }
}

.projecto-matter-hero-model::after {
  content: "";
  position: absolute;
  z-index: 0;
  left: 50%;
  top: 58%;
  width: min(42vw, 560px);
  height: min(18vw, 210px);
  transform: translate(-50%, -50%);
  border-radius: 999px;
  background: radial-gradient(ellipse, rgba(255, 255, 255, 0.13), transparent 65%);
  filter: blur(28px);
}

.projecto-matter-hero-model canvas {
  position: relative;
  z-index: 1;
  display: block;
  width: 100% !important;
  height: 100% !important;
  -webkit-mask-image: linear-gradient(180deg, #000 0%, #000 84%, rgba(0, 0, 0, 0.96) 89%, rgba(0, 0, 0, 0.82) 93%, rgba(0, 0, 0, 0.58) 96%, rgba(0, 0, 0, 0.34) 98%, rgba(0, 0, 0, 0.14) 99.3%, transparent 100%);
  mask-image: linear-gradient(180deg, #000 0%, #000 84%, rgba(0, 0, 0, 0.96) 89%, rgba(0, 0, 0, 0.82) 93%, rgba(0, 0, 0, 0.58) 96%, rgba(0, 0, 0, 0.34) 98%, rgba(0, 0, 0, 0.14) 99.3%, transparent 100%);
}

.projecto-matter-hero-inner {
  position: relative;
  z-index: 6;
  display: flex;
  min-height: calc(100vh - var(--arm-top-padding) - 1.5rem);
  flex-direction: column;
  justify-content: space-between;
  gap: clamp(96px, 13vh, 124px);
  width: min(1280px, calc(100vw - 32px));
  margin: 0 auto;
  padding: 0;
}

.projecto-matter-hero-copy {
  display: grid;
  grid-template-columns: 1fr;
  align-items: center;
  gap: 1rem;
}

.projecto-matter-hero h1 {
  margin: 0;
  color: #fff;
  font-size: clamp(1.5rem, 5vw, 3.75rem);
  font-family: inherit;
  text-align: left;
  text-transform: none;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0;
}

.projecto-matter-hero-lede {
  margin: 0;
  max-width: none;
  color: rgba(255, 255, 255, 0.78);
  font-size: 1rem;
  font-weight: 400;
  line-height: 1.5;
  letter-spacing: 0;
}

.projecto-matter-hero-kicker {
  display: block;
  margin-bottom: 0.35rem;
  color: rgba(255, 255, 255, 0.9);
  font-family: inherit;
  font-size: inherit;
  font-weight: 500;
  line-height: inherit;
  letter-spacing: 0;
  text-transform: none;
}

.projecto-matter-wordmark {
  position: absolute;
  z-index: 1;
  left: 50%;
  right: auto;
  top: 54%;
  display: flex;
  align-items: center;
  justify-content: center;
  width: min(1280px, calc(100vw - 48px));
  max-width: none;
  transform: translate(-50%, -50%);
  color: rgba(54, 58, 64, 0.72);
  font-family: "Orbitron Variable", ${matterFontStack};
  font-size: clamp(6rem, 13.8vw, 13rem);
  font-weight: 800;
  line-height: 0.9;
  letter-spacing: 0;
  text-align: center;
  text-shadow: none;
  pointer-events: none;
  user-select: none;
  filter: none;
}

.projecto-matter-hero-bottom {
  position: relative;
  z-index: 5;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 32px;
}

.projecto-matter-hero-copy {
  position: relative;
  z-index: 5;
}

.projecto-matter-specs {
  position: relative;
  display: flex;
  min-height: max(100vh, 800px);
  margin-top: -1px;
  align-items: flex-end;
  overflow: clip;
  background: #000;
  color: #fff;
  font-family: ${matterFontStack};
}

.projecto-matter-specs-sticky {
  position: relative;
  z-index: 3;
  display: grid;
  grid-template-columns: minmax(220px, 330px) minmax(0, 1fr);
  align-items: end;
  gap: clamp(24px, 4vw, 72px);
  width: min(1280px, calc(100vw - 48px));
  margin: 0 auto;
  padding: 0 0 clamp(32px, 5vh, 72px);
  pointer-events: none;
}

.projecto-matter-specs::after {
  content: "";
  position: absolute;
  inset: auto 0 0;
  height: 22vh;
  pointer-events: none;
  background: linear-gradient(180deg, transparent, #000 82%);
}

.projecto-spec-stat-list {
  position: relative;
  z-index: 4;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-self: stretch;
  max-width: 340px;
  pointer-events: auto;
}

.projecto-spec-stat {
  padding: clamp(14px, 2vh, 24px) 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.13);
  opacity: 1;
  transform: translateY(0);
}

.projecto-spec-stat:first-child {
  border-top: 0;
}

.projecto-spec-stat > span {
  display: block;
  color: rgba(255, 255, 255, 0.52);
  font-size: clamp(0.9rem, 1.25vw, 1.22rem);
  font-weight: 300;
  line-height: 1.1;
  letter-spacing: 0;
}

.projecto-spec-stat strong {
  display: block;
  margin-top: 0.42rem;
  color: #fff;
  font-size: clamp(1.65rem, 3.2vw, 3.25rem);
  font-weight: 500;
  line-height: 1;
  letter-spacing: 0;
}

.projecto-spec-model-wrap {
  position: relative;
  z-index: 1;
  min-height: min(88vh, 860px);
  pointer-events: none;
}

.projecto-spec-hotspots {
  position: absolute;
  z-index: 6;
  inset: 0;
  visibility: hidden;
  pointer-events: none;
}

.projecto-spec-hotspots.is-visible {
  visibility: visible;
  pointer-events: auto;
}

.projecto-spec-point {
  position: absolute;
  z-index: 6;
  left: var(--hotspot-x);
  top: var(--hotspot-y);
  width: 0;
  height: 0;
  opacity: 0;
  pointer-events: auto;
  transition: opacity 260ms ease;
}

.projecto-spec-hotspots.is-visible .projecto-spec-point {
  opacity: 1;
}

.projecto-spec-hotspot {
  position: absolute;
  z-index: 8;
  left: 0;
  top: 0;
  display: grid;
  width: clamp(28px, 2.8vw, 44px);
  aspect-ratio: 1;
  place-items: center;
  transform: translate(-50%, -50%);
  border: 0;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.3);
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.34), 0 0 28px rgba(255, 255, 255, 0.18);
  cursor: pointer;
  pointer-events: auto;
}

.projecto-spec-hotspot::before {
  content: "";
  width: 58%;
  aspect-ratio: 1;
  border-radius: inherit;
  background: rgba(255, 255, 255, 0.86);
}

.projecto-spec-hotspot::after {
  content: "";
  position: absolute;
  inset: -8px;
  border-radius: inherit;
  border: 1px solid rgba(255, 255, 255, 0.18);
  opacity: 0;
  transform: scale(0.86);
  transition: opacity 180ms ease, transform 180ms ease;
}

.projecto-spec-hotspot.is-active::after,
.projecto-spec-hotspot:hover::after,
.projecto-spec-hotspot:focus-visible::after {
  opacity: 1;
  transform: scale(1);
}

.projecto-spec-callout {
  position: absolute;
  z-index: 7;
  left: 0;
  top: 0;
  visibility: hidden;
  opacity: 0;
  pointer-events: none;
  overflow: visible;
  transform: translateY(8px) scale(0.97);
  transition: visibility 0s linear 220ms, opacity 220ms ease, transform 220ms ease;
}

.projecto-spec-hotspots.is-visible .projecto-spec-point.is-active .projecto-spec-callout,
.projecto-spec-hotspots.is-visible .projecto-spec-point.is-previewed .projecto-spec-callout {
  visibility: visible;
  opacity: 1 !important;
  transform: translateY(0) scale(1) !important;
  transition-delay: 0s;
}

.projecto-spec-info-line {
  position: absolute;
  left: 0;
  top: 0;
  width: 267px;
  height: 117px;
  color: rgba(255, 255, 255, 0.17);
  transform: translate(var(--line-x), var(--line-y)) rotate(var(--line-rotate)) scale(var(--line-scale-x), var(--line-scale-y));
  transform-origin: 0 0;
  overflow: visible;
  pointer-events: none;
}

.projecto-spec-info-line path {
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  transition: stroke-dashoffset 520ms ease 80ms, opacity 220ms ease;
}

.projecto-spec-hotspots.is-visible .projecto-spec-point.is-active .projecto-spec-info-line path,
.projecto-spec-hotspots.is-visible .projecto-spec-point.is-previewed .projecto-spec-info-line path {
  stroke-dashoffset: 0 !important;
}

.projecto-spec-callout-card {
  position: absolute;
  left: var(--card-x);
  top: var(--card-y);
  /* Keep the entire callout inside the scene as its anchor moves with the model. */
  transform: translate(
    min(0px, calc(50vw + var(--to-center, 50vw) - var(--card-x) - 100% - 20px)),
    min(0px, calc(50vh + var(--to-center-y, 0px) - var(--card-y) - 100%))
  );
  width: min(360px, 28vw);
  min-width: 300px;
  padding: clamp(24px, 2.5vw, 36px);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 12px;
  background: rgba(3, 3, 3, 0.76);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.03), 0 22px 70px rgba(0, 0, 0, 0.42);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  max-height: calc(100dvh - 140px);
  overflow-y: auto;
  pointer-events: auto;
}

.projecto-spec-callout-card.has-media {
  width: min(500px, 37vw);
  min-width: 390px;
  padding: clamp(20px, 2vw, 28px);
}

.projecto-spec-callout-card.has-details {
  width: min(440px, 32vw);
  min-width: 330px;
}

.projecto-spec-callout-card.has-media.has-details {
  width: min(500px, 37vw);
  min-width: 390px;
}

.projecto-spec-callout-card h2 {
  margin: 0;
  color: #fff;
  font-size: clamp(1.45rem, 2.2vw, 2.25rem);
  font-weight: 600;
  line-height: 1.05;
  letter-spacing: 0;
}

.projecto-spec-callout-image {
  display: block;
  width: 100%;
  height: auto;
  max-height: min(174px, 19vh);
  margin-top: 0.85rem;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.95);
  object-fit: contain;
}

.projecto-spec-callout-card p {
  margin: 0.85rem 0 0.95rem;
  color: rgba(255, 255, 255, 0.58);
  font-size: clamp(0.9rem, 1vw, 1rem);
  font-weight: 400;
  line-height: 1.45;
  letter-spacing: 0;
}

.projecto-spec-callout-details {
  display: grid;
  gap: 0.48rem;
  margin: 0 0 1.15rem;
}

.projecto-spec-callout-detail {
  display: grid;
  grid-template-columns: minmax(74px, 0.28fr) minmax(0, 1fr);
  gap: 0.7rem;
  padding-top: 0.48rem;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

.projecto-spec-callout-detail dt {
  margin: 0;
  color: rgba(255, 255, 255, 0.92);
  font-family: var(--font-jetbrains-mono), ui-monospace, monospace;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  line-height: 1.45;
  text-transform: uppercase;
}

.projecto-spec-callout-detail dd {
  margin: 0;
  color: rgba(255, 255, 255, 0.66);
  font-size: clamp(0.78rem, 0.82vw, 0.9rem);
  line-height: 1.42;
  letter-spacing: 0;
}

.projecto-spec-callout-card button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.65rem;
  min-height: 50px;
  padding: 0 1.45rem;
  border: 1px solid rgba(255, 255, 255, 0.34);
  border-radius: 999px;
  background: #000;
  color: #fff;
  box-shadow:
    inset 0 0 0 4px rgba(255, 255, 255, 0.06),
    0 0 0 1px rgba(255, 255, 255, 0.08);
  font-size: 1rem;
  font-weight: 600;
  letter-spacing: 0;
}

.projecto-spec-card-wrap {
  position: relative;
  z-index: 5;
  display: none;
  align-items: center;
  pointer-events: auto;
}

.projecto-spec-card {
  position: relative;
  width: 100%;
  min-height: 320px;
  padding: clamp(28px, 3vw, 48px);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 18px;
  background: rgba(2, 2, 2, 0.72);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.03);
  clip-path: polygon(7% 0, 100% 0, 100% 84%, 93% 100%, 0 100%, 0 14%);
}

.projecto-spec-card::before {
  content: "";
  position: absolute;
  top: 42%;
  right: 100%;
  width: clamp(130px, 16vw, 270px);
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.16));
}

.projecto-spec-card h2 {
  margin: 0;
  color: #fff;
  font-size: clamp(1.7rem, 2.8vw, 3rem);
  font-weight: 600;
  line-height: 1.05;
  letter-spacing: 0;
}

.projecto-spec-card p {
  margin: 1.55rem 0 2.25rem;
  color: rgba(255, 255, 255, 0.58);
  font-size: clamp(1rem, 1.45vw, 1.35rem);
  font-weight: 400;
  line-height: 1.5;
  letter-spacing: 0;
}

.projecto-spec-card button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.65rem;
  min-height: 54px;
  padding: 0 1.6rem;
  border: 1px solid rgba(255, 255, 255, 0.34);
  border-radius: 999px;
  background: #000;
  color: #fff;
  box-shadow:
    inset 0 0 0 4px rgba(255, 255, 255, 0.06),
    0 0 0 1px rgba(255, 255, 255, 0.08);
  font-size: 1rem;
  font-weight: 600;
  letter-spacing: 0;
}

@media (min-width: 768px) {
  .projecto-matter-hero-copy {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 2rem;
  }
}

@media (max-width: 1180px) {
  .projecto-matter-hero-model {
    width: min(112vw, 1360px);
  }

  .projecto-matter-wordmark {
    width: min(1120px, calc(100vw - 40px));
    color: rgba(54, 58, 64, 0.7);
    font-size: clamp(5rem, 13.5vw, 10rem);
  }

  .projecto-matter-specs-sticky {
    grid-template-columns: minmax(190px, 280px) minmax(0, 1fr);
    width: min(100% - 40px, 1120px);
    gap: clamp(18px, 3vw, 42px);
  }

  .projecto-spec-callout-card {
    width: min(320px, 31vw);
    min-width: 270px;
  }

  .projecto-spec-callout-card.has-media {
    width: min(430px, 42vw);
    min-width: 340px;
  }

  .projecto-spec-callout-card.has-details {
    width: min(390px, 38vw);
    min-width: 300px;
  }

  .projecto-spec-callout-card.has-media.has-details {
    width: min(440px, 44vw);
    min-width: 350px;
  }
}

.projecto-matter-stat-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  max-width: 440px;
}

.projecto-matter-stat {
  min-width: 0;
  max-width: 152px;
  padding: 1rem;
  padding-left: 0;
}

.projecto-matter-stat + .projecto-matter-stat {
  border-left: 1px solid rgba(255, 255, 255, 0.12);
  padding-left: 1rem;
}

.projecto-matter-stat span {
  display: block;
  margin-bottom: 0.25rem;
  color: #fff;
  font-size: 1rem;
  font-weight: 500;
  letter-spacing: 0;
}

.projecto-matter-stat p {
  margin: 0 0 1.35rem;
  color: rgba(255, 255, 255, 0.68);
  font-size: 0.875rem;
  font-weight: 300;
  line-height: 1.35;
  letter-spacing: 0;
}

.projecto-matter-stat strong {
  display: inline-flex;
  align-items: center;
  gap: 0.625rem;
  color: #fff;
  font-size: 1.25rem;
  font-weight: 400;
  line-height: 1.2;
  letter-spacing: 0;
}

.projecto-matter-scroll {
  position: relative;
  display: grid;
  width: clamp(110px, 12vw, 170px);
  aspect-ratio: 1;
  place-items: center;
  flex: 0 0 auto;
  border: 1px solid rgba(255, 255, 255, 0.72);
  border-radius: 999px;
}

.projecto-matter-scroll::before {
  content: "";
  position: absolute;
  inset: 22%;
  border: 1px solid rgba(255, 255, 255, 0.72);
  border-radius: inherit;
}

.projecto-matter-scroll span {
  position: relative;
  z-index: 1;
  color: #fff;
}

.projecto-matter-scroll-arrow {
  font-size: clamp(36px, 5vw, 72px);
  line-height: 1;
}

.projecto-matter-scroll-text {
  position: absolute;
  inset: 0;
  animation: projecto-matter-spin 10s linear infinite;
  color: rgba(255, 255, 255, 0.78);
  font-size: 0.72rem;
  font-weight: 400;
  letter-spacing: 0;
  text-transform: uppercase;
}

.projecto-matter-scroll-text span {
  position: absolute;
  top: 50%;
  left: 50%;
  display: inline-block;
  transform:
    translate(-50%, -50%)
    rotate(calc(360deg / var(--total) * var(--index)))
    translateY(calc(clamp(45px, 5.4vw, 76px) * -1));
  transform-origin: center;
}

@keyframes projecto-matter-spin {
  to {
    transform: rotate(360deg);
  }
}

.projecto-matter-hero-fallback {
  position: absolute;
  inset: 18%;
  display: grid;
  place-items: center;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 28px;
  background: rgba(255, 255, 255, 0.04);
  color: rgba(255, 255, 255, 0.78);
  text-align: center;
  font-family: var(--font-jetbrains-mono), monospace;
  font-size: 12px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

@media (max-width: 900px) {
  .projecto-matter-hero-inner {
    width: min(100% - 32px, 720px);
    gap: clamp(74px, 11vh, 96px);
  }

  .projecto-matter-hero-copy {
    grid-template-columns: 1fr;
  }

  .projecto-matter-hero-model {
    opacity: 0.9;
    width: min(145vw, 1040px);
    aspect-ratio: 1.45 / 1;
  }

  .projecto-matter-wordmark {
    top: 55%;
    width: min(720px, calc(100vw - 32px));
    color: rgba(54, 58, 64, 0.68);
    font-size: clamp(3.8rem, 14.4vw, 7.2rem);
  }

  .projecto-matter-hero-bottom {
    align-items: flex-end;
  }

  .projecto-matter-stat-grid {
    width: min(100%, 440px);
  }

  .projecto-matter-scroll {
    display: none;
  }

  .projecto-matter-specs {
    min-height: 120vh;
    align-items: stretch;
  }

  .projecto-matter-specs-sticky {
    position: relative;
    grid-template-columns: 1fr;
    width: min(100% - 32px, 720px);
    gap: 28px;
    padding: 72px 0;
    align-items: start;
  }

  .projecto-spec-stat-list {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    max-width: none;
  }

  .projecto-spec-stat {
    padding: 16px;
  }

  .projecto-spec-stat strong {
    font-size: clamp(1.45rem, 7vw, 2.45rem);
  }

  .projecto-spec-model-wrap {
    min-height: min(52vh, 460px);
  }

  .projecto-spec-hotspots {
    display: none;
  }

  .projecto-spec-card-wrap {
    display: flex;
    align-items: stretch;
  }

  .projecto-spec-card::before {
    display: none;
  }

  .projecto-spec-callout {
    display: none;
  }
}

@media (max-width: 560px) {
  .projecto-matter-hero-inner {
    width: min(100% - 28px, 420px);
    padding-top: 0;
  }

  .projecto-matter-hero h1 {
    font-size: clamp(2rem, 12vw, 3.2rem);
  }

  .projecto-matter-hero-model {
    opacity: 0.82;
    width: min(170vw, 720px);
  }

  .projecto-matter-wordmark {
    top: 58%;
    width: min(420px, calc(100vw - 28px));
    color: rgba(54, 58, 64, 0.66);
    font-size: clamp(2.6rem, 13.5vw, 4.2rem);
  }

  .projecto-matter-specs-sticky {
    width: min(100% - 28px, 420px);
    padding: 64px 0;
  }

  .projecto-spec-stat-list {
    grid-template-columns: 1fr 1fr;
  }

  .projecto-spec-stat > span {
    font-size: 0.88rem;
  }

  .projecto-spec-card {
    min-height: 260px;
    padding: 26px;
  }
}

.projecto-robot-window:is([data-mode="projection"], [data-mode="screen"]) canvas {
  touch-action: none;
}

.projecto-gesture-select {
  display: none;
}

.projecto-gesture-options button {
  border: 0;
  cursor: pointer;
  font-family: inherit;
}

@media (max-width: 700px) {
  .projecto-robot-controls {
    display: grid !important;
    grid-template-columns: repeat(4, 1fr);
    bottom: 12px !important;
    width: min(288px, calc(100% - 20px));
  }

  .projecto-robot-controls > div[aria-hidden] {
    display: none;
  }

  .projecto-robot-controls > button {
    width: 100% !important;
    font-size: 9px !important;
  }

  .projecto-gesture-panel {
    left: 12px !important;
    top: 12px !important;
  }

  .projecto-gesture-panel[data-debug="false"] {
    width: auto !important;
  }

  .projecto-gesture-panel[data-debug="true"] {
    bottom: 164px !important;
  }

  .projecto-gesture-label, .projecto-gesture-options {
    display: none !important;
  }

  .projecto-gesture-select {
    display: block;
    background: #19262c;
    color: #bffff0;
    font: inherit;
    font-size: 12px;
    padding: 7px;
    border: 1px solid rgba(151,255,219,0.2);
    border-radius: 8px;
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .projecto-spec-stat {
    opacity: 1;
    transform: none;
    animation: none !important;
  }
}
`

// ── tuned config ──
type ChainCfg = {
  name: string
  axis: "x" | "y" | "z"
  min: number
  max: number
  maxAngVel: number // rad/s — per-joint motor speed limit (the secret sauce)
}
const CONFIG = {
  camera: {
    fov: 38,
    position: [1.04612, -0.52016, -0.50515] as [number, number, number],
    target: [-0.23608, -0.46363, -1.81713] as [number, number, number],
  },
  // Critically-damped spring for the IK target. Higher omega = snappier follow.
  spring: { omega: 14 },
  ik: { iterations: 3 },
  reach: {
    enabled: true,
    floorY: -0.7675406336784363,
    floorMargin: 0.1,
    maxRadius: 0.45,
    softMinRadius: 0.22, // soft 3D repulsion threshold
    softMinStrength: 0.6,
    // XZ-only exclusion cylinder around the base axis. Must be at least
    // baseRadius + headRadius + safety, otherwise the head MESH (which has
    // volume) will clip into the base side wall even when the head's CENTER
    // is technically outside the cylinder. Bump higher if you still see
    // clipping; lower if the dead zone feels too big.
    baseClearXZ: 0.32,
  },
  // Base joints sluggish, distal joints quick → procedural "motorized" cascade.
  // joint_1 yaw is faster than the others so the base can re-align quickly on
  // big mouse jumps; this is critical because joint_2/3/4 IK is paused while
  // joint_1 is significantly off-target (see joint1AlignThreshold below).
  chain: [
    { name: "joint_1", axis: "y", min: -1.5, max: 1.5, maxAngVel: 5.0 },
    { name: "joint_2", axis: "x", min: -1.0, max: 1.0, maxAngVel: 3.0 },
    { name: "joint_3", axis: "x", min: 0.3, max: 2.4, maxAngVel: 4.5 },
    { name: "joint_4", axis: "x", min: -2.0, max: -0.2, maxAngVel: 6.0 },
  ] as ChainCfg[],
  // joint_2/3/4 IK speed is scaled by how aligned joint_1 is to its target
  // yaw. Below `fullSpeedBelow`: full speed. Above `frozenAbove`: frozen.
  // Linear ramp in between (smoothstep). This prevents transient clipping
  // during fast horizontal mouse sweeps without the binary "turn-then-reach"
  // jerk that a hard threshold produces.
  joint1Align: { fullSpeedBelow: 0.05, frozenAbove: 0.5 },
  endEffector: "head",

  // ── Idle: cycle through the 4 named poses ──
  idle: {
    enterDelaySeconds: 1.2, // grace period after mouse leaves
    poseGapSeconds: 0.4, // pause between poses in the cycle
    cycle: ["rest", "extend", "stand", "project"] as const,
  },

  // ── Click "peck" action ──
  click: {
    impulseSpeed: 6.0, // m/s injected into spring velocity
    beamAttack: 0.08,
    beamHold: 0.6,
    beamRelease: 0.4,
  },

  // ── Pose system (continuous bias, not hard override) ──
  poses: {
    rest: {
      joints: { joint_1: 0, joint_2: -1.68, joint_3: 3.141592, joint_4: -3 },
    },
    stand: {
      joints: { joint_1: 0, joint_2: 0, joint_3: 0, joint_4: 0 },
    },
    extend: {
      joints: { joint_1: 0, joint_2: 0.66, joint_3: 0, joint_4: -0.63 },
    },
    project: {
      joints: { joint_1: 0, joint_2: -1.68, joint_3: 3.141592, joint_4: -3 },
      headEuler: [0, 0, -Math.PI / 2] as [number, number, number],
    },
  } as Record<string, { joints: Record<string, number>; headEuler?: [number, number, number] }>,
  // ── Pose animation ──
  // Click button → snapshot current joint angles → ease to target over
  // transitionSeconds → hold for holdSeconds → release (IK resumes; the
  // per-joint maxAngVel naturally smooths the handoff back).
  poseAnim: {
    transitionSeconds: 0.9,
    holdSeconds: 1.5,
  },
}

type LockModeT = "free" | keyof typeof CONFIG.poses
type InteractionMode = "none" | "screen" | "projection"

function BottomBar({
  lockedMode,
  setLockedMode,
  demoActive,
  setDemoActive,
  projectActive,
  setProjectActive,
  interactionMode,
  setInteractionMode,
  lang,
  triggerPoseRef,
  releasePoseRef,
}: {
  lockedMode: LockModeT
  setLockedMode: (m: LockModeT) => void
  demoActive: boolean
  setDemoActive: React.Dispatch<React.SetStateAction<boolean>>
  projectActive: boolean
  setProjectActive: React.Dispatch<React.SetStateAction<boolean>>
  interactionMode: InteractionMode
  setInteractionMode: React.Dispatch<React.SetStateAction<InteractionMode>>
  lang: "en" | "cn"
  triggerPoseRef: React.MutableRefObject<((name: keyof typeof CONFIG.poses, pin?: boolean) => void) | null>
  releasePoseRef: React.MutableRefObject<(() => void) | null>
}) {
  const [hovered, setHovered] = useState<LockModeT | null>(null)
  // While a scene mode is on, the arm is pinned to its scene pose and
  // pose buttons are inert: no hover preview (would yank the arm off its
  // pose) and no pose-button highlighting.
  const sceneLocked = demoActive || projectActive || interactionMode !== "none"
  const previewPose = (m: LockModeT) => {
    if (sceneLocked) return
    setHovered(m)
    if (m === "free") releasePoseRef.current?.()
    else triggerPoseRef.current?.(m, true)
  }
  const clearHover = () => {
    if (sceneLocked) return
    setHovered(null)
    if (lockedMode === "free") releasePoseRef.current?.()
    else triggerPoseRef.current?.(lockedMode, true)
  }
  const poses: Array<{ name: LockModeT; label: string }> = [
    { name: "free",    label: COPY.poseFree[lang] },
    { name: "stand",   label: COPY.poseStand[lang] },
    { name: "extend",  label: COPY.poseExtend[lang] },
    { name: "rest",    label: COPY.poseRest[lang] },
  ]
  const baseBtn: React.CSSProperties = {
    position: "relative",
    width: "clamp(42px, 11.5vw, 64px)",
    height: "clamp(50px, 14vw, 64px)",
    padding: "6px 4px",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: "rgba(255,255,255,0.14)",
    borderRadius: "12px",
    background: "rgba(255,255,255,0.04)",
    color: "#ffffff",
    cursor: "pointer",
    fontFamily: "var(--font-jetbrains-mono), monospace",
    fontSize: "clamp(7px, 2.3vw, 9px)",
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    transition: "background 0.18s, color 0.18s, border-color 0.18s",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "clamp(3px, 1.3vw, 5px)",
    fontWeight: 600,
    textAlign: "center",
    whiteSpace: "nowrap",
    overflow: "hidden",
  }
  const activeBtn: React.CSSProperties = {
    ...baseBtn,
    background: "rgba(62, 68, 76, 0.92)",
    color: "#ffffff",
    borderColor: "rgba(255,255,255,0.22)",
  }
  const dimLockedBtn: React.CSSProperties = {
    ...baseBtn,
    background: "rgba(40, 44, 50, 0.55)",
    color: "rgba(255,255,255,0.55)",
  }
  const getPoseStyle = (name: LockModeT): React.CSSProperties => {
    // Notes / Project own the pose slot — every pose button sits flat.
    if (sceneLocked) return baseBtn
    if (hovered === name) return activeBtn
    if (hovered && lockedMode === name) return dimLockedBtn
    if (!hovered && lockedMode === name) return activeBtn
    return baseBtn
  }
  const sepStyle: React.CSSProperties = {
    width: "1px",
    height: "22px",
    background: "rgba(255,255,255,0.12)",
    margin: "0 4px",
  }
  return (
    <div
      className="projecto-robot-controls"
      style={{
        position: "absolute",
        bottom: "24px",
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 3,
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: "clamp(3px, 1vw, 6px)",
        padding: "clamp(5px, 1.6vw, 8px)",
        border: "1px solid rgba(255,255,255,0.1)",
        borderRadius: "16px",
        background: "rgba(12,14,18,0.55)",
        backdropFilter: "blur(14px)",
        WebkitBackdropFilter: "blur(14px)",
        pointerEvents: "auto",
      }}
    >
      {poses.map((p) => (
        <button
          key={p.name}
          aria-pressed={!sceneLocked && lockedMode === p.name}
          onClick={() => {
            // Clicking any pose while a scene is on cancels that scene.
            if (demoActive) setDemoActive(false)
            if (projectActive) setProjectActive(false)
            if (interactionMode !== "none") setInteractionMode("none")
            setLockedMode(p.name)
          }}
          onMouseEnter={() => previewPose(p.name)}
          onMouseLeave={clearHover}
          style={getPoseStyle(p.name)}
        >
          {!sceneLocked && lockedMode === p.name && <SelectedDot />}
          {p.label}
        </button>
      ))}
      <div aria-hidden style={sepStyle} />
      <button
        onClick={() =>
          setDemoActive((v) => {
            const next = !v
            if (next) {
              setProjectActive(false)
              setInteractionMode("none")
            }
            return next
          })
        }
        aria-pressed={demoActive}
        style={demoActive ? activeBtn : baseBtn}
      >
        {demoActive && <SelectedDot />}
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M4 4 H12 V20 H4 Z" />
          <path d="M12 4 H20 V20 H12 Z" />
          <line x1="7" y1="9" x2="10" y2="9" />
          <line x1="7" y1="13" x2="10" y2="13" />
          <line x1="14" y1="9" x2="17" y2="9" />
          <line x1="14" y1="13" x2="17" y2="13" />
        </svg>
        <span>{COPY.demoLabel[lang]}</span>
      </button>
      <button
        onClick={() =>
          setProjectActive((v) => {
            const next = !v
            if (next) {
              setDemoActive(false)
              setInteractionMode("none")
              setLockedMode("project")
            } else setLockedMode("free")
            return next
          })
        }
        aria-pressed={projectActive}
        style={projectActive ? activeBtn : baseBtn}
      >
        {projectActive && <SelectedDot />}
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
          <rect x="3" y="5" width="18" height="11" rx="1.5" />
          <line x1="8" y1="20" x2="16" y2="20" />
          <line x1="12" y1="16" x2="12" y2="20" />
          <circle cx="17" cy="10.5" r="1" fill="currentColor" />
        </svg>
        <span>{COPY.sceneProject[lang]}</span>
      </button>
      <button
        onClick={() =>
          setInteractionMode((mode) => {
            const next: InteractionMode = mode === "screen" ? "none" : "screen"
            if (next === "screen") {
              setDemoActive(false)
              setProjectActive(false)
              setLockedMode("stand")
            } else setLockedMode("free")
            return next
          })
        }
        aria-pressed={interactionMode === "screen"}
        style={interactionMode === "screen" ? activeBtn : baseBtn}
        aria-label={lang === "cn" ? "屏幕交互模式" : "Screen interaction mode"}
      >
        {interactionMode === "screen" && <SelectedDot />}
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
          <rect x="5" y="4" width="14" height="16" rx="7" />
          <path d="M9 10 H15" />
          <path d="M9 14 H15" />
          <circle cx="16" cy="8" r="1" fill="currentColor" stroke="none" />
        </svg>
        <span>{COPY.sceneScreen[lang]}</span>
      </button>
      <button
        onClick={() =>
          setInteractionMode((mode) => {
            const next: InteractionMode = mode === "projection" ? "none" : "projection"
            if (next === "projection") {
              setDemoActive(false)
              setProjectActive(false)
              setLockedMode("extend")
            } else setLockedMode("free")
            return next
          })
        }
        aria-pressed={interactionMode === "projection"}
        style={interactionMode === "projection" ? activeBtn : baseBtn}
        aria-label={lang === "cn" ? "投影交互模式" : "Projection interaction mode"}
      >
        {interactionMode === "projection" && <SelectedDot />}
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M6 18 H18" />
          <path d="M9 16 L12 8 L15 16" />
          <path d="M12 8 V5" />
          <path d="M5.5 6.5 C7.5 4.9 10 4 12 4 C14 4 16.5 4.9 18.5 6.5" />
          <circle cx="12" cy="18" r="1.2" fill="currentColor" stroke="none" />
        </svg>
        <span>{COPY.sceneGesture[lang]}</span>
      </button>
    </div>
  )
}

function SelectedDot() {
  return (
    <span
      aria-hidden
      style={{
        position: "absolute",
        top: "6px",
        right: "6px",
        width: "7px",
        height: "7px",
        borderRadius: "50%",
        background: "#5BE07E",
        boxShadow: "0 0 6px rgba(91, 224, 126, 0.85), 0 0 2px rgba(91, 224, 126, 1)",
      }}
    />
  )
}

function MatterInfoLine({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      width="267"
      height="117"
      viewBox="0 0 267 117"
      fill="none"
    >
      <path
        d="M0.0585938 0.998291L184.007 11.7286L265.251 115.966"
        pathLength={1}
        stroke="currentColor"
        strokeWidth="2"
      />
    </svg>
  )
}

export default function RobotArmHero({ project }: { project: Project }) {
  const matterSceneRef = useRef<HTMLDivElement>(null)
  const heroMountRef = useRef<HTMLDivElement>(null)
  const heroModelReadyRef = useRef(false)
  const heroIntroPlayedRef = useRef(false)
  const mountRef = useRef<HTMLDivElement>(null)
  const heroNear = useNearViewer(matterSceneRef)
  const stageNear = useNearViewer(mountRef)
  const [modelManager] = useState(() => new THREE.LoadingManager())
  const armModel = useRef<Promise<THREE.Group> | null>(null)

  // Both views share the GLB geometry. Each animates its own joints and screen materials.
  async function loadArm() {
    armModel.current ??= new GLTFLoader(modelManager)
      .loadAsync("/projects/projecto/models/robot-arm.glb")
      .then(({ scene }) => scene)
      .catch((error) => {
        armModel.current = null
        throw error
      })
    const root = (await armModel.current).clone()
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return
      node.material = Array.isArray(node.material)
        ? node.material.map((material: THREE.Material) => material.clone())
        : node.material.clone()
    })
    return root
  }

  useEffect(() => () => {
    modelManager.abort()
    armModel.current = null
  }, [modelManager])

  type LockMode = "free" | keyof typeof CONFIG.poses
  const triggerPoseRef = useRef<((name: keyof typeof CONFIG.poses, pin?: boolean) => void) | null>(null)
  const releasePoseRef = useRef<(() => void) | null>(null)
  const startBeamRef = useRef<(() => void) | null>(null)
  const lockedModeRef = useRef<LockMode>("free")
  const beamPinnedRef = useRef(false)
  const [lockedMode, setLockedMode] = useState<LockMode>("free")
  const [demoActive, setDemoActive] = useState(false)
  const demoActiveRef = useRef(false)
  const [projectActive, setProjectActive] = useState(false)
  const projectActiveRef = useRef(false)
  const [interactionMode, setInteractionMode] = useState<InteractionMode>("none")
  const interactionModeRef = useRef<InteractionMode>("none")
  const [projectionGestureMode, setProjectionGestureMode] = useState<ProjectionGestureMode>("tap")
  const projectionGestureModeRef = useRef<ProjectionGestureMode>("tap")
  const resetProjectionGestureRef = useRef<(() => void) | null>(null)
  const clearProjectionMenuRef = useRef<(() => void) | null>(null)
  const handPoseActorRef = useRef<ProjectoHandActor | null>(null)
  const [handPoseDebuggerOpen, setHandPoseDebuggerOpen] = useState(false)
  const handPoseDebuggerOpenRef = useRef(false)
  const [handPoseDebuggerTarget, setHandPoseDebuggerTarget] = useState<ProjectoHandPoseEditTarget>("initial")
  const handPoseDebuggerTargetRef = useRef<ProjectoHandPoseEditTarget>("initial")
  const [handPoseDebuggerBone, setHandPoseDebuggerBone] = useState(PROJECTO_HAND_POSE_DEBUG_BONES[0].id)
  const [handPoseDebuggerValue, setHandPoseDebuggerValue] = useState<ProjectoHandPoseTuple>([0, 0, 0])
  const [handPoseOverrides, setHandPoseOverrides] = useState<ProjectoHandPoseOverrides>(() => {
    if (typeof window === "undefined") return {}
    try {
      const saved = window.localStorage.getItem(PROJECTO_HAND_POSE_DEBUG_STORAGE_KEY)
      if (!saved) return {}
      const parsed = JSON.parse(saved) as ProjectoHandPoseOverrides | null
      return parsed && typeof parsed === "object" ? parsed : {}
    } catch (error) {
      console.warn("Unable to restore ProjecTo hand pose debugger values", error)
      return {}
    }
  })
  const handPoseOverridesRef = useRef<ProjectoHandPoseOverrides>({})
  const [handPoseRecordText, setHandPoseRecordText] = useState("")
  const [handPoseActorVersion, setHandPoseActorVersion] = useState(0)
  const [heroWebglFailed, setHeroWebglFailed] = useState(false)
  const [activeSpecPoint, setActiveSpecPoint] = useState<(typeof SPEC_POINTS)[number]["id"]>("base")
  const [hoveredSpecPoint, setHoveredSpecPoint] = useState<(typeof SPEC_POINTS)[number]["id"] | null>(null)
  const [heroTextVisible, setHeroTextVisible] = useState(false)
  const [specDotsVisible, setSpecDotsVisible] = useState(false)
  const [specStatsVisible, setSpecStatsVisible] = useState(false)
  const [webglFailed, setWebglFailed] = useState(false)
  const { lang } = useLang()
  const langRef = useRef(lang)
  const scrollLetters = SCROLL_TEXT[lang].split("")
  const activeSpec = SPEC_POINTS.find((point) => point.id === activeSpecPoint) ?? SPEC_POINTS[SPEC_POINTS.length - 1]
  const nextPart = () => {
    const index = SPEC_POINTS.findIndex((point) => point.id === activeSpecPoint)
    setHoveredSpecPoint(null)
    setActiveSpecPoint(SPEC_POINTS[(index + 1) % SPEC_POINTS.length].id)
  }
  const playHeroModelIntro = () => {
    const mount = heroMountRef.current
    if (!mount || !heroModelReadyRef.current || heroIntroPlayedRef.current) return

    heroIntroPlayedRef.current = true
    mount.classList.remove("is-intro-ready")
    void mount.offsetWidth
    mount.classList.add("is-intro-ready")
  }

  useEffect(() => {
    const scene = matterSceneRef.current
    if (!scene) return
    const dialog = scene.closest("dialog")
    const scrollRoot = dialog ?? window
    const heroSection = scene.querySelector<HTMLElement>("#projecto-matter-hero")
    const specsSection = scene.querySelector<HTMLElement>("#projecto-matter-specs")
    const modelLayer = heroMountRef.current
    let lastArmOffset = Number.NaN
    let heroVisible = false
    let dotsVisible = false
    let statsVisible = false

    const handleScroll = () => {
      const height = dialog?.clientHeight || window.innerHeight
      const top = dialog?.getBoundingClientRect().top ?? 0
      const scrollTop = dialog?.scrollTop ?? window.scrollY
      const sceneRect = scene.getBoundingClientRect()
      const sceneTop = sceneRect.top - top + scrollTop
      const landingLift = Math.min(height * 0.12, window.innerWidth < 700 ? 64 : 104)
      const heroRect = heroSection?.getBoundingClientRect()
      const specsTop = (specsSection?.getBoundingClientRect().top ?? Number.POSITIVE_INFINITY) - top
      const modelHeight = modelLayer?.getBoundingClientRect().height ?? height * 0.82
      const layerShift = Math.min(72, Math.max(42, height * 0.06))
      const restingCanvasBottomY = sceneTop + height * 0.5 + modelHeight * 0.5 + layerShift
      const movementStartY = restingCanvasBottomY - height
      const landingY = specsSection
        ? scrollTop + specsTop - height * 0.08
        : movementStartY + height
      const movementDistance = Math.max(1, landingY - movementStartY)
      const movementProgress = Math.max(0, Math.min(1, (scrollTop - movementStartY) / movementDistance))
      const hasReachedLanding = specsTop <= height * 0.08
      const landedOffset = hasReachedLanding ? -landingLift : movementProgress * -landingLift
      const exitOffset = Math.min(0, (sceneRect.bottom - top) - height)
      const armOffset = landedOffset + exitOffset
      const roundedArmOffset = Math.round(armOffset)
      if (lastArmOffset !== roundedArmOffset) {
        lastArmOffset = roundedArmOffset
        scene.style.setProperty("--projecto-arm-offset", `${roundedArmOffset}px`)
      }

      const next = movementProgress >= 0.98 && (sceneRect.bottom - top) > height * 0.24
      if (dotsVisible !== next) {
        dotsVisible = next
        if (!next) setHoveredSpecPoint(null)
        setSpecDotsVisible(next)
      }

      const heroNext = heroRect
        ? heroRect.top - top < height * 0.92 && heroRect.bottom - top > height * 0.12
        : false
      if (heroVisible !== heroNext) {
        heroVisible = heroNext
        if (heroNext) {
          setHeroTextVisible(true)
          playHeroModelIntro()
        }
      }

      const statsNext = specsTop < height * 0.92 && (sceneRect.bottom - top) > height * 0.18
      if (statsVisible !== statsNext) {
        statsVisible = statsNext
        setSpecStatsVisible(statsNext)
      }
    }

    let raf = 0
    const syncScroll = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        handleScroll()
      })
    }

    handleScroll()
    const observer = new ResizeObserver(syncScroll)
    observer.observe(scene)
    if (modelLayer) observer.observe(modelLayer)
    scrollRoot.addEventListener("scroll", syncScroll, { passive: true })
    window.addEventListener("resize", syncScroll)

    return () => {
      cancelAnimationFrame(raf)
      scrollRoot.removeEventListener("scroll", syncScroll)
      window.removeEventListener("resize", syncScroll)
      observer.disconnect()
    }
  }, [])

  useEffect(() => {
    const mount = heroMountRef.current
    if (!mount || !heroNear) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: "high-performance",
      })
    } catch {
      const fallbackTimer = window.setTimeout(() => setHeroWebglFailed(true), 0)
      return () => window.clearTimeout(fallbackTimer)
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(mount.clientWidth, mount.clientHeight, false)
    renderer.setClearColor(0x000000, 0)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.04
    renderer.outputColorSpace = THREE.SRGBColorSpace
    mount.appendChild(renderer.domElement)
    renderer.domElement.style.display = "block"
    renderer.domElement.style.width = "100%"
    renderer.domElement.style.height = "100%"

    const scene = new THREE.Scene()
    scene.background = null

    const pmrem = new THREE.PMREMGenerator(renderer)
    const room = new RoomEnvironment()
    const environment = pmrem.fromScene(room, 0.04)
    room.dispose()
    scene.environment = environment.texture

    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 100)
    camera.position.set(2.35, 1.35, 3.2)
    camera.lookAt(0, 0, 0)

    scene.add(new THREE.AmbientLight(0xffffff, 0.42))

    const key = new THREE.DirectionalLight(0xffffff, 2.4)
    key.position.set(4, 5, 4)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    scene.add(key)

    const rim = new THREE.DirectionalLight(0xb8d7ff, 1.2)
    rim.position.set(-3.5, 2.4, -4)
    scene.add(rim)

    const fill = new THREE.DirectionalLight(0xffffff, 0.55)
    fill.position.set(-4, 1, 3)
    scene.add(fill)

    const armGroup = new THREE.Group()
    scene.add(armGroup)

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(1.18, 64),
      new THREE.ShadowMaterial({ opacity: 0.26 }),
    )
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = -0.92
    shadow.receiveShadow = true
    scene.add(shadow)

    let modelRoot: THREE.Object3D | null = null
    const heroJointMotion: Array<{
      joint: THREE.Object3D
      axis: "x" | "y" | "z"
      base: number
      amplitude: number
      speed: number
      phase: number
    }> = []
    let disposed = false
    const heroPointer = {
      x: 0,
      y: 0,
      targetX: 0,
      targetY: 0,
    }
    const specHotspotAnchors: Partial<Record<(typeof SPEC_POINTS)[number]["id"], THREE.Object3D>> = {}
    const specHotspotElements = new Map<string, HTMLElement>()
    const heroHeadScreenDisplays: RobotArmHeadScreenDisplay[] = []
    const hotspotWorld = new THREE.Vector3()
    const hotspotProjected = new THREE.Vector3()
    let previousExpressionX = 0
    let previousExpressionY = 0
    const resetHeroPointer = () => {
      heroPointer.targetX = 0
      heroPointer.targetY = 0
    }
    const onHeroPointerMove = (event: PointerEvent) => {
      if (event.pointerType && event.pointerType !== "mouse") return

      const rect = mount.getBoundingClientRect()
      const isVisible = rect.bottom > 0 && rect.top < window.innerHeight
      if (!isVisible || rect.width <= 0 || rect.height <= 0) {
        resetHeroPointer()
        return
      }

      const centerX = rect.left + rect.width / 2
      const centerY = rect.top + rect.height / 2
      heroPointer.targetX = THREE.MathUtils.clamp((event.clientX - centerX) / (rect.width / 2), -1, 1)
      heroPointer.targetY = THREE.MathUtils.clamp((centerY - event.clientY) / (rect.height / 2), -1, 1)
    }
    const addSpecHotspotAnchor = (
      id: (typeof SPEC_POINTS)[number]["id"],
      parentName: string,
      position: [number, number, number],
    ) => {
      const parent = modelRoot?.getObjectByName(parentName)
      if (!parent) return

      const anchor = new THREE.Object3D()
      anchor.name = `projecto-spec-hotspot-anchor-${id}`
      anchor.position.set(...position)
      parent.add(anchor)
      specHotspotAnchors[id] = anchor
    }
    const getSpecHotspotElement = (id: string) => {
      const cached = specHotspotElements.get(id)
      if (cached?.isConnected) return cached

      const element = mount.querySelector<HTMLElement>(`.projecto-spec-point-${id}`)
      if (element) specHotspotElements.set(id, element)
      return element
    }
    const syncSpecHotspotsToModel = () => {
      const width = mount.clientWidth
      const height = mount.clientHeight
      if (width <= 0 || height <= 0) return

      for (const point of SPEC_POINTS) {
        const anchor = specHotspotAnchors[point.id]
        const element = getSpecHotspotElement(point.id)
        if (!anchor || !element) continue

        anchor.getWorldPosition(hotspotWorld)
        hotspotProjected.copy(hotspotWorld).project(camera)

        if (!Number.isFinite(hotspotProjected.x) || !Number.isFinite(hotspotProjected.y)) continue

        const x = (hotspotProjected.x * 0.5 + 0.5) * width
        const y = (-hotspotProjected.y * 0.5 + 0.5) * height
        element.style.setProperty("--hotspot-x", `${x.toFixed(1)}px`)
        element.style.setProperty("--hotspot-y", `${y.toFixed(1)}px`)
        element.style.setProperty("--to-center", `${(width / 2 - x).toFixed(1)}px`)
        element.style.setProperty("--to-center-y", `${(height / 2 - y).toFixed(1)}px`)
      }
    }

    loadArm().then((root) => {
      if (disposed) return disposeSceneResources(root)

      modelRoot = root

      modelRoot.traverse((node) => {
        const mesh = node as THREE.Mesh
        if (mesh.isMesh) {
          tuneRobotArmMesh(mesh, "expression")
          mesh.castShadow = true
          mesh.receiveShadow = true
        }
      })
      heroHeadScreenDisplays.length = 0
      modelRoot.traverse((node) => {
        const display = node.userData.projectoHeadScreenDisplay as RobotArmHeadScreenDisplay | undefined
        if (display) heroHeadScreenDisplays.push(display)
      })

      const box = new THREE.Box3().setFromObject(modelRoot)
      const size = box.getSize(new THREE.Vector3())
      const center = box.getCenter(new THREE.Vector3())
      const maxDim = Math.max(size.x, size.y, size.z, 0.001)

      const modelPivot = new THREE.Group()
      modelRoot.position.copy(center).multiplyScalar(-1)
      modelPivot.scale.setScalar(3.32 / maxDim)
      modelPivot.rotation.set(-0.02, -0.18, 0.01)
      modelPivot.add(modelRoot)
      armGroup.add(modelPivot)

      const motionByJoint: Record<string, { amplitude: number; speed: number; phase: number }> = {
        joint_1: { amplitude: 0.024, speed: 0.55, phase: 0 },
        joint_2: { amplitude: 0.018, speed: 0.72, phase: 1.1 },
        joint_3: { amplitude: 0.022, speed: 0.66, phase: 2.2 },
        joint_4: { amplitude: 0.018, speed: 0.82, phase: 3.1 },
      }
      for (const cfg of CONFIG.chain) {
        const joint = modelRoot.getObjectByName(cfg.name)
        const motion = motionByJoint[cfg.name]
        if (!joint || !motion) continue
        heroJointMotion.push({
          joint,
          axis: cfg.axis,
          base: (joint.rotation as unknown as Record<string, number>)[cfg.axis],
          ...motion,
        })
      }
      addSpecHotspotAnchor("vision", "head", [-0.00017, 0.036, 0.072])
      addSpecHotspotAnchor("arm", "joint_4", [0.038, 0, 0.027])
      addSpecHotspotAnchor("base", "base", [0.028, 0.044, 0.064])
      heroModelReadyRef.current = true
      const heroSection = matterSceneRef.current?.querySelector<HTMLElement>("#projecto-matter-hero")
      const heroRect = heroSection?.getBoundingClientRect()
      if (heroRect && heroRect.top < window.innerHeight * 0.92 && heroRect.bottom > window.innerHeight * 0.12) {
        playHeroModelIntro()
      }
      setHeroWebglFailed(false)
    }, () => {
      if (!disposed) {
        setHeroWebglFailed(true)
      }
    })

    const resize = () => {
      const width = Math.max(1, mount.clientWidth)
      const height = Math.max(1, mount.clientHeight)
      const aspect = width / height
      const viewHeight = width < 700 ? 3.65 : 3.28

      renderer.setSize(width, height, false)
      camera.left = (-viewHeight * aspect) / 2
      camera.right = (viewHeight * aspect) / 2
      camera.top = viewHeight / 2
      camera.bottom = -viewHeight / 2
      camera.updateProjectionMatrix()

      const narrow = width < 700
      armGroup.position.set(0, narrow ? -0.38 : -0.46, 0)
      armGroup.scale.setScalar(narrow ? 0.74 : 1)
      shadow.position.x = armGroup.position.x + (narrow ? 0 : 0.08)
      shadow.position.z = armGroup.position.z
      shadow.scale.setScalar(narrow ? 0.86 : 1.08)
    }

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(mount)
    resize()
    window.addEventListener("pointermove", onHeroPointerMove, { passive: true })
    window.addEventListener("blur", resetHeroPointer)
    document.addEventListener("mouseleave", resetHeroPointer)

    const start = performance.now()
    const render = () => {
      if (disposed) return

      const elapsed = (performance.now() - start) / 1000
      heroPointer.x += (heroPointer.targetX - heroPointer.x) * 0.12
      heroPointer.y += (heroPointer.targetY - heroPointer.y) * 0.12
      const expressionSpeed = THREE.MathUtils.clamp(
        Math.hypot(heroPointer.x - previousExpressionX, heroPointer.y - previousExpressionY) * 18,
        0,
        1,
      )
      previousExpressionX = heroPointer.x
      previousExpressionY = heroPointer.y
      heroHeadScreenDisplays.forEach((display) => {
        display.update({
          time: elapsed,
          lookX: heroPointer.x,
          lookY: heroPointer.y,
          speed: expressionSpeed,
        })
      })
      armGroup.rotation.y = Math.sin(elapsed * 0.28) * 0.025
      for (const motion of heroJointMotion) {
        const pointerOffset =
          motion.joint.name === "joint_1"
            ? heroPointer.x * (heroPointer.x >= 0 ? HERO_ARM_POINTER_YAW_RIGHT : HERO_ARM_POINTER_YAW_LEFT)
            : motion.joint.name === "joint_4"
              ? -heroPointer.y * HERO_ARM_POINTER_HEAD_PITCH
              : 0
        ;(motion.joint.rotation as unknown as Record<string, number>)[motion.axis] =
          motion.base + Math.sin(elapsed * motion.speed + motion.phase) * motion.amplitude + pointerOffset
      }
      const baseY = mount.clientWidth < 700 ? -0.38 : -0.46
      armGroup.position.y += (baseY + Math.sin(elapsed * 0.7) * 0.012 - armGroup.position.y) * 0.08
      syncSpecHotspotsToModel()

      renderer.render(scene, camera)
    }
    const stop = animateInView(mount, render)

    return () => {
      disposed = true
      stop()
      resizeObserver.disconnect()
      window.removeEventListener("pointermove", onHeroPointerMove)
      window.removeEventListener("blur", resetHeroPointer)
      document.removeEventListener("mouseleave", resetHeroPointer)
      disposeSceneResources(scene)
      environment.dispose()
      pmrem.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement)
    }
  }, [heroNear])

  useEffect(() => {
    const mount = mountRef.current
    if (!mount || !stageNear) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      const fallbackTimer = window.setTimeout(() => setWebglFailed(true), 0)
      return () => window.clearTimeout(fallbackTimer)
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(mount.clientWidth, mount.clientHeight)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    renderer.outputColorSpace = THREE.SRGBColorSpace
    mount.appendChild(renderer.domElement)
    renderer.domElement.style.display = "block"
    renderer.domElement.style.width = "100%"
    renderer.domElement.style.height = "100%"
    renderer.domElement.style.cursor = "crosshair"

    // ── Scene + Env ───────────────────────────────────────
    const scene = new THREE.Scene()
    scene.background = null

    const pmrem = new THREE.PMREMGenerator(renderer)
    const room = new RoomEnvironment()
    const environment = pmrem.fromScene(room, 0.04)
    room.dispose()
    scene.environment = environment.texture

    // ── Camera ────────────────────────────────────────────
    const camera = new THREE.PerspectiveCamera(
      CONFIG.camera.fov,
      mount.clientWidth / mount.clientHeight,
      0.01,
      1000,
    )
    camera.position.set(...CONFIG.camera.position)
    const camTarget = new THREE.Vector3(...CONFIG.camera.target)
    camera.lookAt(camTarget)
    const baseCameraPosition = new THREE.Vector3(...CONFIG.camera.position)
    const baseCameraTarget = new THREE.Vector3(...CONFIG.camera.target)
    const cameraDesiredPosition = baseCameraPosition.clone()
    const cameraDesiredTarget = baseCameraTarget.clone()
    const screenWorldPosition = new THREE.Vector3()
    const screenWorldQuaternion = new THREE.Quaternion()
    const screenWorldNormal = new THREE.Vector3()
    const screenWorldRight = new THREE.Vector3()
    const screenWorldUp = new THREE.Vector3()
    const screenToBaseCamera = new THREE.Vector3()
    const projectionFocusCenter = new THREE.Vector3(-0.08, CONFIG.reach.floorY + 0.012, -1.34)
    const projectionCameraOffset = new THREE.Vector3(-0.04, 0.68, 0.04)
    const projectionCameraFallbackOffset = projectionCameraOffset.clone()
    const projectionAwayFromHead = new THREE.Vector3()
    let projectionFocusReady = false

    // Top-down PIP camera (orthographic). World -X is the "up" direction in the
    // PIP frame so the view matches the main viewer's spatial mental model
    // (viewer at +X looking −X → PIP right = world −Z, PIP up = world −X).
    const TOP_HALF_W = 0.32 // frustum half-width along PIP right (world −Z)
    const TOP_HALF_H = 0.24 // half-height along PIP up (world −X). 4:3, tight
    const topCam = new THREE.OrthographicCamera(
      -TOP_HALF_W, TOP_HALF_W, TOP_HALF_H, -TOP_HALF_H, 0.01, 5,
    )
    // PIP center offset from arm target. In PIP-frame: +X(world) → PIP down,
    // −Z(world) → PIP right. So +panX / −panZ shifts the view toward PIP's
    // bottom-right.
    const TOP_PAN_X = 0.24
    const TOP_PAN_Z = 0.50
    topCam.position.set(
      camTarget.x + TOP_PAN_X,
      camTarget.y + 2.0,
      camTarget.z + TOP_PAN_Z,
    )
    topCam.up.set(-1, 0, 0)
    topCam.lookAt(
      camTarget.x + TOP_PAN_X,
      camTarget.y,
      camTarget.z + TOP_PAN_Z,
    )

    // ── Lights ────────────────────────────────────────────
    scene.add(new THREE.AmbientLight(0xffffff, 0.3))
    const key = new THREE.DirectionalLight(0xffffff, 2.4)
    key.position.set(5, 10, 6)
    key.castShadow = true
    key.shadow.mapSize.set(2048, 2048)
    key.shadow.bias = -0.001
    scene.add(key)
    const fill = new THREE.DirectionalLight(0x88aaff, 0.6)
    fill.position.set(-6, 3, -3)
    scene.add(fill)
    const rim = new THREE.DirectionalLight(0xffffff, 0.6)
    rim.position.set(0, 5, -8)
    scene.add(rim)

    // ── Axes gizmo (always-on, top-right, axonometric) ──
    // Rendered as its own tiny scene through a scissored orthographic viewport
    // at the top-right corner. Rendered BEFORE the top-down PIP so that, when
    // the demo is active, the PIP naturally draws on top of the axes.
    const gizmoScene = new THREE.Scene()
    const axisLen = 0.07
    const axisShaftR = 0.004
    const axisHeadR = 0.011
    const axisHeadH = 0.025
    const shaftGeo = new THREE.CylinderGeometry(axisShaftR, axisShaftR, axisLen, 14)
    shaftGeo.translate(0, axisLen / 2, 0)
    const headGeo = new THREE.ConeGeometry(axisHeadR, axisHeadH, 18)
    headGeo.translate(0, axisLen + axisHeadH / 2, 0)
    const makeAxis = (rot: THREE.Euler, color: number) => {
      const mat = new THREE.MeshBasicMaterial({
        color,
        depthTest: false,
        depthWrite: false,
        transparent: true,
        toneMapped: false,
      })
      const g = new THREE.Group()
      const shaft = new THREE.Mesh(shaftGeo, mat)
      const head = new THREE.Mesh(headGeo, mat)
      shaft.renderOrder = 999
      head.renderOrder = 999
      g.add(shaft, head)
      g.rotation.copy(rot)
      return g
    }
    const makeLabel = (text: string, colorHex: string, localPos: THREE.Vector3) => {
      const canvas = document.createElement("canvas")
      canvas.width = 128
      canvas.height = 128
      const ctx = canvas.getContext("2d")!
      ctx.clearRect(0, 0, 128, 128)
      ctx.fillStyle = colorHex
      ctx.font = "bold 96px monospace"
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      ctx.fillText(text, 64, 64)
      const tex = new THREE.CanvasTexture(canvas)
      tex.anisotropy = 4
      tex.needsUpdate = true
      const mat = new THREE.SpriteMaterial({
        map: tex,
        depthTest: false,
        depthWrite: false,
        transparent: true,
        toneMapped: false,
      })
      const sprite = new THREE.Sprite(mat)
      sprite.position.copy(localPos)
      sprite.scale.set(0.035, 0.035, 1)
      sprite.renderOrder = 1000
      return sprite
    }
    // Cylinder default axis is +Y; rotate to +X / +Z.
    gizmoScene.add(makeAxis(new THREE.Euler(0, 0, -Math.PI / 2), 0xff3355)) // X red
    gizmoScene.add(makeAxis(new THREE.Euler(0, 0, 0), 0x33ff77))            // Y green
    gizmoScene.add(makeAxis(new THREE.Euler(Math.PI / 2, 0, 0), 0x3399ff))  // Z blue
    const tipOffset = axisLen + axisHeadH + 0.018
    gizmoScene.add(makeLabel("X", "#ff6680", new THREE.Vector3(tipOffset, 0, 0)))
    gizmoScene.add(makeLabel("Y", "#66ffa0", new THREE.Vector3(0, tipOffset, 0)))
    gizmoScene.add(makeLabel("Z", "#66b8ff", new THREE.Vector3(0, 0, tipOffset)))

    // Axonometric (isometric-style) orthographic camera: viewing direction
    // (1,1,1) → (0,0,0). Frustum sized to fit the axes with a small margin.
    const GIZMO_HALF = 0.13
    const gizmoCam = new THREE.OrthographicCamera(
      -GIZMO_HALF, GIZMO_HALF, GIZMO_HALF, -GIZMO_HALF, 0.01, 5,
    )
    gizmoCam.position.set(1, 1, 1).normalize().multiplyScalar(1)
    gizmoCam.up.set(0, 1, 0)
    gizmoCam.lookAt(0, 0, 0)
    scene.add(camera)

    // ── Floor scene (default) ───
    // Grouped so we can toggle off all floor/grid/shadow in one shot when
    // scene mode is on. Contains: opaque floor + shadow catcher + grid.
    const floorGroup = new THREE.Group()
    floorGroup.name = "floorScene"

    // Opaque floor (depth writer so additive beam is clipped below floor)
    const floorOpaque = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 200),
      new THREE.MeshBasicMaterial({ color: 0x2e3136 }),
    )
    floorOpaque.rotation.x = -Math.PI / 2
    floorOpaque.position.y = CONFIG.reach.floorY - 0.001
    floorGroup.add(floorOpaque)

    // Shadow catcher
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 200),
      new THREE.ShadowMaterial({ opacity: 0.35 }),
    )
    ground.rotation.x = -Math.PI / 2
    ground.position.y = CONFIG.reach.floorY
    ground.receiveShadow = true
    floorGroup.add(ground)

    scene.add(floorGroup)

    // ── 3D perspective grid (matches camera naturally) ────
    // Real grid in world space so perspective aligns with the robot arm.
    // Fades with distance via a custom shader material.
    const gridSize = 20
    const gridDivisions = 100
    const gridStep = gridSize / gridDivisions
    const gridHalf = gridSize / 2
    const gridVerts: number[] = []
    for (let i = 0; i <= gridDivisions; i++) {
      const p = -gridHalf + i * gridStep
      gridVerts.push(-gridHalf, 0, p, gridHalf, 0, p)
      gridVerts.push(p, 0, -gridHalf, p, 0, gridHalf)
    }
    const gridGeo = new THREE.BufferGeometry()
    gridGeo.setAttribute("position", new THREE.Float32BufferAttribute(gridVerts, 3))
    const gridMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uColor: { value: new THREE.Color(0xd8dde8) },
        uFadeStart: { value: 0.8 },
        uFadeEnd: { value: 6.5 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorld;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vWorld;
        uniform vec3 uColor;
        uniform float uFadeStart;
        uniform float uFadeEnd;
        void main() {
          float d = length(vWorld.xz);
          float a = 1.0 - smoothstep(uFadeStart, uFadeEnd, d);
          if (a <= 0.001) discard;
          gl_FragColor = vec4(uColor, a * 0.22);
        }
      `,
    })
    const grid = new THREE.LineSegments(gridGeo, gridMat)
    grid.position.y = CONFIG.reach.floorY + 0.001
    floorGroup.add(grid)

    // ── Demo: open notebook on the floor ──────────────────
    // Snapped under the arm head when demo activates at the Extend pose.
    // Built as: dark cover (box) + two cream page planes stacked on top.
    // Textures can be swapped onto coverMat.map / pageMat.map later.
    const NB_WIDTH = 0.24  // full open-spread width (spine runs along local Z)
    const NB_HEIGHT = 0.17 // page height (along local X — the "reading" axis)
    const NB_THICK = 0.006
    const demoRig = new THREE.Group()
    demoRig.name = "demoRig"
    demoRig.visible = false
    demoRig.position.y = CONFIG.reach.floorY + 0.002

    const coverMat = new THREE.MeshStandardMaterial({
      color: 0x2a3548,
      roughness: 0.6,
      metalness: 0.05,
    })
    const cover = new THREE.Mesh(
      new THREE.BoxGeometry(NB_HEIGHT, NB_THICK, NB_WIDTH),
      coverMat,
    )
    cover.castShadow = true
    cover.receiveShadow = true
    cover.position.y = NB_THICK / 2
    demoRig.add(cover)

    const pageMat = new THREE.MeshStandardMaterial({
      color: 0xf0e8d6,
      roughness: 0.95,
      metalness: 0,
    })
    const PAGE_W = (NB_WIDTH - 0.006) / 2
    const PAGE_H = NB_HEIGHT - 0.012
    const pageY = NB_THICK + 0.0006
    const leftPage = new THREE.Mesh(new THREE.PlaneGeometry(PAGE_H, PAGE_W), pageMat)
    leftPage.rotation.x = -Math.PI / 2
    leftPage.position.set(0, pageY, -PAGE_W / 2 - 0.003)
    leftPage.receiveShadow = true
    demoRig.add(leftPage)
    const rightPage = new THREE.Mesh(new THREE.PlaneGeometry(PAGE_H, PAGE_W), pageMat)
    rightPage.rotation.x = -Math.PI / 2
    rightPage.position.set(0, pageY, PAGE_W / 2 + 0.003)
    rightPage.receiveShadow = true
    demoRig.add(rightPage)

    // Subtle spine shadow — a thin dark strip between pages
    const spine = new THREE.Mesh(
      new THREE.PlaneGeometry(NB_HEIGHT - 0.006, 0.012),
      new THREE.MeshBasicMaterial({ color: 0x1a1f28, transparent: true, opacity: 0.55 }),
    )
    spine.rotation.x = -Math.PI / 2
    spine.position.y = pageY + 0.0002
    demoRig.add(spine)

    // ── Virtual annotations (AR-style overlay on the floor) ──
    // Canvas-textured plane that projects AR annotations on the floor around
    // the notebook. Sits BELOW the cover (local y slightly negative) so the
    // notebook occludes the central portion naturally via depth test.
    //
    // Canvas mapping: plane is 0.7m × 0.55m. Plane local x = world x, plane
    // local y = -world z (after rot.x=-π/2). Notebook footprint: 0.17m along
    // world x × 0.24m along world z → relatively larger on canvas so the
    // annotations cluster closer to the notebook.
    const ANNOT_W = 0.7
    const ANNOT_H = 0.55
    const annotCanvas = document.createElement("canvas")
    annotCanvas.width = 2048
    annotCanvas.height = 1536
    const actx = annotCanvas.getContext("2d")!
    const aw = annotCanvas.width
    const ah = annotCanvas.height
    // Additive-blending palette — all high brightness so colors read
    // against the floor when composited on top.
    const cIvory = "rgba(244, 239, 228, 1.0)"
    const cIvoryW = "rgba(244, 239, 228, 0.55)"
    const cAmber = "rgba(255, 198, 115, 1.0)"
    const cAmberW = "rgba(255, 198, 115, 0.60)"
    const cGreen = "rgba(150, 255, 185, 1.0)"
    const cGreenW = "rgba(150, 255, 185, 0.55)"
    const cMagenta = "rgba(255, 160, 215, 1.0)"
    const cMagentaW = "rgba(255, 160, 215, 0.55)"
    const cWhite = "rgba(240, 250, 255, 1.0)"

    actx.clearRect(0, 0, aw, ah)
    actx.lineCap = "round"
    actx.lineJoin = "round"
    actx.textBaseline = "alphabetic"

    const roundRect = (
      x: number, y: number, w: number, h: number, r: number,
    ) => {
      const rr = Math.min(r, w / 2, h / 2)
      actx.beginPath()
      actx.moveTo(x + rr, y)
      actx.arcTo(x + w, y, x + w, y + h, rr)
      actx.arcTo(x + w, y + h, x, y + h, rr)
      actx.arcTo(x, y + h, x, y, rr)
      actx.arcTo(x, y, x + w, y, rr)
      actx.closePath()
    }

    // Outer plane corner brackets
    actx.strokeStyle = cIvory
    actx.lineWidth = 6
    const outerMargin = 70
    const outerLen = 160
    const drawCorner = (cx: number, cy: number, sx: number, sy: number) => {
      actx.beginPath()
      actx.moveTo(cx, cy + sy * outerLen)
      actx.lineTo(cx, cy)
      actx.lineTo(cx + sx * outerLen, cy)
      actx.stroke()
    }
    drawCorner(outerMargin, outerMargin, 1, 1)
    drawCorner(aw - outerMargin, outerMargin, -1, 1)
    drawCorner(outerMargin, ah - outerMargin, 1, -1)
    drawCorner(aw - outerMargin, ah - outerMargin, -1, -1)

    // Notebook footprint on canvas (in plane-local units)
    const nbCw = (aw * NB_WIDTH) / ANNOT_W
    const nbCh = (ah * NB_HEIGHT) / ANNOT_H
    const nbL = (aw - nbCw) / 2
    const nbR = (aw + nbCw) / 2
    const nbT = (ah - nbCh) / 2
    const nbB = (ah + nbCh) / 2

    // Inner dashed bbox around notebook
    actx.strokeStyle = cIvoryW
    actx.lineWidth = 4
    actx.setLineDash([20, 14])
    const innerPad = 30
    actx.strokeRect(nbL - innerPad, nbT - innerPad, nbCw + innerPad * 2, nbCh + innerPad * 2)
    actx.setLineDash([])

    // Inner corner ticks
    actx.strokeStyle = cIvory
    actx.lineWidth = 6
    const innerLen = 70
    const innerCorner = (cx: number, cy: number, sx: number, sy: number) => {
      actx.beginPath()
      actx.moveTo(cx, cy + sy * innerLen)
      actx.lineTo(cx, cy)
      actx.lineTo(cx + sx * innerLen, cy)
      actx.stroke()
    }
    innerCorner(nbL - innerPad, nbT - innerPad, 1, 1)
    innerCorner(nbR + innerPad, nbT - innerPad, -1, 1)
    innerCorner(nbL - innerPad, nbB + innerPad, 1, -1)
    innerCorner(nbR + innerPad, nbB + innerPad, -1, -1)

    // ─── Top-left: session header panel ───────────────────
    {
      const x = outerMargin + 30
      const y = outerMargin + 30
      const w = 560
      const h = 210
      actx.strokeStyle = cIvory
      actx.lineWidth = 3
      roundRect(x, y, w, h, 10)
      actx.stroke()
      actx.fillStyle = cIvoryW
      actx.fillRect(x, y, w, 54)
      actx.fillStyle = cWhite
      actx.font = "700 34px ui-monospace, 'JetBrains Mono', monospace"
      actx.fillText("PROJECTO · VISION", x + 22, y + 38)
      actx.fillStyle = cIvory
      actx.font = "500 26px ui-monospace, 'JetBrains Mono', monospace"
      actx.fillText("SESSION  #0421-07", x + 22, y + 98)
      actx.fillText("TIME     19:04:22", x + 22, y + 134)
      // Recording indicator
      actx.fillStyle = cMagenta
      actx.beginPath()
      actx.arc(x + 34, y + 174, 9, 0, Math.PI * 2)
      actx.fill()
      actx.font = "700 26px ui-monospace, 'JetBrains Mono', monospace"
      actx.fillText("REC · LIVE", x + 58, y + 182)
    }

    // ─── Top-right: object ID card ────────────────────────
    {
      const w = 520
      const h = 260
      const x = aw - outerMargin - 30 - w
      const y = outerMargin + 30
      actx.strokeStyle = cGreen
      actx.lineWidth = 3
      roundRect(x, y, w, h, 10)
      actx.stroke()
      actx.fillStyle = cGreenW
      actx.fillRect(x, y, w, 54)
      actx.fillStyle = cWhite
      actx.font = "700 32px ui-monospace, 'JetBrains Mono', monospace"
      actx.fillText("OBJECT · MATCHED", x + 22, y + 38)
      actx.fillStyle = cGreen
      actx.font = "700 68px ui-monospace, 'JetBrains Mono', monospace"
      actx.fillText("NB_0421", x + 22, y + 128)
      // Confidence bar
      const barX = x + 22
      const barY = y + 158
      const barW = w - 44
      actx.fillStyle = cGreenW
      actx.fillRect(barX, barY, barW, 12)
      actx.fillStyle = cGreen
      actx.fillRect(barX, barY, barW * 0.982, 12)
      actx.font = "500 26px ui-monospace, 'JetBrains Mono', monospace"
      actx.fillStyle = cGreen
      actx.fillText("CONF  98.2%", barX, y + 208)
      actx.fillText("DPI · 340", barX + 260, y + 208)
      actx.fillText("PAPER · A4", barX, y + 244)
    }

    // ─── Leader line + label — top-right (to notebook) ────
    actx.strokeStyle = cIvory
    actx.lineWidth = 5
    actx.beginPath()
    actx.moveTo(nbR + innerPad - 10, nbT - innerPad + 30)
    actx.lineTo(nbR + 160, nbT + 10)
    actx.lineTo(nbR + 320, nbT + 10)
    actx.stroke()
    actx.fillStyle = cWhite
    actx.beginPath()
    actx.arc(nbR + innerPad - 10, nbT - innerPad + 30, 8, 0, Math.PI * 2)
    actx.fill()
    actx.font = "700 46px ui-monospace, 'JetBrains Mono', monospace"
    actx.fillText("PAGE · 01", nbR + 166, nbT - 14)
    actx.font = "500 26px ui-monospace, 'JetBrains Mono', monospace"
    actx.fillStyle = cIvoryW
    actx.fillText("text · 412w · EN", nbR + 166, nbT + 48)

    // ─── Leader line + label — bottom-left ────────────────
    actx.strokeStyle = cAmber
    actx.lineWidth = 5
    actx.beginPath()
    actx.moveTo(nbL - innerPad + 10, nbB + innerPad - 30)
    actx.lineTo(nbL - 160, nbB - 10)
    actx.lineTo(nbL - 320, nbB - 10)
    actx.stroke()
    actx.fillStyle = cAmber
    actx.beginPath()
    actx.arc(nbL - innerPad + 10, nbB + innerPad - 30, 8, 0, Math.PI * 2)
    actx.fill()
    actx.textAlign = "right"
    actx.fillStyle = cAmber
    actx.font = "700 46px ui-monospace, 'JetBrains Mono', monospace"
    actx.fillText("NOTEBOOK", nbL - 166, nbB - 34)
    actx.font = "500 26px ui-monospace, 'JetBrains Mono', monospace"
    actx.fillStyle = cAmberW
    actx.fillText("object · recognized", nbL - 166, nbB + 28)
    actx.textAlign = "left"

    // ─── Left mid strip: fps sparkline panel ──────────────
    {
      const x = outerMargin + 30
      const y = nbT + 10
      const w = nbL - innerPad - x - 30
      const h = 260
      actx.strokeStyle = cMagenta
      actx.lineWidth = 3
      roundRect(x, y, w, h, 10)
      actx.stroke()
      actx.fillStyle = cMagenta
      actx.font = "700 28px ui-monospace, 'JetBrains Mono', monospace"
      actx.fillText("fps · 58.2", x + 16, y + 36)
      actx.fillStyle = cMagentaW
      actx.font = "500 22px ui-monospace, 'JetBrains Mono', monospace"
      actx.fillText("last 12s · rolling", x + 16, y + 62)
      // grid
      actx.strokeStyle = cMagentaW
      actx.lineWidth = 1.5
      for (let i = 1; i <= 3; i++) {
        const gy = y + 80 + ((h - 100) * i) / 4
        actx.beginPath()
        actx.moveTo(x + 16, gy)
        actx.lineTo(x + w - 16, gy)
        actx.stroke()
      }
      // curve
      const pts = [0.35, 0.52, 0.48, 0.66, 0.72, 0.60, 0.78, 0.74, 0.86, 0.80, 0.92, 0.88]
      actx.strokeStyle = cMagenta
      actx.lineWidth = 4
      actx.beginPath()
      for (let i = 0; i < pts.length; i++) {
        const px = x + 24 + ((w - 48) * i) / (pts.length - 1)
        const py = y + 80 + (h - 100) * (1 - pts[i])
        if (i === 0) actx.moveTo(px, py)
        else actx.lineTo(px, py)
      }
      actx.stroke()
      // last-point dot
      const lastX = x + w - 24
      const lastY = y + 80 + (h - 100) * (1 - pts[pts.length - 1])
      actx.fillStyle = cWhite
      actx.beginPath()
      actx.arc(lastX, lastY, 8, 0, Math.PI * 2)
      actx.fill()
    }

    // ─── Right mid: gesture / hand readout ────────────────
    {
      const w = 520
      const h = 180
      const x = aw - outerMargin - 30 - w
      const y = nbT + 160
      actx.strokeStyle = cIvory
      actx.lineWidth = 3
      actx.setLineDash([10, 8])
      roundRect(x, y, w, h, 10)
      actx.stroke()
      actx.setLineDash([])
      actx.fillStyle = cIvory
      actx.font = "700 28px ui-monospace, 'JetBrains Mono', monospace"
      actx.fillText("HAND · TRACKING", x + 20, y + 38)
      actx.font = "500 24px ui-monospace, 'JetBrains Mono', monospace"
      actx.fillStyle = cIvoryW
      actx.fillText("landmarks  21 / 21", x + 20, y + 76)
      actx.fillText("gesture     POINT", x + 20, y + 108)
      actx.fillText("distance    0.24m", x + 20, y + 140)
      // mini finger dot cluster
      const dx = x + w - 140
      const dy = y + 96
      const dots: [number, number][] = [
        [0, 0], [16, -12], [30, -22], [42, -30],
        [-4, 18], [-2, 36], [-2, 54],
      ]
      actx.fillStyle = cIvory
      for (const [px, py] of dots) {
        actx.beginPath()
        actx.arc(dx + px, dy + py, 5, 0, Math.PI * 2)
        actx.fill()
      }
    }

    // ─── Bottom-left: tag chips + quick actions ───────────
    {
      const y0 = ah - outerMargin - 210
      let x = outerMargin + 30
      const chip = (label: string, c: string) => {
        actx.font = "600 28px ui-monospace, 'JetBrains Mono', monospace"
        const tw = actx.measureText(label).width
        const w = tw + 44
        const h = 50
        actx.strokeStyle = c
        actx.lineWidth = 3
        roundRect(x, y0, w, h, 25)
        actx.stroke()
        actx.fillStyle = c
        actx.fillText(label, x + 22, y0 + 34)
        x += w + 18
      }
      chip("#idea", cAmber)
      chip("#sketch", cMagenta)
      chip("#todo", cGreen)
      chip("#ref", cIvory)

      // action row below
      const ay = y0 + 80
      let ax = outerMargin + 30
      const action = (glyph: string, label: string, c: string) => {
        actx.strokeStyle = c
        actx.fillStyle = c
        actx.lineWidth = 2.5
        actx.font = "700 32px ui-monospace, 'JetBrains Mono', monospace"
        actx.fillText(glyph, ax, ay + 36)
        actx.font = "500 26px ui-monospace, 'JetBrains Mono', monospace"
        actx.fillText(label, ax + 48, ay + 34)
        ax += 48 + actx.measureText(label).width + 42
      }
      action("✎", "ANNOTATE", cAmber)
      action("⟳", "RESCAN", cGreen)
      action("⌘", "SAVE", cIvory)
    }

    // ─── Bottom-right: handwritten note (amber, ruled) ────
    {
      const w = 700
      const h = 230
      const x = aw - outerMargin - 30 - w
      const y = ah - outerMargin - 30 - h
      // ruled paper lines
      actx.strokeStyle = cAmberW
      actx.lineWidth = 1.5
      actx.setLineDash([6, 6])
      for (let i = 1; i <= 4; i++) {
        const gy = y + (h * i) / 5
        actx.beginPath()
        actx.moveTo(x, gy)
        actx.lineTo(x + w, gy)
        actx.stroke()
      }
      actx.setLineDash([])
      // left margin mark
      actx.strokeStyle = cMagentaW
      actx.lineWidth = 2
      actx.beginPath()
      actx.moveTo(x + 10, y)
      actx.lineTo(x + 10, y + h)
      actx.stroke()
      actx.fillStyle = cAmber
      actx.font = "italic 700 34px 'Caveat', 'Kalam', 'Segoe Script', cursive"
      actx.fillText("Note 01 — keystone ok.", x + 24, y + 52)
      actx.fillText("flatten auto-triggered.", x + 24, y + 108)
      actx.fillText("next: add follow-up sketch.", x + 24, y + 164)
      actx.fillStyle = cAmberW
      actx.font = "italic 500 24px 'Caveat', 'Kalam', 'Segoe Script', cursive"
      actx.fillText("— QJ · 19:04", x + 24, y + 214)
    }

    // ─── Bottom status bar ────────────────────────────────
    actx.fillStyle = cIvory
    actx.font = "600 28px ui-monospace, 'JetBrains Mono', monospace"
    actx.fillText("PROJECTO · AR OVERLAY", outerMargin + 260, ah - outerMargin + 8)
    actx.fillStyle = cGreen
    actx.beginPath()
    actx.arc(outerMargin + 230, ah - outerMargin - 2, 8, 0, Math.PI * 2)
    actx.fill()

    // ─── Top coordinate strip with labels ─────────────────
    actx.strokeStyle = cIvoryW
    actx.lineWidth = 3
    const tickY = outerMargin
    const tickCount = 11
    const stripStart = outerMargin + 620
    const stripEnd = aw - outerMargin - 570
    actx.beginPath()
    actx.moveTo(stripStart, tickY - 8)
    actx.lineTo(stripEnd, tickY - 8)
    actx.stroke()
    actx.fillStyle = cIvoryW
    actx.font = "500 22px ui-monospace, 'JetBrains Mono', monospace"
    for (let i = 0; i < tickCount; i++) {
      const x = stripStart + ((stripEnd - stripStart) * i) / (tickCount - 1)
      actx.beginPath()
      actx.moveTo(x, tickY - 8)
      actx.lineTo(x, tickY - 22)
      actx.stroke()
      if (i % 2 === 0) {
        actx.fillText(String(i * 10), x - 12, tickY - 30)
      }
    }

    const annotTex = new THREE.CanvasTexture(annotCanvas)
    annotTex.anisotropy = 8
    annotTex.needsUpdate = true
    const annotMat = new THREE.MeshBasicMaterial({
      map: annotTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    const annotPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(ANNOT_W, ANNOT_H),
      annotMat,
    )
    annotPlane.rotation.x = -Math.PI / 2
    // After laying flat, spin about the original Z (Euler XYZ → this applies
    // before rot.x) so canvas +x → world -Z and canvas +y → world +X. Labels
    // read correctly for a viewer at +X looking toward -X.
    annotPlane.rotation.z = Math.PI / 2
    // Sits just below cover bottom — notebook occludes center via depth test.
    annotPlane.position.y = -0.0005
    demoRig.add(annotPlane)

    // ── Animated overlay on top of the static AR canvas ────────────────────
    // A second canvas / plane layered 1mm above the static annotation. Redrawn
    // at ~15Hz in the tick loop to show live-feeling bits: blinking REC, a
    // downward-sweeping scanner, rolling fps sparkline, hand-landmark jitter,
    // ticking session timer.
    const animCanvas = document.createElement("canvas")
    animCanvas.width = 2048
    animCanvas.height = 1536
    const anctx = animCanvas.getContext("2d")!
    const FPS_LEN = 24
    const fpsBuf: number[] = Array.from({ length: FPS_LEN }, (_, i) => 0.55 + 0.15 * Math.sin(i * 0.6))
    let fpsPhase = 0
    const gestures = ["POINT", "OPEN", "PINCH", "SCAN"]
    // Paint once at t=0 so the overlay isn't a blank frame on first render.
    const drawAnim = (t: number) => {
      anctx.clearRect(0, 0, aw, ah)
      anctx.lineCap = "round"
      anctx.lineJoin = "round"

      // ── REC blinking dot (top-left session panel) ──
      {
        const x = outerMargin + 30
        const y = outerMargin + 30
        const pulse = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 5))
        anctx.globalAlpha = pulse
        anctx.fillStyle = "rgba(255,160,215,1)"
        anctx.beginPath()
        anctx.arc(x + 34, y + 174, 9, 0, Math.PI * 2)
        anctx.fill()
        anctx.globalAlpha = 1
      }

      // ── Ticking timecode ──
      {
        const x = outerMargin + 30
        const y = outerMargin + 30
        const total = Math.floor(19 * 3600 + 4 * 60 + 22 + t)
        const hh = String(Math.floor(total / 3600) % 24).padStart(2, "0")
        const mm = String(Math.floor(total / 60) % 60).padStart(2, "0")
        const ss = String(total % 60).padStart(2, "0")
        // Cover the static "TIME 19:04:22" line with a small matching rect,
        // then repaint the live value.
        anctx.fillStyle = "rgba(12,14,18,0.95)"
        anctx.fillRect(x + 20, y + 112, 360, 30)
        anctx.fillStyle = "rgba(170,225,255,1)"
        anctx.font = "500 26px ui-monospace, 'JetBrains Mono', monospace"
        anctx.fillText(`TIME     ${hh}:${mm}:${ss}`, x + 22, y + 134)
      }

      // ── FPS sparkline — rolling buffer (top-left of left strip) ──
      {
        // Advance buffer at ~4Hz regardless of redraw cadence.
        const targetPhase = Math.floor(t * 4)
        while (fpsPhase < targetPhase) {
          fpsBuf.shift()
          fpsBuf.push(0.55 + 0.25 * Math.sin(fpsPhase * 0.9) + 0.08 * Math.sin(fpsPhase * 2.3))
          fpsPhase++
        }
        const x = outerMargin + 30
        const y = nbT + 10
        const w = nbL - innerPad - x - 30
        const h = 260
        const live = fpsBuf[FPS_LEN - 1]
        const liveFps = 56 + live * 6
        // Cover static "fps · 58.2" value and repaint
        anctx.fillStyle = "rgba(12,14,18,0.95)"
        anctx.fillRect(x + 14, y + 10, w - 28, 34)
        anctx.fillStyle = "rgba(255,160,215,1)"
        anctx.font = "700 28px ui-monospace, 'JetBrains Mono', monospace"
        anctx.fillText(`fps · ${liveFps.toFixed(1)}`, x + 16, y + 36)
        // Repaint the curve on top
        anctx.fillStyle = "rgba(12,14,18,0.92)"
        anctx.fillRect(x + 4, y + 78, w - 8, h - 100)
        anctx.strokeStyle = "rgba(255,160,215,0.55)"
        anctx.lineWidth = 1.5
        for (let i = 1; i <= 3; i++) {
          const gy = y + 80 + ((h - 100) * i) / 4
          anctx.beginPath()
          anctx.moveTo(x + 16, gy)
          anctx.lineTo(x + w - 16, gy)
          anctx.stroke()
        }
        anctx.strokeStyle = "rgba(255,160,215,1)"
        anctx.lineWidth = 4
        anctx.beginPath()
        for (let i = 0; i < fpsBuf.length; i++) {
          const px = x + 24 + ((w - 48) * i) / (fpsBuf.length - 1)
          const py = y + 80 + (h - 100) * (1 - fpsBuf[i])
          if (i === 0) anctx.moveTo(px, py)
          else anctx.lineTo(px, py)
        }
        anctx.stroke()
        const lastX = x + 24 + (w - 48)
        const lastY = y + 80 + (h - 100) * (1 - fpsBuf[FPS_LEN - 1])
        anctx.fillStyle = "rgba(240,250,255,1)"
        anctx.beginPath()
        anctx.arc(lastX, lastY, 8, 0, Math.PI * 2)
        anctx.fill()
      }

      // ── Hand-tracking panel — rotating gesture + jittering dots ──
      {
        const w = 520
        const x = aw - outerMargin - 30 - w
        const y = nbT + 160
        const gIdx = Math.floor(t / 1.8) % gestures.length
        const dist = 0.24 + 0.02 * Math.sin(t * 2.3)
        // Cover static gesture / distance / landmarks lines
        anctx.fillStyle = "rgba(12,14,18,0.92)"
        anctx.fillRect(x + 16, y + 52, w - 32, 100)
        anctx.fillStyle = "rgba(170,225,255,0.55)"
        anctx.font = "500 24px ui-monospace, 'JetBrains Mono', monospace"
        anctx.fillText("landmarks  21 / 21", x + 20, y + 76)
        anctx.fillText(`gesture     ${gestures[gIdx]}`, x + 20, y + 108)
        anctx.fillText(`distance    ${dist.toFixed(2)}m`, x + 20, y + 140)
        // Jittering hand dots
        const dx = x + w - 140
        const dy = y + 96
        const baseDots: [number, number][] = [
          [0, 0], [16, -12], [30, -22], [42, -30],
          [-4, 18], [-2, 36], [-2, 54],
        ]
        anctx.fillStyle = "rgba(170,225,255,1)"
        for (let i = 0; i < baseDots.length; i++) {
          const [px, py] = baseDots[i]
          const jx = 2.5 * Math.sin(t * 6 + i * 1.3)
          const jy = 2.5 * Math.cos(t * 5.5 + i * 0.9)
          anctx.beginPath()
          anctx.arc(dx + px + jx, dy + py + jy, 5, 0, Math.PI * 2)
          anctx.fill()
        }
      }

      // ── Horizontal scanner sweeping down across the whole plane ──
      {
        const period = 3.2
        const phase = (t % period) / period
        const scanY = 60 + (ah - 120) * phase
        const grad = anctx.createLinearGradient(0, scanY - 60, 0, scanY + 60)
        grad.addColorStop(0, "rgba(170,225,255,0)")
        grad.addColorStop(0.5, "rgba(170,225,255,0.28)")
        grad.addColorStop(1, "rgba(170,225,255,0)")
        anctx.fillStyle = grad
        anctx.fillRect(60, scanY - 60, aw - 120, 120)
        // sharp line
        anctx.strokeStyle = "rgba(200,235,255,0.9)"
        anctx.lineWidth = 2
        anctx.beginPath()
        anctx.moveTo(60, scanY)
        anctx.lineTo(aw - 60, scanY)
        anctx.stroke()
      }

      // ── Confidence bar wobble (top-right object card) ──
      {
        const w = 520
        const x = aw - outerMargin - 30 - w
        const y = outerMargin + 30
        const conf = 0.965 + 0.02 * Math.sin(t * 1.7)
        const barX = x + 22
        const barY = y + 158
        const barW = w - 44
        anctx.fillStyle = "rgba(12,14,18,0.92)"
        anctx.fillRect(barX - 2, barY - 2, barW + 4, 16)
        anctx.fillStyle = "rgba(150,255,185,0.55)"
        anctx.fillRect(barX, barY, barW, 12)
        anctx.fillStyle = "rgba(150,255,185,1)"
        anctx.fillRect(barX, barY, barW * conf, 12)
        // conf readout
        anctx.fillStyle = "rgba(12,14,18,0.95)"
        anctx.fillRect(barX - 2, y + 190, 200, 28)
        anctx.fillStyle = "rgba(150,255,185,1)"
        anctx.font = "500 26px ui-monospace, 'JetBrains Mono', monospace"
        anctx.fillText(`CONF  ${(conf * 100).toFixed(1)}%`, barX, y + 208)
      }
    }
    drawAnim(0)
    const animTex = new THREE.CanvasTexture(animCanvas)
    animTex.anisotropy = 8
    animTex.needsUpdate = true
    const animMat = new THREE.MeshBasicMaterial({
      map: animTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    const animPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(ANNOT_W, ANNOT_H),
      animMat,
    )
    animPlane.rotation.x = -Math.PI / 2
    animPlane.rotation.z = Math.PI / 2
    animPlane.position.y = 0.0002
    demoRig.add(animPlane)
    let demoVisibleAt = 0
    let lastAnimRedraw = 0

    scene.add(demoRig)

    // ── Project-scene wall ──────────────────────────────
    // Vertical plane placed in the beam's horizontal aim direction when the
    // Project scene is on. Position/orientation are driven in tick() so the
    // wall stays square to whatever direction the head ends up pointing.
    // Dark matte surface so the projected "film" frame reads like a cinema
    // screen under additive light rather than a sticker on a bright wall.
    const WALL_W = 1.8
    const WALL_H = 1.35
    const WALL_DIST = 1.3 // metres forward from beam apex (horizontal)
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(WALL_W, WALL_H),
      new THREE.MeshStandardMaterial({
        color: 0x15181d,
        roughness: 0.95,
        metalness: 0.02,
        side: THREE.DoubleSide,
      }),
    )
    wall.receiveShadow = true
    wall.visible = false
    scene.add(wall)

    // ── Film frame (canvas texture, additive over the wall) ──
    // Drawn once into an offscreen canvas. Plane sits at the beam cone's
    // base as a child of beamRig, so it scales+aims automatically with the
    // projection pyramid. Additive blending simulates projector light
    // adding to the dark wall; letterbox bars stay dark because black
    // pixels contribute nothing.
    const filmCanvas = document.createElement("canvas")
    filmCanvas.width = 1600
    filmCanvas.height = 1200
    const fctx = filmCanvas.getContext("2d")!
    const fw = filmCanvas.width
    const fh = filmCanvas.height
    // 2.39:1 letterbox inside the 4:3 beam footprint
    const letterTop = Math.round(fh * 0.22)
    const letterBot = Math.round(fh * 0.78)
    const frameH = letterBot - letterTop
    const moonX = Math.round(fw * 0.72)
    const moonY = letterTop + Math.round(frameH * 0.28)
    const moonR = 58
    // Ridge point sets — shared across redraws; parallax by horizontal offset.
    const ridgePts: Array<[number, number]> = [
      [0.00, 0.86], [0.08, 0.74], [0.16, 0.80], [0.24, 0.68],
      [0.33, 0.76], [0.42, 0.62], [0.52, 0.72], [0.61, 0.58],
      [0.72, 0.70], [0.82, 0.66], [0.92, 0.78], [1.00, 0.74],
    ]
    const frontPts: Array<[number, number]> = [
      [0.00, 0.94], [0.14, 0.86], [0.28, 0.92], [0.44, 0.84],
      [0.58, 0.90], [0.74, 0.82], [0.88, 0.90], [1.00, 0.86],
    ]
    // Base timecode seeds (HH:MM:SS:FF) — frame counter ticks on redraw.
    const baseSecs = 0 * 3600 + 14 * 60 + 32
    const drawFilm = (t: number) => {
      fctx.fillStyle = "#000000"
      fctx.fillRect(0, 0, fw, fh)
      // Sky gradient (twilight → horizon glow)
      const sky = fctx.createLinearGradient(0, letterTop, 0, letterBot)
      sky.addColorStop(0.0, "#1a2340")
      sky.addColorStop(0.55, "#6a4a5a")
      sky.addColorStop(0.82, "#e48a4a")
      sky.addColorStop(1.0, "#3a1e18")
      fctx.fillStyle = sky
      fctx.fillRect(0, letterTop, fw, frameH)
      // Stars (twinkling) — alpha modulated per star with independent phase
      for (let i = 0; i < 60; i++) {
        const x = (i * 131) % fw
        const y = letterTop + ((i * 71) % Math.round(frameH * 0.45))
        const r = (i % 5 === 0) ? 2.2 : 1.2
        const a = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2.3 + i * 0.7))
        fctx.globalAlpha = a
        fctx.fillStyle = "#f0f3ff"
        fctx.beginPath()
        fctx.arc(x, y, r, 0, Math.PI * 2)
        fctx.fill()
      }
      fctx.globalAlpha = 1
      // Moon — pulsing halo
      const halo = moonR * (2.15 + 0.12 * Math.sin(t * 1.4))
      const moonGrad = fctx.createRadialGradient(moonX, moonY, 0, moonX, moonY, halo)
      moonGrad.addColorStop(0, "rgba(255, 240, 210, 1)")
      moonGrad.addColorStop(0.45, "rgba(255, 220, 170, 0.35)")
      moonGrad.addColorStop(1, "rgba(255, 200, 150, 0)")
      fctx.fillStyle = moonGrad
      fctx.beginPath()
      fctx.arc(moonX, moonY, halo, 0, Math.PI * 2)
      fctx.fill()
      fctx.fillStyle = "#fff5dc"
      fctx.beginPath()
      fctx.arc(moonX, moonY, moonR, 0, Math.PI * 2)
      fctx.fill()
      // Mountain silhouettes — parallax (back slow, front faster)
      const backShift = 14 * Math.sin(t * 0.18)
      fctx.fillStyle = "#0c0e14"
      fctx.beginPath()
      fctx.moveTo(-40, letterBot)
      for (const [px, py] of ridgePts) fctx.lineTo(px * fw + backShift, letterTop + py * frameH)
      fctx.lineTo(fw + 40, letterBot)
      fctx.closePath()
      fctx.fill()
      const frontShift = 28 * Math.sin(t * 0.3 + 0.4)
      fctx.fillStyle = "#05070b"
      fctx.beginPath()
      fctx.moveTo(-40, letterBot)
      for (const [px, py] of frontPts) fctx.lineTo(px * fw + frontShift, letterTop + py * frameH)
      fctx.lineTo(fw + 40, letterBot)
      fctx.closePath()
      fctx.fill()
      // Timecode / slate — frame counter rolls at 24fps
      const secs = Math.floor(baseSecs + t)
      const frame = Math.floor((t * 24) % 24)
      const hh = String(Math.floor(secs / 3600) % 24).padStart(2, "0")
      const mm = String(Math.floor(secs / 60) % 60).padStart(2, "0")
      const ss = String(secs % 60).padStart(2, "0")
      const ff = String(frame).padStart(2, "0")
      fctx.fillStyle = "rgba(220, 230, 255, 0.85)"
      fctx.font = "600 30px monospace"
      fctx.textBaseline = "alphabetic"
      fctx.textAlign = "left"
      fctx.fillText(`▶  SCENE 03 · ${hh}:${mm}:${ss}:${ff}`, 60, letterBot + 64)
      fctx.textAlign = "right"
      fctx.fillStyle = "rgba(220, 230, 255, 0.55)"
      fctx.fillText("PROJECTO · 35mm", fw - 60, letterBot + 64)
      // Scanlines — slow vertical drift
      const scanOffset = Math.floor(t * 8) % 4
      fctx.globalAlpha = 0.08
      fctx.fillStyle = "#000000"
      for (let y = letterTop + scanOffset; y < letterBot; y += 4) {
        fctx.fillRect(0, y, fw, 1)
      }
      fctx.globalAlpha = 1
      // Occasional film flicker — brief dim darkening every ~2.5s
      const flickerPhase = (t * 0.4) % 1
      if (flickerPhase < 0.04) {
        fctx.globalAlpha = 0.18
        fctx.fillStyle = "#000000"
        fctx.fillRect(0, letterTop, fw, frameH)
        fctx.globalAlpha = 1
      }
    }
    drawFilm(0)
    let projectVisibleAt = 0
    let lastFilmRedraw = 0

    const filmTex = new THREE.CanvasTexture(filmCanvas)
    filmTex.anisotropy = 4
    filmTex.needsUpdate = true
    const filmMat = new THREE.MeshBasicMaterial({
      map: filmTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      side: THREE.DoubleSide,
    })
    // Plane sized to match the beam base (see BEAM_BASE_W / BEAM_BASE_H below,
    // declared later in the file). Per-frame scale multiplies both dimensions,
    // so at scale = t the plane covers exactly the cone's base at z=t.
    const filmScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.58, 0.42),
      filmMat,
    )
    filmScreen.visible = false
    filmScreen.renderOrder = 5

    // ── Mouse / target plane ──────────────────────────────
    const mouseNDC = new THREE.Vector2(0, 0)
    const raycaster = new THREE.Raycaster()
    const rawTarget = new THREE.Vector3().copy(camTarget) // where mouse points right now
    const desiredTarget = new THREE.Vector3().copy(camTarget) // what spring is chasing
    const springPos = new THREE.Vector3().copy(camTarget) // spring state — actual IK target
    const springVel = new THREE.Vector3()
    let targetPlane: THREE.Plane | null = null

    function rebuildTargetPlane() {
      const camDir = new THREE.Vector3()
      camera.getWorldDirection(camDir)
      targetPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(
        camDir.clone().negate(),
        camTarget,
      )
    }
    rebuildTargetPlane()

    let mouseInCanvas = false
    let lastMouseMove = 0
    const updateMouseFromClient = (clientX: number, clientY: number, forceInside = false) => {
      const rect = renderer.domElement.getBoundingClientRect()
      const u = (clientX - rect.left) / rect.width
      const v = (clientY - rect.top) / rect.height
      mouseNDC.x = u * 2 - 1
      mouseNDC.y = -(v * 2 - 1)
      const insideCanvas =
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      mouseInCanvas = insideCanvas || forceInside
      lastMouseMove = performance.now() / 1000
      return { insideCanvas, rect, u, v }
    }
    const onMouseMove = (e: MouseEvent) => {
      updateMouseFromClient(e.clientX, e.clientY)
    }
    const onMouseLeave = () => {
      mouseInCanvas = false
    }
    window.addEventListener("mousemove", onMouseMove)
    renderer.domElement.addEventListener("mouseleave", onMouseLeave)

    // ── Load GLB ──────────────────────────────────────────
    const loader = new GLTFLoader(modelManager)
    let disposed = false

    let modelRoot: THREE.Object3D | null = null
    const namedNodes: Record<string, THREE.Object3D> = {}
    const stepHeadScreenDisplays: RobotArmHeadScreenDisplay[] = []
    const robotArmBodyMaterials = new Map<THREE.Material, boolean>()
    let robotArmBodyHiddenForProjection = false
    const rememberRobotArmBodyMaterials = (mesh: THREE.Mesh) => {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      materials.forEach((material) => {
        if (!robotArmBodyMaterials.has(material)) {
          robotArmBodyMaterials.set(material, material.visible)
        }
      })
    }
    const setRobotArmBodyHiddenForProjection = (hidden: boolean) => {
      if (robotArmBodyHiddenForProjection === hidden) return
      robotArmBodyHiddenForProjection = hidden
      robotArmBodyMaterials.forEach((initialVisible, material) => {
        material.visible = hidden ? false : initialVisible
        material.needsUpdate = true
      })
    }
    const screenTouch: RobotArmScreenTouch = {
      visible: false,
      active: false,
      x: 0.5,
      y: 0.5,
      startX: 0.5,
      startY: 0.5,
      dx: 0,
      dy: 0,
      dragging: false,
      startedAt: -Infinity,
      lastAt: -Infinity,
      duration: 0,
      gesture: "none",
      gestureId: 0,
    }
    const screenRayNDC = new THREE.Vector2()
    const screenPointerPlane = new THREE.Plane()
    const screenPointerPlaneHit = new THREE.Vector3()
    const screenPointerLocal = new THREE.Vector3()
    const screenPointerWorld = new THREE.Vector3()
    const screenPointerCameraVector = new THREE.Vector3()
    let screenPointerDown = false
    let handPointerDown = false
    let screenTouchLastAt = -Infinity
    const projectionGestureState: ProjectionRobotState = {
      robotX: 0.5,
      robotY: 0.5,
      targetX: 0.66,
      targetY: 0.42,
      clip: "stay",
      started: false,
      menuOpen: false,
      scale: 1,
      height: 0.32,
      rotation: 0,
      page: 1,
      pulse: 0,
      isMoving: false,
      activePanel: null,
      menuFocus: null,
      menuOpenedAt: -Infinity,
      menuHoldStartedAt: -Infinity,
      menuHoldProgress: 0,
      moveStartX: 0.5,
      moveStartY: 0.5,
      moveStartedAt: -Infinity,
      jump: 0,
    }
    const projectionPointer: ProjectionPointerState = {
      active: false,
      x: 0.5,
      y: 0.5,
      startX: 0.5,
      startY: 0.5,
      hasDragged: false,
      startScale: 1,
      startHeight: 0.32,
      startRotation: 0,
      startedAt: -Infinity,
      lastAt: -Infinity,
    }
    let projectionNeedsRedraw = true
    let projectionLastRedraw = -Infinity

    const getScreenNode = () => {
      if (!modelRoot) return null
      const node = modelRoot.getObjectByName(ROBOT_ARM_HEAD_SCREEN_NAME)
      if (!node) return null
      const mesh = node as THREE.Mesh
      return mesh.isMesh ? mesh : null
    }

    const getScreenPointerHit = (
      screenNode: THREE.Mesh,
      ndc: THREE.Vector2,
      allowPlaneFallback: boolean,
    ) => {
      raycaster.setFromCamera(ndc, camera)
      const hit = raycaster.intersectObject(screenNode, false)[0]
      if (hit) return { point: hit.point, uv: hit.uv }
      if (!allowPlaneFallback) return null

      screenNode.updateWorldMatrix(true, false)
      screenNode.getWorldPosition(screenWorldPosition)
      screenNode.getWorldQuaternion(screenWorldQuaternion)
      screenWorldNormal.set(0, 0, 1).applyQuaternion(screenWorldQuaternion).normalize()
      screenPointerCameraVector.copy(camera.position).sub(screenWorldPosition)
      if (screenWorldNormal.dot(screenPointerCameraVector) < 0) screenWorldNormal.multiplyScalar(-1)
      screenPointerPlane.setFromNormalAndCoplanarPoint(screenWorldNormal, screenWorldPosition)
      if (!raycaster.ray.intersectPlane(screenPointerPlane, screenPointerPlaneHit)) return null

      const screenGeometry = screenNode.geometry
      if (!screenGeometry.boundingBox) screenGeometry.computeBoundingBox()
      const box = screenGeometry.boundingBox
      if (!box) return { point: screenPointerPlaneHit.clone(), uv: undefined }

      screenPointerLocal.copy(screenPointerPlaneHit)
      screenNode.worldToLocal(screenPointerLocal)
      const xSpan = Math.max(0.00001, box.max.x - box.min.x)
      const ySpan = Math.max(0.00001, box.max.y - box.min.y)
      screenPointerLocal.x = THREE.MathUtils.clamp(screenPointerLocal.x, box.min.x, box.max.x)
      screenPointerLocal.y = THREE.MathUtils.clamp(screenPointerLocal.y, box.min.y, box.max.y)
      screenPointerLocal.z = (box.min.z + box.max.z) * 0.5
      screenPointerWorld.copy(screenPointerLocal)
      screenNode.localToWorld(screenPointerWorld)

      return {
        point: screenPointerWorld.clone(),
        uv: new THREE.Vector2(
          THREE.MathUtils.clamp((screenPointerLocal.x - box.min.x) / xSpan, 0, 1),
          THREE.MathUtils.clamp((screenPointerLocal.y - box.min.y) / ySpan, 0, 1),
        ),
      }
    }

    const updateScreenTouchFromPointer = (e: PointerEvent, active: boolean) => {
      if (interactionModeRef.current !== "screen") return false
      const screenNode = getScreenNode()
      if (!screenNode) return false
      const canContinueDrag = screenTouch.active
      const { insideCanvas } = updateMouseFromClient(e.clientX, e.clientY, canContinueDrag)
      if (!insideCanvas && !canContinueDrag) return false

      screenRayNDC.copy(mouseNDC)
      const hit = getScreenPointerHit(screenNode, screenRayNDC, canContinueDrag)
      if (!hit?.uv) return false

      const sx = THREE.MathUtils.clamp(hit.uv.x, 0, 1)
      const sy = THREE.MathUtils.clamp(1 - hit.uv.y, 0, 1)
      const now = performance.now() / 1000
      if (active && !screenTouch.active) {
        screenTouch.startX = sx
        screenTouch.startY = sy
        screenTouch.startedAt = now
        screenTouch.duration = 0
        screenTouch.gesture = "none"
      }
      screenTouch.visible = true
      screenTouch.active = active
      screenTouch.x = sx
      screenTouch.y = sy
      screenTouch.dx = sx - screenTouch.startX
      screenTouch.dy = sy - screenTouch.startY
      screenTouch.lastAt = now
      screenTouch.duration = Number.isFinite(screenTouch.startedAt) ? Math.max(0, now - screenTouch.startedAt) : 0
      screenTouch.dragging = Math.hypot(screenTouch.dx, screenTouch.dy) > 0.035
      screenTouchLastAt = now
      return true
    }

    const commitScreenGesture = () => {
      const absX = Math.abs(screenTouch.dx)
      const absY = Math.abs(screenTouch.dy)
      const dist = Math.hypot(screenTouch.dx, screenTouch.dy)
      const isFlick = screenTouch.duration < 0.36
      let gesture: RobotArmScreenGesture = "tap"
      if (screenTouch.duration >= 0.55 && dist < 0.12) {
        gesture = "hold"
      } else if (isFlick && absX > 0.18 && absX > absY * 1.18) {
        gesture = screenTouch.dx > 0 ? "swipe-right" : "swipe-left"
      } else if (isFlick && absY > 0.18 && absY > absX * 1.18) {
        gesture = screenTouch.dy > 0 ? "swipe-down" : "swipe-up"
      } else if (dist > 0.035) {
        gesture = "drag"
      }
      screenTouch.gesture = gesture
      screenTouch.gestureId += 1
      screenTouchLastAt = performance.now() / 1000
    }

    const onScreenPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      if (!updateScreenTouchFromPointer(e, true)) return
      screenPointerDown = true
      renderer.domElement.setPointerCapture?.(e.pointerId)
      e.preventDefault()
    }

    const onScreenPointerMove = (e: PointerEvent) => {
      if (interactionModeRef.current !== "screen") return
      if (screenPointerDown) {
        updateScreenTouchFromPointer(e, true)
        e.preventDefault()
      }
    }

    const onScreenPointerUp = (e: PointerEvent) => {
      if (!screenPointerDown) return
      updateScreenTouchFromPointer(e, false)
      commitScreenGesture()
      screenTouch.active = false
      screenPointerDown = false
      if (renderer.domElement.hasPointerCapture?.(e.pointerId)) {
        renderer.domElement.releasePointerCapture?.(e.pointerId)
      }
      e.preventDefault()
    }

    const onScreenPointerCancel = (e: PointerEvent) => {
      if (renderer.domElement.hasPointerCapture?.(e.pointerId)) {
        renderer.domElement.releasePointerCapture?.(e.pointerId)
      }
      screenPointerDown = false
      handPointerDown = false
      screenTouch.active = false
      screenTouch.gesture = "none"
      screenTouchLastAt = performance.now() / 1000
    }
    const onHandPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      const mode = interactionModeRef.current
      if (mode === "screen" || mode === "projection") handPointerDown = true
    }
    const onHandPointerUp = () => {
      handPointerDown = false
    }
    renderer.domElement.addEventListener("pointerdown", onScreenPointerDown)
    renderer.domElement.addEventListener("pointermove", onScreenPointerMove)
    renderer.domElement.addEventListener("pointerdown", onHandPointerDown)
    window.addEventListener("pointerup", onScreenPointerUp)
    window.addEventListener("pointerup", onHandPointerUp)
    window.addEventListener("pointercancel", onScreenPointerCancel)

    // ── Beam (rectangular projection pyramid) ─────────────
    // Matches the projected UI's aspect ratio. Apex at the head, base
    // spreads out to meet the UI rectangle on the floor. Geometry is a
    // unit pyramid (apex at z=0, base at z=1, base corners at ±0.5);
    // mesh is scaled each frame so base == UI dims and length == floor
    // distance (so the pyramid lands exactly on the projected rectangle).
    const BEAM_LOCAL_DIR = new THREE.Vector3(0, -1, 0).normalize()
    const BEAM_LOCAL_OFFSET = new THREE.Vector3(0, 0, 0.065)
    const BEAM_DEFAULT_LENGTH = 1.4
    const BEAM_BASE_W = 0.58 // base width at z=1 (scaled to floor distance)
    const BEAM_BASE_H = 0.42 // base height at z=1 (scaled to floor distance)

    const beamRig = new THREE.Group()
    beamRig.position.copy(BEAM_LOCAL_OFFSET)
    beamRig.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), BEAM_LOCAL_DIR)

    const beamMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform float uOpacity;
        void main() {
          // vUv.y = 1 at apex, 0 at base (see UV assignment below)
          float t = vUv.y;
          // Volumetric-ish falloff: brightest near the apex (light source),
          // fading as the beam spreads into a larger cross-section toward
          // the base. Continuous — no hard opaque band in the middle.
          float core = pow(t, 1.8);
          // Soft end-caps so the cone doesn't terminate abruptly.
          float baseFade = smoothstep(0.0, 0.25, t);
          float apexFade = 1.0 - smoothstep(0.94, 1.0, t);
          float a = core * baseFade * apexFade * uOpacity;
          gl_FragColor = vec4(1.0, 1.0, 1.0, a);
        }
      `,
      uniforms: { uOpacity: { value: 0 } },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      // BackSide so the arm body occludes the beam's far wall — the arm
      // surface isn't painted with additive glow even when inside the cone.
      side: THREE.BackSide,
    })

    // Rectangular pyramid — apex at origin, base at z=1 with corners at
    // (±BEAM_BASE_W/2, ±BEAM_BASE_H/2, 1). Open base (no cap). Winding
    // is outward-facing front (BackSide rendering shows the interior).
    // Mesh is scaled uniformly by length so the cone angle stays fixed
    // and the base expands proportionally with distance — matching the
    // rays used to compute the UI footprint on the floor.
    const _bw = BEAM_BASE_W / 2
    const _bh = BEAM_BASE_H / 2
    const beamGeo = new THREE.BufferGeometry()
    const beamPositions = new Float32Array([
      // -Y face: apex, bc2, bc1
       0, 0, 0,    _bw,-_bh, 1,  -_bw,-_bh, 1,
      // +X face: apex, bc3, bc2
       0, 0, 0,    _bw, _bh, 1,   _bw,-_bh, 1,
      // +Y face: apex, bc4, bc3
       0, 0, 0,   -_bw, _bh, 1,   _bw, _bh, 1,
      // -X face: apex, bc1, bc4
       0, 0, 0,   -_bw,-_bh, 1,  -_bw, _bh, 1,
    ])
    const beamUVs = new Float32Array([
      0.5, 1,  0.25, 0,  0.0, 0,
      0.5, 1,  0.5,  0,  0.25,0,
      0.5, 1,  0.75, 0,  0.5, 0,
      0.5, 1,  1.0,  0,  0.75,0,
    ])
    beamGeo.setAttribute("position", new THREE.BufferAttribute(beamPositions, 3))
    beamGeo.setAttribute("uv", new THREE.BufferAttribute(beamUVs, 2))
    beamGeo.computeVertexNormals()
    const beamCone = new THREE.Mesh(beamGeo, beamMat)
    beamCone.scale.setScalar(BEAM_DEFAULT_LENGTH)
    beamRig.add(beamCone)
    // Film frame lives in world space (alongside the wall) so we can shift
    // it in world Z independently of the beam's local frame.
    scene.add(filmScreen)

    const spot = new THREE.SpotLight(0xffffff, 0, 6, Math.PI / 7, 0.55, 1.4)
    spot.castShadow = false
    spot.position.set(0, 0, 0)
    const spotTarget = new THREE.Object3D()
    spotTarget.position.set(0, 0, 1)
    beamRig.add(spot)
    beamRig.add(spotTarget)
    spot.target = spotTarget

    // beamPulseTime > beamPulseTotal → inactive
    const BEAM_PULSE_TOTAL = CONFIG.click.beamAttack + CONFIG.click.beamHold + CONFIG.click.beamRelease
    let beamPulseTime = BEAM_PULSE_TOTAL + 1
    const BEAM_MAX_INTENSITY = 6
    const BEAM_MAX_OPACITY = 0.5

    // ── Projected UI (true projector perspective) ────────
    // Geometry is a dynamic quad whose 4 vertices are the pyramid-edge/
    // floor intersection points — so the mesh IS the beam's footprint
    // on the floor (a trapezoid when the arm tilts).
    // Shader re-projects each floor fragment through the beam apex into
    // beam-local (x/z, y/z) space for its UV, so the UI image is
    // perspective-distorted exactly like a real projection.
    const projectionUIMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      // Quad winding in world space yields a downward normal; DoubleSide
      // so the camera-from-above can still see it.
      side: THREE.DoubleSide,
      uniforms: {
        uOpacity: { value: 0 },
        uTime: { value: 0 },
        uApex: { value: new THREE.Vector3() },
        uXAxis: { value: new THREE.Vector3(1, 0, 0) },
        uYAxis: { value: new THREE.Vector3(0, 1, 0) },
        uZAxis: { value: new THREE.Vector3(0, 0, 1) },
        uHalfW: { value: BEAM_BASE_W / 2 },
        uHalfH: { value: BEAM_BASE_H / 2 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorld;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vWorld;
        uniform float uOpacity;
        uniform float uTime;
        uniform vec3 uApex;
        uniform vec3 uXAxis;
        uniform vec3 uYAxis;
        uniform vec3 uZAxis;
        uniform float uHalfW;
        uniform float uHalfH;

        float sdBox(vec2 p, vec2 b) {
          vec2 d = abs(p) - b;
          return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
        }

        void main() {
          // Re-project fragment through apex into beam-local space;
          // perspective-divide by forward component for true projector UV.
          vec3 rel = vWorld - uApex;
          float z = dot(rel, uZAxis);
          if (z <= 0.001) discard;
          float px = dot(rel, uXAxis) / z;
          float py = dot(rel, uYAxis) / z;

          vec2 uv = vec2(
            (px + uHalfW) / (uHalfW * 2.0),
            (py + uHalfH) / (uHalfH * 2.0)
          );
          if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;

          vec2 p = uv - 0.5;
          vec3 tint = vec3(0.72, 0.86, 1.0);
          vec3 col = vec3(0.0);
          float a = 0.0;

          // Extended radial so the UI reaches the rectangle's corners
          // instead of being cropped to a near-circle shape.
          float radial = 1.0 - smoothstep(0.42, 0.70, length(p));
          if (radial <= 0.001) discard;

          float glow = exp(-dot(p, p) * 8.0) * 0.45;
          col += tint * glow;
          a   += glow * 0.55;

          float frameD = sdBox(p, vec2(0.44, 0.32));
          float frameLine = smoothstep(0.006, 0.0, abs(frameD));
          col += tint * frameLine * 0.9;
          a   += frameLine * 0.9;

          vec2 ap = abs(p);
          float brk = 0.0;
          brk += step(0.41, ap.x) * step(ap.x, 0.48) * step(0.29, ap.y) * step(ap.y, 0.31);
          brk += step(0.43, ap.x) * step(ap.x, 0.45) * step(0.26, ap.y) * step(ap.y, 0.32);
          col += vec3(1.0) * brk;
          a   += brk;

          // Grid — perspective depth fade (mimics the scene's translucent
          // floor grid: sharp/bright near, blurred/faint far).
          // z is the beam-local forward distance of this fragment, so
          // fading by z matches actual projection depth across the trapezoid.
          float gridDepth = clamp((z - 0.35) / 0.75, 0.0, 1.0);
          float gridFade = 1.0 - gridDepth;                 // 1 near, 0 far
          float lineStart = mix(0.34, 0.47, gridFade);       // wider band far → blurred
          vec2 grid = abs(fract(uv * 12.0) - 0.5);
          float g = smoothstep(lineStart, 0.5, max(grid.x, grid.y));
          float inside = 1.0 - step(0.0, sdBox(p, vec2(0.41, 0.29)));
          float gI = g * inside * (0.10 + 0.22 * gridFade);  // alpha also fades
          col += tint * gI;
          a   += gI;

          float scanY = mix(-0.28, 0.28, fract(uTime * 0.45));
          float scan = smoothstep(0.012, 0.0, abs(p.y - scanY)) * inside;
          col += tint * scan * 0.8;
          a   += scan * 0.6;

          float w1 = smoothstep(0.06, 0.0, length(p - vec2(-0.24, 0.11)));
          float w2 = smoothstep(0.09, 0.0, length(p - vec2( 0.22, -0.12)));
          col += tint * (w1 * 0.6 + w2 * 0.5);
          a   += (w1 * 0.55 + w2 * 0.45);

          gl_FragColor = vec4(col, a * radial * uOpacity);
        }
      `,
    })
    // Dynamic quad — 4 vertices (world space) updated per frame.
    const projectionUIGeo = new THREE.BufferGeometry()
    const projectionUIPositions = new Float32Array(12) // 4 verts × 3
    projectionUIGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(projectionUIPositions, 3),
    )
    projectionUIGeo.setIndex([0, 1, 2, 0, 2, 3])
    const projectionUI = new THREE.Mesh(projectionUIGeo, projectionUIMat)
    projectionUI.frustumCulled = false
    projectionUI.visible = false
    scene.add(projectionUI)

    const gestureCanvas = document.createElement("canvas")
    gestureCanvas.width = 1024
    gestureCanvas.height = 680
    const gestureCtx = gestureCanvas.getContext("2d")!
    const drawProjectionRoundRect = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      width: number,
      height: number,
      radius: number,
    ) => {
      const r = Math.min(radius, width / 2, height / 2)
      ctx.beginPath()
      ctx.moveTo(x + r, y)
      ctx.lineTo(x + width - r, y)
      ctx.quadraticCurveTo(x + width, y, x + width, y + r)
      ctx.lineTo(x + width, y + height - r)
      ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
      ctx.lineTo(x + r, y + height)
      ctx.quadraticCurveTo(x, y + height, x, y + height - r)
      ctx.lineTo(x, y + r)
      ctx.quadraticCurveTo(x, y, x + r, y)
      ctx.closePath()
    }
    const drawProjectionPanelShell = (
      x: number,
      y: number,
      width: number,
      height: number,
      title: string,
      kicker: string,
    ) => {
      gestureCtx.save()
      gestureCtx.shadowColor = "rgba(142, 255, 222, 0.26)"
      gestureCtx.shadowBlur = 24
      drawProjectionRoundRect(gestureCtx, x, y, width, height, 22)
      gestureCtx.fillStyle = "rgba(1, 12, 15, 0.74)"
      gestureCtx.fill()
      gestureCtx.shadowBlur = 0
      gestureCtx.strokeStyle = "rgba(180, 255, 234, 0.48)"
      gestureCtx.lineWidth = 2
      gestureCtx.stroke()
      gestureCtx.fillStyle = "rgba(198, 255, 239, 0.62)"
      gestureCtx.font = "800 13px ui-monospace, 'JetBrains Mono', monospace"
      gestureCtx.letterSpacing = "2px"
      gestureCtx.fillText(kicker.toUpperCase(), x + 24, y + 32)
      gestureCtx.letterSpacing = "0px"
      gestureCtx.fillStyle = "rgba(255, 255, 255, 0.96)"
      gestureCtx.font = "900 31px ui-sans-serif, system-ui, sans-serif"
      gestureCtx.fillText(title, x + 24, y + 70)
      gestureCtx.restore()
    }
    const drawProjectionChip = (x: number, y: number, text: string, active = false) => {
      drawProjectionRoundRect(gestureCtx, x, y, 84, 30, 15)
      gestureCtx.fillStyle = active ? "rgba(139, 255, 219, 0.2)" : "rgba(255,255,255,0.08)"
      gestureCtx.fill()
      gestureCtx.strokeStyle = active ? "rgba(139, 255, 219, 0.72)" : "rgba(255,255,255,0.18)"
      gestureCtx.lineWidth = 1.5
      gestureCtx.stroke()
      gestureCtx.fillStyle = active ? "rgba(221, 255, 245, 0.96)" : "rgba(235,250,255,0.72)"
      gestureCtx.font = "800 13px ui-monospace, 'JetBrains Mono', monospace"
      gestureCtx.textAlign = "center"
      gestureCtx.fillText(text, x + 42, y + 20)
      gestureCtx.textAlign = "left"
    }
    const drawProjectionInterface = (panel: ProjectionPanelId) => {
      const currentLang = langRef.current
      const titleMap: Record<ProjectionPanelId, string> = {
        home: currentLang === "cn" ? "家居控制" : "Home Control",
        notes: currentLang === "cn" ? "笔记" : "Notes",
        vision: currentLang === "cn" ? "物体识别" : "Object ID",
        keyboard: currentLang === "cn" ? "键盘输入" : "Keyboard",
      }
      const centerX = projectionGestureState.robotX * gestureCanvas.width
      const centerY = projectionGestureState.robotY * gestureCanvas.height
      const lift = Math.max(0, projectionGestureState.pulse) * 18
      if (panel === "home") {
        const x = centerX - 190
        const y = centerY - 268 - lift
        drawProjectionPanelShell(x, y, 380, 184, titleMap[panel], "ROOM / CONTROL")
        const tiles = [
          ["LIGHT", "72%"],
          ["TEMP", "24C"],
          ["CURTAIN", "HALF"],
          ["SCENE", "WORK"],
        ]
        tiles.forEach(([label, value], index) => {
          const tx = x + 24 + (index % 2) * 166
          const ty = y + 92 + Math.floor(index / 2) * 48
          drawProjectionRoundRect(gestureCtx, tx, ty, 144, 34, 10)
          gestureCtx.fillStyle = index === 0 ? "rgba(139,255,219,0.18)" : "rgba(255,255,255,0.07)"
          gestureCtx.fill()
          gestureCtx.fillStyle = "rgba(235,250,255,0.52)"
          gestureCtx.font = "800 11px ui-monospace, monospace"
          gestureCtx.fillText(label, tx + 12, ty + 21)
          gestureCtx.fillStyle = "rgba(255,255,255,0.92)"
          gestureCtx.textAlign = "right"
          gestureCtx.fillText(value, tx + 132, ty + 21)
          gestureCtx.textAlign = "left"
        })
      } else if (panel === "notes") {
        const x = centerX + 112
        const y = centerY - 120 - lift
        drawProjectionPanelShell(x, y, 352, 232, titleMap[panel], "MEMORY / SAVE")
        const rows = [
          currentLang === "cn" ? "纸面重点已提取" : "Paper highlights captured",
          currentLang === "cn" ? "语音片段 00:42" : "Voice clip 00:42",
          currentLang === "cn" ? "下一轮提醒已生成" : "Follow-up reminder queued",
        ]
        rows.forEach((row, index) => {
          const ry = y + 96 + index * 42
          gestureCtx.strokeStyle = "rgba(255,255,255,0.13)"
          gestureCtx.beginPath()
          gestureCtx.moveTo(x + 24, ry + 24)
          gestureCtx.lineTo(x + 328, ry + 24)
          gestureCtx.stroke()
          gestureCtx.fillStyle = index === 0 ? "rgba(139,255,219,0.92)" : "rgba(235,250,255,0.58)"
          gestureCtx.font = "800 16px ui-sans-serif, system-ui, sans-serif"
          gestureCtx.fillText(row, x + 54, ry + 8)
          gestureCtx.strokeStyle = "rgba(139,255,219,0.68)"
          gestureCtx.strokeRect(x + 24, ry - 9, 18, 18)
          if (index === 0) {
            gestureCtx.beginPath()
            gestureCtx.moveTo(x + 28, ry)
            gestureCtx.lineTo(x + 33, ry + 6)
            gestureCtx.lineTo(x + 43, ry - 7)
            gestureCtx.stroke()
          }
        })
      } else if (panel === "vision") {
        const x = centerX - 184
        const y = centerY + 128 + lift * 0.25
        drawProjectionPanelShell(x, y, 368, 202, titleMap[panel], "DESK / VISION")
        gestureCtx.strokeStyle = "rgba(139,255,219,0.55)"
        gestureCtx.lineWidth = 2
        gestureCtx.strokeRect(x + 28, y + 92, 140, 78)
        gestureCtx.strokeRect(x + 198, y + 100, 118, 54)
        gestureCtx.fillStyle = "rgba(139,255,219,0.16)"
        gestureCtx.fillRect(x + 28, y + 92, 140, 78)
        drawProjectionChip(x + 190, y + 86, "MUG 92%", true)
        drawProjectionChip(x + 190, y + 124, "PAPER 88%")
        drawProjectionChip(x + 190, y + 162, "PEN 81%")
      } else {
        const x = centerX - 452
        const y = centerY - 118 - lift
        drawProjectionPanelShell(x, y, 374, 232, titleMap[panel], "INPUT / PROJECT")
        drawProjectionRoundRect(gestureCtx, x + 24, y + 88, 326, 34, 10)
        gestureCtx.fillStyle = "rgba(255,255,255,0.08)"
        gestureCtx.fill()
        gestureCtx.fillStyle = "rgba(183,255,234,0.9)"
        gestureCtx.font = "800 16px ui-monospace, monospace"
        gestureCtx.fillText("find invoice #A-204", x + 40, y + 111)
        const rows = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"]
        rows.forEach((row, rowIndex) => {
          ;[...row].forEach((char, colIndex) => {
            const keyX = x + 24 + colIndex * 31 + rowIndex * 12
            const keyY = y + 138 + rowIndex * 28
            drawProjectionRoundRect(gestureCtx, keyX, keyY, 24, 22, 5)
            gestureCtx.fillStyle = "rgba(255,255,255,0.11)"
            gestureCtx.fill()
            gestureCtx.fillStyle = "rgba(255,255,255,0.78)"
            gestureCtx.font = "800 10px ui-monospace, monospace"
            gestureCtx.textAlign = "center"
            gestureCtx.fillText(char, keyX + 12, keyY + 15)
            gestureCtx.textAlign = "left"
          })
        })
        drawProjectionRoundRect(gestureCtx, x + 108, y + 220, 154, 20, 8)
        gestureCtx.fillStyle = "rgba(139,255,219,0.2)"
        gestureCtx.fill()
      }
    }
    const getProjectionMenuItemAt = (x: number, y: number): ProjectionPanelId | null => {
      const state = projectionGestureState
      if (!state.menuOpen) return null
      const dx = (x - state.robotX) * gestureCanvas.width
      const dy = (y - state.robotY) * gestureCanvas.height
      const distance = Math.hypot(dx, dy)
      const innerRadius = 96 * state.scale
      const menuRadius = 360 * state.scale
      if (distance < innerRadius || distance > menuRadius) return null
      const angle = Math.atan2(dy, dx)
      const item = PROJECTION_MENU_ITEMS.find((candidate) => {
        const delta = Math.atan2(Math.sin(angle - candidate.angle), Math.cos(angle - candidate.angle))
        return Math.abs(delta) <= Math.PI / 3
      })
      return item?.id ?? null
    }
    const isProjectionPointerOnMenuCenter = (x: number, y: number) => {
      const dx = (x - projectionGestureState.robotX) * gestureCanvas.width
      const dy = (y - projectionGestureState.robotY) * gestureCanvas.height
      return Math.hypot(dx, dy) <= 104 * projectionGestureState.scale
    }
    const isProjectionPointerOnRobot = (x: number, y: number) => {
      const dx = (x - projectionGestureState.robotX) * gestureCanvas.width
      const dy = (y - projectionGestureState.robotY) * gestureCanvas.height
      // The projection plane is viewed at an angle and the hand cursor sits
      // above the actual floor hit point, so a tight video-sized hit area feels
      // broken. Treat the whole robot landing pad as the long-press target.
      return Math.hypot(dx, dy) <= 260 * projectionGestureState.scale
    }
    const drawProjectionGestureField = (time: number) => {
      const w = gestureCanvas.width
      const h = gestureCanvas.height
      const state = projectionGestureState
      const centerX = state.robotX * w
      const centerY = state.robotY * h
      const targetX = state.targetX * w
      const targetY = state.targetY * h
      const targetDistance = Math.hypot(targetX - centerX, targetY - centerY)
      const mode = projectionGestureModeRef.current
      const targetActive =
        mode === "twoFingerMove" &&
        (projectionPointer.active || state.isMoving || targetDistance > 18)
      const breathe = 0.5 + Math.sin(time * 3.2) * 0.5
      const liftGlow = THREE.MathUtils.clamp(state.height, 0, 1)

      gestureCtx.save()
      gestureCtx.globalCompositeOperation = "source-over"
      const floorRadius = 260 + liftGlow * 36
      const floorGradient = gestureCtx.createRadialGradient(
        centerX,
        centerY,
        8,
        centerX,
        centerY,
        floorRadius,
      )
      floorGradient.addColorStop(0, "rgba(172, 255, 232, 0.58)")
      floorGradient.addColorStop(0.44, "rgba(125, 220, 255, 0.3)")
      floorGradient.addColorStop(1, "rgba(125, 220, 255, 0)")
      gestureCtx.fillStyle = floorGradient
      gestureCtx.beginPath()
      gestureCtx.arc(centerX, centerY, floorRadius, 0, Math.PI * 2)
      gestureCtx.fill()

      gestureCtx.strokeStyle = "rgba(190, 255, 240, 0.46)"
      gestureCtx.lineWidth = 2
      for (let i = -4; i <= 4; i += 1) {
        const offset = i * 26
        const span = Math.sqrt(Math.max(0, floorRadius * floorRadius - offset * offset))
        gestureCtx.beginPath()
        gestureCtx.moveTo(centerX - span, centerY + offset)
        gestureCtx.lineTo(centerX + span, centerY + offset)
        gestureCtx.stroke()
        gestureCtx.beginPath()
        gestureCtx.moveTo(centerX + offset, centerY - span)
        gestureCtx.lineTo(centerX + offset, centerY + span)
        gestureCtx.stroke()
      }

      const plateRadius = 154 + liftGlow * 22
      gestureCtx.lineCap = "round"
      gestureCtx.shadowColor = "rgba(155, 255, 232, 0.4)"
      gestureCtx.shadowBlur = 18
      ;[
        [-Math.PI * 0.92, -Math.PI * 0.58],
        [-Math.PI * 0.42, -Math.PI * 0.08],
        [Math.PI * 0.08, Math.PI * 0.42],
        [Math.PI * 0.58, Math.PI * 0.92],
      ].forEach(([start, end], index) => {
        gestureCtx.strokeStyle =
          index % 2 === 0 ? "rgba(238, 255, 250, 0.72)" : "rgba(238, 255, 250, 0.54)"
        gestureCtx.lineWidth = 34
        gestureCtx.beginPath()
        gestureCtx.arc(centerX, centerY, plateRadius, start, end)
        gestureCtx.stroke()
      })
      gestureCtx.shadowBlur = 0
      gestureCtx.strokeStyle = "rgba(205, 255, 243, 0.66)"
      gestureCtx.lineWidth = 2.5
      gestureCtx.beginPath()
      gestureCtx.arc(centerX, centerY, plateRadius + 24, 0, Math.PI * 2)
      gestureCtx.stroke()
      gestureCtx.beginPath()
      gestureCtx.arc(centerX, centerY, plateRadius - 42, 0, Math.PI * 2)
      gestureCtx.stroke()

      if (targetActive) {
        gestureCtx.save()
        gestureCtx.strokeStyle = "rgba(166, 255, 227, 0.36)"
        gestureCtx.lineWidth = 2
        gestureCtx.setLineDash([8, 10])
        gestureCtx.beginPath()
        gestureCtx.moveTo(centerX, centerY)
        gestureCtx.lineTo(targetX, targetY)
        gestureCtx.stroke()
        gestureCtx.restore()
      }

      const targetPulse = targetActive ? 1 : 0.36
      gestureCtx.save()
      gestureCtx.translate(targetX, targetY)
      gestureCtx.strokeStyle = `rgba(166, 255, 227, ${0.5 + targetPulse * 0.42})`
      gestureCtx.fillStyle = `rgba(166, 255, 227, ${0.16 + targetPulse * 0.18})`
      gestureCtx.shadowColor = "rgba(166, 255, 227, 0.42)"
      gestureCtx.shadowBlur = targetActive ? 28 : 16
      gestureCtx.lineWidth = 3
      gestureCtx.beginPath()
      gestureCtx.arc(0, 0, 20 + breathe * 4 * targetPulse, 0, Math.PI * 2)
      gestureCtx.fill()
      gestureCtx.stroke()
      gestureCtx.beginPath()
      gestureCtx.moveTo(-34, 0)
      gestureCtx.lineTo(-13, 0)
      gestureCtx.moveTo(13, 0)
      gestureCtx.lineTo(34, 0)
      gestureCtx.moveTo(0, -34)
      gestureCtx.lineTo(0, -13)
      gestureCtx.moveTo(0, 13)
      gestureCtx.lineTo(0, 34)
      gestureCtx.stroke()
      gestureCtx.fillStyle = `rgba(235, 255, 249, ${0.44 + targetPulse * 0.35})`
      gestureCtx.beginPath()
      gestureCtx.arc(0, 0, 5.5, 0, Math.PI * 2)
      gestureCtx.fill()
      gestureCtx.restore()

      const landingPulse = Math.max(state.pulse, state.jump, targetActive ? breathe * 0.42 : 0)
      gestureCtx.save()
      gestureCtx.translate(centerX, centerY)
      gestureCtx.strokeStyle = `rgba(255, 255, 255, ${0.52 + landingPulse * 0.36})`
      gestureCtx.shadowColor = "rgba(255, 255, 255, 0.38)"
      gestureCtx.shadowBlur = 24 + landingPulse * 22
      gestureCtx.lineWidth = 6
      gestureCtx.beginPath()
      gestureCtx.arc(0, 0, 48 + landingPulse * 16, 0, Math.PI * 2)
      gestureCtx.stroke()
      gestureCtx.strokeStyle = "rgba(166, 255, 227, 0.88)"
      gestureCtx.lineWidth = 3.5
      gestureCtx.beginPath()
      gestureCtx.arc(0, 0, 68 + landingPulse * 26, -Math.PI * 0.18, Math.PI * 1.18)
      gestureCtx.stroke()
      gestureCtx.fillStyle = "rgba(255, 255, 255, 0.92)"
      gestureCtx.shadowBlur = 12
      gestureCtx.beginPath()
      gestureCtx.arc(0, 0, 8, 0, Math.PI * 2)
      gestureCtx.fill()
      gestureCtx.restore()

      gestureCtx.restore()
    }
    const drawProjectionGestureMarkers = (time: number) => {
      const w = gestureCanvas.width
      const h = gestureCanvas.height
      const state = projectionGestureState
      const centerX = state.robotX * w
      const centerY = state.robotY * h
      const targetX = state.targetX * w
      const targetY = state.targetY * h
      const targetDistance = Math.hypot(targetX - centerX, targetY - centerY)
      const mode = projectionGestureModeRef.current
      const targetActive =
        mode === "twoFingerMove" &&
        (projectionPointer.active || state.isMoving || targetDistance > 18)
      const breathe = 0.5 + Math.sin(time * 3.2) * 0.5

      gestureCtx.save()
      gestureCtx.globalCompositeOperation = "source-over"

      if (targetActive) {
        gestureCtx.save()
        gestureCtx.strokeStyle = "rgba(166, 255, 227, 0.58)"
        gestureCtx.lineWidth = 2.5
        gestureCtx.setLineDash([10, 9])
        gestureCtx.beginPath()
        gestureCtx.moveTo(centerX, centerY)
        gestureCtx.lineTo(targetX, targetY)
        gestureCtx.stroke()
        gestureCtx.restore()
      }

      const targetPulse = targetActive ? 1 : 0.55
      gestureCtx.save()
      gestureCtx.translate(targetX, targetY)
      gestureCtx.strokeStyle = `rgba(166, 255, 227, ${0.68 + targetPulse * 0.28})`
      gestureCtx.fillStyle = `rgba(166, 255, 227, ${0.28 + targetPulse * 0.18})`
      gestureCtx.shadowColor = "rgba(166, 255, 227, 0.72)"
      gestureCtx.shadowBlur = targetActive ? 34 : 22
      gestureCtx.lineWidth = 3.5
      gestureCtx.beginPath()
      gestureCtx.arc(0, 0, 23 + breathe * 4 * targetPulse, 0, Math.PI * 2)
      gestureCtx.fill()
      gestureCtx.stroke()
      gestureCtx.beginPath()
      gestureCtx.moveTo(-38, 0)
      gestureCtx.lineTo(-15, 0)
      gestureCtx.moveTo(15, 0)
      gestureCtx.lineTo(38, 0)
      gestureCtx.moveTo(0, -38)
      gestureCtx.lineTo(0, -15)
      gestureCtx.moveTo(0, 15)
      gestureCtx.lineTo(0, 38)
      gestureCtx.stroke()
      gestureCtx.fillStyle = "rgba(235, 255, 249, 0.95)"
      gestureCtx.beginPath()
      gestureCtx.arc(0, 0, 5.8, 0, Math.PI * 2)
      gestureCtx.fill()
      gestureCtx.restore()

      const landingPulse = Math.max(state.pulse, state.jump, targetActive ? breathe * 0.42 : 0)
      gestureCtx.save()
      gestureCtx.translate(centerX, centerY)
      gestureCtx.strokeStyle = `rgba(255, 255, 255, ${0.72 + landingPulse * 0.24})`
      gestureCtx.shadowColor = "rgba(255, 255, 255, 0.66)"
      gestureCtx.shadowBlur = 28 + landingPulse * 22
      gestureCtx.lineWidth = 7
      gestureCtx.beginPath()
      gestureCtx.arc(0, 0, 50 + landingPulse * 16, 0, Math.PI * 2)
      gestureCtx.stroke()
      gestureCtx.strokeStyle = "rgba(166, 255, 227, 0.86)"
      gestureCtx.lineWidth = 4
      gestureCtx.beginPath()
      gestureCtx.arc(0, 0, 72 + landingPulse * 26, -Math.PI * 0.18, Math.PI * 1.18)
      gestureCtx.stroke()
      gestureCtx.fillStyle = "rgba(255, 255, 255, 0.98)"
      gestureCtx.shadowBlur = 14
      gestureCtx.beginPath()
      gestureCtx.arc(0, 0, 8.5, 0, Math.PI * 2)
      gestureCtx.fill()
      gestureCtx.restore()

      gestureCtx.restore()
    }
    const drawProjectionGestureCanvas = (time: number) => {
      const w = gestureCanvas.width
      const h = gestureCanvas.height
      const state = projectionGestureState
      const currentLang = langRef.current
      const centerX = state.robotX * w
      const centerY = state.robotY * h
      const scale = state.scale
      const mode = projectionGestureModeRef.current
      const showProjectionFeedback =
        state.isMoving ||
        state.jump > 0.01 ||
        (projectionPointer.active && mode !== "tap")

      gestureCtx.clearRect(0, 0, w, h)

      gestureCtx.save()
      gestureCtx.translate(w * 0.5, h * 0.5)
      gestureCtx.rotate(state.rotation)
      gestureCtx.scale(scale, scale)
      gestureCtx.translate(-w * 0.5, -h * 0.5)

      if (showProjectionFeedback) {
        drawProjectionGestureField(time)
      }

      if (state.activePanel) {
        drawProjectionInterface(state.activePanel)
      }

      if (showProjectionFeedback) {
        drawProjectionGestureMarkers(time)
      }

      if (projectionPointer.active && projectionGestureModeRef.current === "tap" && !state.menuOpen) {
        const holdProgress = THREE.MathUtils.clamp((time - projectionPointer.startedAt) / PROJECTION_MENU_HOLD_SECONDS, 0, 1)
        if (isProjectionPointerOnRobot(projectionPointer.startX, projectionPointer.startY)) {
          gestureCtx.strokeStyle = "rgba(255,255,255,0.18)"
          gestureCtx.lineWidth = 10
          gestureCtx.beginPath()
          gestureCtx.arc(centerX, centerY, 86, 0, Math.PI * 2)
          gestureCtx.stroke()
          gestureCtx.strokeStyle = "rgba(164,255,216,0.92)"
          gestureCtx.lineWidth = 10
          gestureCtx.beginPath()
          gestureCtx.arc(centerX, centerY, 86, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * holdProgress)
          gestureCtx.stroke()
        }
      }

      if (state.menuOpen) {
        const menuRadius = 172
        const innerRadius = 78
      const centerHeld =
        projectionPointer.active &&
          projectionPointer.startedAt > state.menuOpenedAt + 0.02 &&
          isProjectionPointerOnMenuCenter(projectionPointer.startX, projectionPointer.startY)
        const centerHoldProgress = centerHeld
          ? THREE.MathUtils.clamp((time - projectionPointer.startedAt) / PROJECTION_MENU_HOLD_SECONDS, 0, 1)
          : 0

        gestureCtx.save()
        const menuGlow = gestureCtx.createRadialGradient(centerX, centerY, innerRadius * 0.35, centerX, centerY, menuRadius + 48)
        menuGlow.addColorStop(0, "rgba(164, 255, 216, 0.2)")
        menuGlow.addColorStop(0.54, "rgba(91, 178, 164, 0.1)")
        menuGlow.addColorStop(1, "rgba(0, 0, 0, 0)")
        gestureCtx.fillStyle = menuGlow
        gestureCtx.beginPath()
        gestureCtx.arc(centerX, centerY, menuRadius + 54, 0, Math.PI * 2)
        gestureCtx.fill()
        gestureCtx.restore()

        gestureCtx.save()
        gestureCtx.lineCap = "round"
        gestureCtx.strokeStyle = "rgba(230,255,248,0.2)"
        gestureCtx.lineWidth = 2
        gestureCtx.beginPath()
        gestureCtx.arc(centerX, centerY, menuRadius + 10, 0, Math.PI * 2)
        gestureCtx.stroke()
        gestureCtx.strokeStyle = "rgba(164,255,216,0.14)"
        gestureCtx.lineWidth = 1.5
        gestureCtx.beginPath()
        gestureCtx.arc(centerX, centerY, innerRadius - 8, 0, Math.PI * 2)
        gestureCtx.stroke()
        gestureCtx.restore()

        PROJECTION_MENU_ITEMS.forEach((item, i) => {
          const start = item.angle - Math.PI / 4 + 0.1
          const end = item.angle + Math.PI / 4 - 0.1
          const focused = state.menuFocus === item.id
          const holdTone = focused ? state.menuHoldProgress : 0
          gestureCtx.beginPath()
          gestureCtx.arc(centerX, centerY, menuRadius, start, end)
          gestureCtx.arc(centerX, centerY, innerRadius + 4, end, start, true)
          gestureCtx.closePath()
          gestureCtx.shadowColor = focused ? "rgba(164,255,216,0.42)" : "rgba(0,0,0,0)"
          gestureCtx.shadowBlur = focused ? 20 + holdTone * 26 : 0
          gestureCtx.fillStyle = focused
            ? `rgba(${Math.round(124 + holdTone * 92)}, 255, ${Math.round(210 + holdTone * 28)}, ${0.5 + holdTone * 0.32})`
            : i % 2 === 0 ? "rgba(235,255,248,0.32)" : "rgba(190,232,224,0.24)"
          gestureCtx.fill()
          gestureCtx.shadowBlur = 0

          gestureCtx.strokeStyle = focused
            ? `rgba(240,255,250,${0.44 + holdTone * 0.36})`
            : "rgba(240,255,250,0.18)"
          gestureCtx.lineWidth = focused ? 2.4 : 1.2
          gestureCtx.stroke()
        })
        gestureCtx.fillStyle = `rgba(${Math.round(centerHoldProgress * 24)}, ${Math.round(8 + centerHoldProgress * 54)}, ${Math.round(10 + centerHoldProgress * 46)}, 0.88)`
        gestureCtx.shadowColor = "rgba(164,255,216,0.28)"
        gestureCtx.shadowBlur = 18 + centerHoldProgress * 18
        gestureCtx.beginPath()
        gestureCtx.arc(centerX, centerY, innerRadius * 0.84, 0, Math.PI * 2)
        gestureCtx.fill()
        gestureCtx.shadowBlur = 0
        gestureCtx.strokeStyle = `rgba(164,255,216,${0.22 + centerHoldProgress * 0.42})`
        gestureCtx.lineWidth = 2
        gestureCtx.beginPath()
        gestureCtx.arc(centerX, centerY, innerRadius * 0.84, 0, Math.PI * 2)
        gestureCtx.stroke()
        gestureCtx.fillStyle = `rgba(255,255,255,${0.74 + centerHoldProgress * 0.22})`
        gestureCtx.font = "700 18px ui-monospace, 'JetBrains Mono', monospace"
        gestureCtx.textAlign = "center"
        gestureCtx.fillText(centerHoldProgress > 0 ? (currentLang === "cn" ? "长按关闭" : "Hold close") : "MENU", centerX, centerY + 6)
        gestureCtx.fillStyle = "rgba(255,255,255,0.88)"
        gestureCtx.font = "700 20px ui-monospace, 'JetBrains Mono', monospace"
        gestureCtx.textAlign = "center"
        PROJECTION_MENU_ITEMS.forEach((item) => {
          const focused = state.menuFocus === item.id
          const holdTone = focused ? state.menuHoldProgress : 0
          gestureCtx.fillStyle = focused
            ? `rgba(${Math.round(12 - holdTone * 8)}, ${Math.round(32 - holdTone * 18)}, ${Math.round(30 - holdTone * 12)}, ${0.88 + holdTone * 0.12})`
            : "rgba(255,255,255,0.88)"
          gestureCtx.fillText(
            item.shortLabel[currentLang],
            centerX + Math.cos(item.angle) * menuRadius * 0.68,
            centerY + Math.sin(item.angle) * menuRadius * 0.68 + 8,
          )
        })
        gestureCtx.textAlign = "left"
      }
      gestureCtx.restore()
    }
    drawProjectionGestureCanvas(0)
    const gestureTex = new THREE.CanvasTexture(gestureCanvas)
    gestureTex.anisotropy = 8
    gestureTex.needsUpdate = true
    const gestureMat = new THREE.MeshBasicMaterial({
      map: gestureTex,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      opacity: 1,
      blending: THREE.NormalBlending,
      toneMapped: false,
    })
    const projectionGesturePlaneWidth = 0.78
    const projectionGesturePlaneHeight = 0.52
    const gestureInteractionPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(projectionGesturePlaneWidth, projectionGesturePlaneHeight),
      gestureMat,
    )
    gestureInteractionPlane.rotation.x = -Math.PI / 2
    gestureInteractionPlane.rotation.z = Math.PI / 2
    gestureInteractionPlane.position.y = CONFIG.reach.floorY + 0.006
    gestureInteractionPlane.renderOrder = 7
    gestureInteractionPlane.visible = false
    scene.add(gestureInteractionPlane)
    const makeProjectionMarkerMaterial = (color: number, opacity: number) =>
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      })
    const makeProjectionLineMaterial = (color: number, opacity: number) =>
      new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        depthTest: false,
        toneMapped: false,
      })
    const makeProjectionRing = (
      innerRadius: number,
      outerRadius: number,
      color: number,
      opacity: number,
      thetaStart = 0,
      thetaLength = Math.PI * 2,
    ) =>
      new THREE.Mesh(
        new THREE.RingGeometry(innerRadius, outerRadius, 96, 1, thetaStart, thetaLength),
        makeProjectionMarkerMaterial(color, opacity),
      )
    const makeProjectionDisc = (radius: number, color: number, opacity: number) =>
      new THREE.Mesh(
        new THREE.CircleGeometry(radius, 96),
        makeProjectionMarkerMaterial(color, opacity),
      )
    const makeProjectionCross = (radius: number, gap: number, color: number, opacity: number) => {
      const points = [
        new THREE.Vector3(-radius, 0, 0),
        new THREE.Vector3(-gap, 0, 0),
        new THREE.Vector3(gap, 0, 0),
        new THREE.Vector3(radius, 0, 0),
        new THREE.Vector3(0, -radius, 0),
        new THREE.Vector3(0, -gap, 0),
        new THREE.Vector3(0, gap, 0),
        new THREE.Vector3(0, radius, 0),
      ]
      const geometry = new THREE.BufferGeometry().setFromPoints(points)
      return new THREE.LineSegments(geometry, makeProjectionLineMaterial(color, opacity))
    }
    const projectionMarkerGroup = new THREE.Group()
    projectionMarkerGroup.visible = false
    projectionMarkerGroup.renderOrder = 16
    gestureInteractionPlane.add(projectionMarkerGroup)

    const projectionBaseMarker = new THREE.Group()
    projectionBaseMarker.renderOrder = 12
    const projectionBaseGlow = makeProjectionDisc(0.22, 0x86ffe6, 0.3)
    const projectionBaseInner = makeProjectionRing(0.058, 0.064, 0xe9fff9, 0.8)
    const projectionBaseOuter = makeProjectionRing(0.142, 0.15, 0xe9fff9, 0.82)
    projectionBaseMarker.add(projectionBaseGlow, projectionBaseInner, projectionBaseOuter)
    ;[
      [-Math.PI * 0.92, Math.PI * 0.34],
      [-Math.PI * 0.42, Math.PI * 0.34],
      [Math.PI * 0.08, Math.PI * 0.34],
      [Math.PI * 0.58, Math.PI * 0.34],
    ].forEach(([start, length], index) => {
      const segment = makeProjectionRing(
        0.094,
        0.124,
        index % 2 === 0 ? 0xf2fffb : 0xbfffea,
        index % 2 === 0 ? 0.86 : 0.72,
        start,
        length,
      )
      segment.renderOrder = 12
      projectionBaseMarker.add(segment)
    })

    const projectionLandingMarker = new THREE.Group()
    projectionLandingMarker.renderOrder = 13
    const projectionLandingCore = makeProjectionDisc(0.014, 0xffffff, 0.98)
    const projectionLandingRing = makeProjectionRing(0.032, 0.038, 0xffffff, 0.9)
    const projectionLandingHalo = makeProjectionRing(0.054, 0.061, 0xa6ffe3, 0.96)
    projectionLandingMarker.add(projectionLandingCore, projectionLandingRing, projectionLandingHalo)

    const projectionTargetMarker = new THREE.Group()
    projectionTargetMarker.renderOrder = 13
    const projectionTargetGlow = makeProjectionDisc(0.03, 0xa6ffe3, 0.24)
    const projectionTargetRing = makeProjectionRing(0.017, 0.022, 0xa6ffe3, 0.96)
    const projectionTargetCenter = makeProjectionDisc(0.006, 0xebfff9, 0.98)
    const projectionTargetCross = makeProjectionCross(0.042, 0.014, 0xa6ffe3, 0.98)
    projectionTargetMarker.add(projectionTargetGlow, projectionTargetRing, projectionTargetCenter, projectionTargetCross)

    projectionMarkerGroup.add(projectionBaseMarker, projectionLandingMarker, projectionTargetMarker)
    projectionMarkerGroup.traverse((object) => {
      object.renderOrder = 16
    })
    projectionBaseMarker.traverse((object) => {
      object.renderOrder = 15
    })
    projectionLandingMarker.traverse((object) => {
      object.renderOrder = 17
    })
    projectionTargetMarker.traverse((object) => {
      object.renderOrder = 18
    })
    const createProjectionRobotVideo = (src: string) => {
      const video = document.createElement("video")
      video.src = src
      video.muted = true
      video.loop = true
      video.playsInline = true
      video.preload = "none"
      video.crossOrigin = "anonymous"
      const texture = new THREE.VideoTexture(video)
      texture.colorSpace = THREE.SRGBColorSpace
      texture.minFilter = THREE.LinearFilter
      texture.magFilter = THREE.LinearFilter
      texture.generateMipmaps = false
      return { video, texture }
    }
    const projectionRobotVideoAssets = {
      stay: createProjectionRobotVideo(PROJECTO_GESTURE_ROBOT_VIDEOS.stay),
      left: createProjectionRobotVideo(PROJECTO_GESTURE_ROBOT_VIDEOS.left),
      right: createProjectionRobotVideo(PROJECTO_GESTURE_ROBOT_VIDEOS.right),
    }
    const projectionRobotMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: projectionRobotVideoAssets.stay.texture },
        uOpacity: { value: 0 },
        uKeyLow: { value: 0.025 },
        uKeyHigh: { value: 0.18 },
        uBoost: { value: 1.08 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uOpacity;
        uniform float uKeyLow;
        uniform float uKeyHigh;
        uniform float uBoost;
        varying vec2 vUv;
        void main() {
          vec4 color = texture2D(uMap, vUv);
          float lum = max(max(color.r, color.g), color.b);
          float alpha = smoothstep(uKeyLow, uKeyHigh, lum) * uOpacity;
          vec3 boosted = color.rgb * uBoost + vec3(0.04, 0.07, 0.08) * alpha;
          gl_FragColor = vec4(boosted, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.NormalBlending,
      toneMapped: false,
    })
    const projectionRobotVideoPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.064, 0.112),
      projectionRobotMaterial,
    )
    projectionRobotVideoPlane.position.set(0, 0, 0.026)
    projectionRobotVideoPlane.renderOrder = 14
    projectionRobotVideoPlane.visible = false
    gestureInteractionPlane.add(projectionRobotVideoPlane)
    let projectionActiveRobotClip: ProjectionRobotClip = "stay"
    let projectionRobotPlaybackActive = false
    const setProjectionRobotClip = (clip: ProjectionRobotClip) => {
      if (projectionActiveRobotClip === clip) return
      projectionActiveRobotClip = clip
      projectionRobotMaterial.uniforms.uMap.value = projectionRobotVideoAssets[clip].texture
      Object.entries(projectionRobotVideoAssets).forEach(([key, asset]) => {
        if (key === clip) {
          asset.video.currentTime = 0
          asset.video.playbackRate = clip === "stay" ? 1 : 5.2
          asset.video.play().catch(() => undefined)
          projectionRobotPlaybackActive = true
        } else {
          asset.video.pause()
        }
      })
    }
    const setProjectionRobotPlaneFromState = () => {
      const state = projectionGestureState
      projectionRobotVideoPlane.position.set(
        (state.robotX - 0.5) * projectionGesturePlaneWidth,
        (0.5 - state.robotY) * projectionGesturePlaneHeight,
        0.026 + state.height * 0.004 + state.jump * 0.048,
      )
      projectionRobotVideoPlane.scale.setScalar(state.scale * (1 + state.height * 0.12 + state.jump * 0.22))
      projectionRobotVideoPlane.rotation.z = state.rotation
    }
    const setProjectionMaterialOpacity = (object: THREE.Object3D, opacity: number) => {
      object.traverse((child) => {
        const mesh = child as THREE.Mesh
        if (!mesh.material) return
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        materials.forEach((material) => {
          if ("opacity" in material) material.opacity = opacity
        })
      })
    }
    const setProjectionLineOpacity = (object: THREE.Object3D, opacity: number) => {
      object.traverse((child) => {
        const line = child as THREE.Line
        if (!line.material) return
        const materials = Array.isArray(line.material) ? line.material : [line.material]
        materials.forEach((material) => {
          if ("opacity" in material) material.opacity = opacity
        })
      })
    }
    const updateProjectionMarkerLayer = (time: number, visible: boolean) => {
      const state = projectionGestureState
      const targetDistance = Math.hypot(state.targetX - state.robotX, state.targetY - state.robotY)
      const mode = projectionGestureModeRef.current
      const targetActive =
        mode === "twoFingerMove" &&
        (projectionPointer.active || state.isMoving || targetDistance > 0.018)
      const showMarkerFeedback =
        visible &&
        (state.isMoving ||
          state.jump > 0.01 ||
          (projectionPointer.active && mode !== "tap"))
      const breathe = 0.5 + Math.sin(time * 3.2) * 0.5
      const pulse = Math.max(state.pulse, state.jump, targetActive ? breathe * 0.36 : 0)

      projectionMarkerGroup.visible = showMarkerFeedback
      projectionMarkerGroup.rotation.z = state.rotation
      projectionMarkerGroup.scale.setScalar(state.scale)

      projectionBaseMarker.position.set(
        (state.robotX - 0.5) * projectionGesturePlaneWidth,
        (0.5 - state.robotY) * projectionGesturePlaneHeight,
        0.034,
      )
      projectionLandingMarker.position.copy(projectionBaseMarker.position)
      projectionLandingMarker.position.z = 0.044
      projectionLandingMarker.scale.setScalar(1 + pulse * 0.58)
      setProjectionMaterialOpacity(projectionLandingMarker, 0.82 + pulse * 0.16)

      projectionTargetMarker.visible = showMarkerFeedback && targetActive
      projectionTargetMarker.position.set(
        (state.targetX - 0.5) * projectionGesturePlaneWidth,
        (0.5 - state.targetY) * projectionGesturePlaneHeight,
        0.048,
      )
      projectionTargetMarker.scale.setScalar(targetActive ? 1 + breathe * 0.2 : 0.88)
      setProjectionMaterialOpacity(projectionTargetMarker, targetActive ? 0.96 : 0.74)
      setProjectionLineOpacity(projectionTargetMarker, targetActive ? 0.98 : 0.82)

      projectionBaseGlow.scale.setScalar(1 + state.height * 0.16 + pulse * 0.08)
      setProjectionMaterialOpacity(projectionBaseGlow, 0.24 + state.height * 0.08)
    }
    const startProjectionRobotVideo = () => {
      setProjectionRobotClip(projectionGestureState.clip)
      if (!projectionRobotPlaybackActive) {
        projectionRobotVideoAssets[projectionGestureState.clip].video.play().catch(() => undefined)
        projectionRobotPlaybackActive = true
      }
    }
    resetProjectionGestureRef.current = () => {
      projectionGestureState.robotX = 0.5
      projectionGestureState.robotY = 0.5
      projectionGestureState.targetX = 0.66
      projectionGestureState.targetY = 0.42
      projectionGestureState.clip = "stay"
      projectionGestureState.started = false
      projectionGestureState.menuOpen = false
      projectionGestureState.scale = 1
      projectionGestureState.height = 0.32
      projectionGestureState.rotation = 0
      projectionGestureState.page = 1
      projectionGestureState.pulse = 1
      projectionGestureState.isMoving = false
      projectionGestureState.activePanel = null
      projectionGestureState.menuFocus = null
      projectionGestureState.menuOpenedAt = -Infinity
      projectionGestureState.menuHoldStartedAt = -Infinity
      projectionGestureState.menuHoldProgress = 0
      projectionGestureState.moveStartX = 0.5
      projectionGestureState.moveStartY = 0.5
      projectionGestureState.moveStartedAt = -Infinity
      projectionGestureState.jump = 0
      projectionPointer.active = false
      projectionPointer.hasDragged = false
      setProjectionGestureMode("tap")
      setProjectionRobotClip("stay")
      projectionNeedsRedraw = true
    }
    clearProjectionMenuRef.current = () => {
      projectionGestureState.menuOpen = false
      projectionGestureState.activePanel = null
      projectionGestureState.menuFocus = null
      projectionGestureState.menuOpenedAt = -Infinity
      projectionGestureState.menuHoldStartedAt = -Infinity
      projectionGestureState.menuHoldProgress = 0
      projectionNeedsRedraw = true
    }
    const getProjectionPointerHit = (
      event: Pick<PointerEvent | MouseEvent, "clientX" | "clientY">,
      allowContinue: boolean,
    ) => {
      const { insideCanvas } = updateMouseFromClient(event.clientX, event.clientY, allowContinue)
      if (!insideCanvas && !allowContinue) return null
      gestureInteractionPlane.updateMatrixWorld(true)
      raycaster.setFromCamera(mouseNDC, camera)
      const hit = raycaster.intersectObject(gestureInteractionPlane, false)[0]
      if (!hit?.uv) return null
      return {
        x: THREE.MathUtils.clamp(hit.uv.x, 0, 1),
        y: THREE.MathUtils.clamp(1 - hit.uv.y, 0, 1),
      }
    }
    const setProjectionTarget = (x: number, y: number) => {
      const previousX = projectionGestureState.robotX
      const now = performance.now() / 1000
      projectionGestureState.moveStartX = projectionGestureState.robotX
      projectionGestureState.moveStartY = projectionGestureState.robotY
      projectionGestureState.moveStartedAt = now
      projectionGestureState.targetX = THREE.MathUtils.clamp(x, 0.16, 0.84)
      projectionGestureState.targetY = THREE.MathUtils.clamp(y, 0.18, 0.82)
      projectionGestureState.clip = projectionGestureState.targetX < previousX ? "left" : "right"
      projectionGestureState.isMoving = true
      projectionGestureState.started = true
      projectionGestureState.jump = 1
      projectionGestureState.pulse = 1
      setProjectionRobotClip(projectionGestureState.clip)
      projectionNeedsRedraw = true
    }
    const applyProjectionGesture = (finalize: boolean) => {
      const state = projectionGestureState
      const pointer = projectionPointer
      const mode = projectionGestureModeRef.current
      const dx = pointer.x - pointer.startX
      const dy = pointer.y - pointer.startY
      pointer.hasDragged = pointer.hasDragged || Math.hypot(dx, dy) > 0.035
      if (mode === "tap") {
        const now = performance.now() / 1000
        if (state.menuOpen) {
          const heldOnMenuCenter =
            pointer.active &&
            pointer.startedAt > state.menuOpenedAt + 0.02 &&
            isProjectionPointerOnMenuCenter(pointer.startX, pointer.startY)
          if (heldOnMenuCenter) {
            state.menuFocus = null
            state.menuHoldStartedAt = -Infinity
            state.menuHoldProgress = 0
            if (now - pointer.startedAt >= PROJECTION_MENU_HOLD_SECONDS) {
              state.menuOpen = false
              state.activePanel = null
              state.menuOpenedAt = -Infinity
              pointer.active = false
              state.pulse = 1
            }
            projectionNeedsRedraw = true
            return
          }
          const focused = pointer.active ? getProjectionMenuItemAt(pointer.x, pointer.y) : state.menuFocus
          if (pointer.active && focused) {
            if (state.menuFocus !== focused) {
              state.menuFocus = focused
              state.menuHoldStartedAt = now
              state.menuHoldProgress = 0
            } else {
              state.menuHoldProgress = THREE.MathUtils.clamp(
                (now - state.menuHoldStartedAt) / PROJECTION_MENU_HOLD_SECONDS,
                0,
                1,
              )
            }
            if (state.menuHoldProgress >= 1) {
              state.activePanel = focused
              state.menuOpen = false
              state.menuFocus = null
              state.menuOpenedAt = -Infinity
              state.menuHoldStartedAt = -Infinity
              state.menuHoldProgress = 0
              state.pulse = 1
            }
          } else {
            state.menuFocus = null
            state.menuHoldStartedAt = -Infinity
            state.menuHoldProgress = 0
          }
        } else if (finalize) {
          state.started = true
          state.pulse = 1
        } else {
          const heldForMenu = pointer.active && isProjectionPointerOnRobot(pointer.startX, pointer.startY)
            ? now - pointer.startedAt >= PROJECTION_MENU_HOLD_SECONDS
            : false
          if (heldForMenu) {
            state.started = true
            state.activePanel = null
            state.menuOpen = true
            state.menuFocus = null
            state.menuOpenedAt = now
            state.menuHoldStartedAt = -Infinity
            state.menuHoldProgress = 0
            state.pulse = 1
          }
        }
        if (!pointer.active && !state.menuOpen) {
          state.menuFocus = null
          state.menuHoldStartedAt = -Infinity
          state.menuHoldProgress = 0
        }
        if (finalize && state.menuOpen && !getProjectionMenuItemAt(pointer.x, pointer.y)) {
          state.menuFocus = null
          state.menuHoldStartedAt = -Infinity
          state.menuHoldProgress = 0
        }
        if (finalize && !state.menuOpen) {
          state.pulse = 1
        }
      } else if (mode === "twoFingerMove") {
        if (finalize || pointer.hasDragged) setProjectionTarget(pointer.x, pointer.y)
      } else if (mode === "pinchZoom") {
        state.scale = THREE.MathUtils.clamp(pointer.startScale + (dx - dy) * 1.8, 0.72, 1.5)
        state.pulse = Math.max(state.pulse, 0.35)
      } else if (mode === "lift") {
        const liftDelta = finalize && Math.abs(dy) < 0.03 ? 0.08 : -dy * 1.35
        state.height = THREE.MathUtils.clamp(pointer.startHeight + liftDelta, 0.05, 1)
        state.pulse = Math.max(state.pulse, 0.35)
      } else if (mode === "lower") {
        const lowerDelta = finalize && Math.abs(dy) < 0.03 ? -0.08 : -dy * 1.35
        state.height = THREE.MathUtils.clamp(pointer.startHeight + lowerDelta, 0.05, 1)
        state.pulse = Math.max(state.pulse, 0.35)
      } else if (mode === "clawRotate") {
        state.rotation = THREE.MathUtils.euclideanModulo(
          pointer.startRotation + dx * Math.PI * 1.6 + Math.PI,
          Math.PI * 2,
        ) - Math.PI
        state.pulse = Math.max(state.pulse, 0.35)
      } else if (mode === "swipeLeft" && finalize) {
        state.page = Math.max(1, state.page - 1)
        state.pulse = 1
      } else if (mode === "swipeRight" && finalize) {
        state.page = Math.min(3, state.page + 1)
        state.pulse = 1
      }
      projectionNeedsRedraw = true
    }
    const updateProjectionPointerFromEvent = (
      event: Pick<PointerEvent | MouseEvent, "clientX" | "clientY">,
      active: boolean,
    ) => {
      if (interactionModeRef.current !== "projection") return false
      const hit = getProjectionPointerHit(event, projectionPointer.active)
      if (!hit) return false
      const now = performance.now() / 1000
      if (active && !projectionPointer.active) {
        projectionPointer.startX = hit.x
        projectionPointer.startY = hit.y
        projectionPointer.hasDragged = false
        projectionPointer.startScale = projectionGestureState.scale
        projectionPointer.startHeight = projectionGestureState.height
        projectionPointer.startRotation = projectionGestureState.rotation
        projectionPointer.startedAt = now
      }
      projectionPointer.active = active
      projectionPointer.x = hit.x
      projectionPointer.y = hit.y
      projectionPointer.lastAt = now
      if (active) applyProjectionGesture(false)
      return true
    }
    const onProjectionPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return
      if (interactionModeRef.current !== "projection") return
      if (!updateProjectionPointerFromEvent(event, true)) return
      handPointerDown = true
      renderer.domElement.setPointerCapture?.(event.pointerId)
      event.preventDefault()
    }
    const onProjectionPointerMove = (event: PointerEvent) => {
      if (interactionModeRef.current !== "projection") return
      if (!projectionPointer.active) return
      updateProjectionPointerFromEvent(event, true)
      event.preventDefault()
    }
    const onProjectionPointerUp = (event: PointerEvent) => {
      if (!projectionPointer.active) return
      updateProjectionPointerFromEvent(event, false)
      applyProjectionGesture(true)
      projectionPointer.active = false
      handPointerDown = false
      if (renderer.domElement.hasPointerCapture?.(event.pointerId)) {
        renderer.domElement.releasePointerCapture?.(event.pointerId)
      }
      event.preventDefault()
    }
    const onProjectionPointerCancel = (event: PointerEvent) => {
      projectionPointer.active = false
      if (renderer.domElement.hasPointerCapture?.(event.pointerId)) {
        renderer.domElement.releasePointerCapture?.(event.pointerId)
      }
    }
    const onProjectionMouseDown = (event: MouseEvent) => {
      if (event.button !== 0) return
      if (interactionModeRef.current !== "projection") return
      if (projectionPointer.active) return
      if (!updateProjectionPointerFromEvent(event, true)) return
      handPointerDown = true
      event.preventDefault()
    }
    const onProjectionMouseMove = (event: MouseEvent) => {
      if (interactionModeRef.current !== "projection") return
      if (!projectionPointer.active) return
      updateProjectionPointerFromEvent(event, true)
      event.preventDefault()
    }
    const onProjectionMouseUp = (event: MouseEvent) => {
      if (!projectionPointer.active) return
      updateProjectionPointerFromEvent(event, false)
      applyProjectionGesture(true)
      projectionPointer.active = false
      handPointerDown = false
      event.preventDefault()
    }
    renderer.domElement.addEventListener("pointerdown", onProjectionPointerDown)
    renderer.domElement.addEventListener("pointermove", onProjectionPointerMove)
    window.addEventListener("pointerup", onProjectionPointerUp)
    window.addEventListener("pointercancel", onProjectionPointerCancel)
    renderer.domElement.addEventListener("mousedown", onProjectionMouseDown)
    window.addEventListener("mousemove", onProjectionMouseMove)
    window.addEventListener("mouseup", onProjectionMouseUp)

    const handActor = createProjectoHandActor()
    handPoseActorRef.current = handActor
    handActor.setPoseOverrides(handPoseOverridesRef.current)
    handActor.group.renderOrder = 18
    scene.add(handActor.group)
    loader.load(
      PROJECTO_HAND_MODEL_PATH,
      (gltf) => {
        if (disposed) return disposeSceneResources(gltf.scene)
        handActor.setModel(gltf.scene)
        setHandPoseActorVersion((version) => version + 1)
      },
      undefined,
      (error) => {
        if (!disposed) console.warn("Unable to load ProjecTo hand model", error)
      },
    )
    const handTargetPosition = new THREE.Vector3()
    const handTargetNormal = new THREE.Vector3()
    const handTargetBack = new THREE.Vector3()
    const handTargetPalmNormal = new THREE.Vector3()
    const handXAxis = new THREE.Vector3()
    const handYAxis = new THREE.Vector3()
    const handZAxis = new THREE.Vector3()
    const handBasis = new THREE.Matrix4()
    const handTargetQuaternion = new THREE.Quaternion()
    const handFlatPalmQuaternion = new THREE.Quaternion()
    const handFlatTwistQuaternion = new THREE.Quaternion()
    const handFlatFingerDirection = new THREE.Vector3()
    const handFlatDesiredFingerDirection = new THREE.Vector3()
    const handFlatPalmTarget = new THREE.Vector3()
    const handLocalFingerDirection = new THREE.Vector3(...PROJECTO_HAND_LOCAL_FINGER_DIRECTION).normalize()
    const handLocalPalmNormal = new THREE.Vector3(...PROJECTO_HAND_LOCAL_PALM_NORMAL).normalize()
    const handCurrentScale = new THREE.Vector3(1, 1, 1)
    const handTargetScale = new THREE.Vector3(1, 1, 1)
    const handFallbackNormal = new THREE.Vector3(0, 1, 0)
    const handCameraRight = new THREE.Vector3()
    const handCameraUp = new THREE.Vector3()
    const projectionHandCachedPoint = new THREE.Vector3()
    const projectionHandFallbackPoint = new THREE.Vector3()
    const projectionHandPoint = new THREE.Vector3()
    let projectionHandCachedPointReady = false
    let handVisibility = 0
    let handPoseInitialized = false

    const setHandActorPose = (
      point: THREE.Vector3,
      normal: THREE.Vector3,
      back: THREE.Vector3,
      pressed: boolean,
      scale: number,
      dt: number,
      contactOffsetOverride?: number,
      orientation: ProjectoHandOrientationMode = "point",
      palmNormalOverride?: THREE.Vector3,
    ) => {
      handZAxis.copy(normal)
      if (handZAxis.lengthSq() < 1e-6) handZAxis.copy(handFallbackNormal)
      handZAxis.normalize()
      handTargetBack.copy(back).projectOnPlane(handZAxis)
      if (handTargetBack.lengthSq() < 1e-6) handTargetBack.set(1, 0, 0).projectOnPlane(handZAxis)
      handTargetBack.normalize()
      if (orientation !== "point") {
        if (orientation === "palmDown") {
          handFlatPalmTarget.copy(handZAxis).multiplyScalar(-1)
        } else if (orientation === "palmLeft" && palmNormalOverride) {
          handFlatPalmTarget.copy(palmNormalOverride)
          if (handFlatPalmTarget.lengthSq() < 1e-6) handFlatPalmTarget.set(-1, 0, 0)
          handFlatPalmTarget.normalize()
        } else {
          handFlatPalmTarget.copy(handZAxis)
        }
        handFlatPalmQuaternion.setFromUnitVectors(handLocalPalmNormal, handFlatPalmTarget)
        handFlatFingerDirection
          .copy(handLocalFingerDirection)
          .applyQuaternion(handFlatPalmQuaternion)
          .projectOnPlane(handFlatPalmTarget)
        if (handFlatFingerDirection.lengthSq() < 1e-6) {
          handFlatFingerDirection.copy(handTargetBack)
        } else {
          handFlatFingerDirection.normalize()
        }
        handFlatDesiredFingerDirection.copy(handTargetBack).projectOnPlane(handFlatPalmTarget)
        if (handFlatDesiredFingerDirection.lengthSq() < 1e-6) {
          handFlatDesiredFingerDirection.copy(handFlatFingerDirection)
        } else {
          handFlatDesiredFingerDirection.normalize()
        }
        handFlatTwistQuaternion.setFromUnitVectors(handFlatFingerDirection, handFlatDesiredFingerDirection)
        handTargetQuaternion.copy(handFlatTwistQuaternion).multiply(handFlatPalmQuaternion)
      } else {
        handYAxis.copy(handTargetBack).multiplyScalar(-1).normalize()
        handXAxis.crossVectors(handYAxis, handZAxis).normalize()
        handYAxis.crossVectors(handZAxis, handXAxis).normalize()
        handBasis.makeBasis(handXAxis, handYAxis, handZAxis)
        handTargetQuaternion.setFromRotationMatrix(handBasis)
      }

      const contactOffset = contactOffsetOverride ?? (pressed ? 0.004 : 0.02)
      handTargetPosition.copy(point).addScaledVector(handZAxis, contactOffset)
      handTargetScale.setScalar(scale)
      if (!handPoseInitialized) {
        handActor.group.position.copy(handTargetPosition)
        handActor.group.quaternion.copy(handTargetQuaternion)
        handActor.group.scale.copy(handTargetScale)
        handPoseInitialized = true
      } else {
        const positionEase = Math.min(1, dt * 22)
        const rotationEase = Math.min(1, dt * 18)
        handActor.group.position.lerp(handTargetPosition, positionEase)
        handActor.group.quaternion.slerp(handTargetQuaternion, rotationEase)
        handCurrentScale.copy(handActor.group.scale).lerp(handTargetScale, positionEase)
        handActor.group.scale.copy(handCurrentScale)
      }
      handActor.setPressed(pressed)
    }

    // Pyramid edge directions (apex-relative, at beam z=1 plane).
    const _cornerLocals: Array<[number, number, number]> = [
      [-BEAM_BASE_W / 2, -BEAM_BASE_H / 2, 1],
      [ BEAM_BASE_W / 2, -BEAM_BASE_H / 2, 1],
      [ BEAM_BASE_W / 2,  BEAM_BASE_H / 2, 1],
      [-BEAM_BASE_W / 2,  BEAM_BASE_H / 2, 1],
    ]
    const _beamXAxis = new THREE.Vector3()
    const _beamYAxis = new THREE.Vector3()
    const _beamZAxis = new THREE.Vector3()
    const _cornerDir = new THREE.Vector3()

    const _beamOrigin = new THREE.Vector3()
    const _beamDir = new THREE.Vector3()
    const _beamQuat = new THREE.Quaternion()

    loadArm().then((root) => {
      if (disposed) return disposeSceneResources(root)
      modelRoot = root
      modelRoot.traverse((node) => {
        const mesh = node as THREE.Mesh
        if (mesh.isMesh) {
          tuneRobotArmMesh(mesh, "status")
          mesh.castShadow = true
          mesh.receiveShadow = true
        }
        if (node.name) namedNodes[node.name] = node
      })
      robotArmBodyMaterials.clear()
      modelRoot.traverse((node) => {
        const mesh = node as THREE.Mesh
        if (mesh.isMesh) rememberRobotArmBodyMaterials(mesh)
      })
      stepHeadScreenDisplays.length = 0
      modelRoot.traverse((node) => {
        const display = node.userData.projectoHeadScreenDisplay as RobotArmHeadScreenDisplay | undefined
        if (display) stepHeadScreenDisplays.push(display)
      })
      scene.add(modelRoot)

      const headNode = namedNodes[CONFIG.endEffector]
      if (headNode) headNode.add(beamRig)

      // Sample rest pose for joint_1 yaw calibration BEFORE first IK runs.
      calibrateJoint1()
    }, () => {
      if (!disposed) setWebglFailed(true)
    })

    // ── Click → "peck + beam pulse" ───────────────────────
    const _clickPlaneHit = new THREE.Vector3()
    const onCanvasClick = (e: MouseEvent) => {
      const mode = interactionModeRef.current
      if (mode === "screen" || mode === "projection") return
      if (!targetPlane) return
      const rect = renderer.domElement.getBoundingClientRect()
      const u = ((e.clientX - rect.left) / rect.width) * 2 - 1
      const v = -(((e.clientY - rect.top) / rect.height) * 2 - 1)
      raycaster.setFromCamera(new THREE.Vector2(u, v), camera)
      if (!raycaster.ray.intersectPlane(targetPlane, _clickPlaneHit)) return

      // Snap desired target to click point and inject velocity along the
      // direction of travel — spring will overshoot a bit then settle (a "peck").
      const dir = _clickPlaneHit.clone().sub(springPos).normalize()
      springVel.add(dir.multiplyScalar(CONFIG.click.impulseSpeed))
      // Force exit from idle so the peck reads instantly
      lastMouseMove = performance.now() / 1000
      beamPulseTime = 0
    }
    renderer.domElement.addEventListener("click", onCanvasClick)

    startBeamRef.current = () => {
      beamPulseTime = 0
    }

    // ── Pose animation (snapshot + ease) ──────────────────
    // Click → poseActive=true, capture current angles, ease to target over
    // transitionSeconds, hold for holdSeconds, then deactivate. While
    // poseActive, IK is bypassed entirely. After release, IK resumes from
    // wherever the pose left things; the per-joint maxAngVel clamp smooths
    // the handoff back to whatever the spring target wants.
    let poseActive = false
    let posePinned = false
    let posePhase: "transition" | "hold" = "transition"
    let posePhaseTime = 0
    const poseStart: Record<string, number> = {}
    const poseTargetAngles: Record<string, number> = {}
    const headEulerStart: [number, number, number] = [0, 0, 0]
    const headEulerTarget: [number, number, number] = [0, 0, 0]

    function easeInOutCubic(t: number) {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
    }

    triggerPoseRef.current = (name, pin = false) => {
      const pose = CONFIG.poses[name]
      if (!pose) return
      poseActive = true
      posePinned = pin
      posePhase = "transition"
      posePhaseTime = 0
      for (const cfg of CONFIG.chain) {
        const j = namedNodes[cfg.name]
        if (!j) continue
        const cur = (j.rotation as unknown as Record<string, number>)[cfg.axis]
        poseStart[cfg.name] = cur
        poseTargetAngles[cfg.name] = pose.joints[cfg.name] ?? cur
      }
      const head = namedNodes[CONFIG.endEffector]
      if (head) {
        headEulerStart[0] = head.rotation.x
        headEulerStart[1] = head.rotation.y
        headEulerStart[2] = head.rotation.z
        const tgt = pose.headEuler ?? [0, 0, 0]
        headEulerTarget[0] = tgt[0]
        headEulerTarget[1] = tgt[1]
        headEulerTarget[2] = tgt[2]
      }
    }
    function updatePose(dt: number) {
      if (!poseActive) return
      posePhaseTime += dt
      if (posePhase === "transition") {
        const t = Math.min(1, posePhaseTime / CONFIG.poseAnim.transitionSeconds)
        const e = easeInOutCubic(t)
        for (const cfg of CONFIG.chain) {
          const j = namedNodes[cfg.name]
          if (!j) continue
          const a = poseStart[cfg.name] ?? 0
          const b = poseTargetAngles[cfg.name] ?? 0
          ;(j.rotation as unknown as Record<string, number>)[cfg.axis] = a + (b - a) * e
        }
        const head = namedNodes[CONFIG.endEffector]
        if (head) {
          head.rotation.x = headEulerStart[0] + (headEulerTarget[0] - headEulerStart[0]) * e
          head.rotation.y = headEulerStart[1] + (headEulerTarget[1] - headEulerStart[1]) * e
          head.rotation.z = headEulerStart[2] + (headEulerTarget[2] - headEulerStart[2]) * e
        }
        if (t >= 1) {
          posePhase = "hold"
          posePhaseTime = 0
        }
      } else {
        // hold — keep at target angles. When pinned (lock-mode pose), never
        // release: arm stays at target until the user picks another mode.
        if (!posePinned && posePhaseTime >= CONFIG.poseAnim.holdSeconds) {
          poseActive = false
        }
      }
    }

    releasePoseRef.current = () => {
      poseActive = false
      posePinned = false
    }

    // ── IK helpers ────────────────────────────────────────
    const _v1 = new THREE.Vector3()
    const _v2 = new THREE.Vector3()
    const _v3 = new THREE.Vector3()
    const _q = new THREE.Quaternion()
    const _localAxis = new THREE.Vector3()
    const _worldAxis = new THREE.Vector3()
    const basePos = new THREE.Vector3()

    function constrainTarget(p: THREE.Vector3, vel?: THREE.Vector3) {
      if (!CONFIG.reach.enabled) return
      const baseNode = namedNodes[CONFIG.chain[0].name]
      if (baseNode) baseNode.getWorldPosition(basePos)
      // Whichever floor is higher wins: ground floor (with margin) OR the
      // shoulder floor (joint_2 height). The shoulder floor prevents the IK
      // target from going inside the base cylinder vertically.
      const floorLimit = Math.max(
        CONFIG.reach.floorY + CONFIG.reach.floorMargin,
        armFloorY,
      )
      if (p.y < floorLimit) p.y = floorLimit

      // XZ cylinder exclusion around base axis (prevents target from entering
      // the base footprint). Hard push outward + radial velocity zeroing so the
      // spring doesn't keep ramming the wall.
      let dxBase = p.x - basePos.x
      let dzBase = p.z - basePos.z
      const distXZ = Math.sqrt(dxBase * dxBase + dzBase * dzBase)
      const clear = CONFIG.reach.baseClearXZ
      if (distXZ < clear) {
        if (distXZ > 1e-4) {
          const k = clear / distXZ
          dxBase *= k
          dzBase *= k
        } else {
          // Target is exactly on base axis — push along rest forward direction.
          dxBase = restForwardXZ.x * clear
          dzBase = restForwardXZ.z * clear
        }
        p.x = basePos.x + dxBase
        p.z = basePos.z + dzBase
        if (vel) {
          // Zero out the inward radial velocity component so the spring stops
          // trying to push back through the cylinder wall.
          const nx = dxBase / clear
          const nz = dzBase / clear
          const radial = vel.x * nx + vel.z * nz
          if (radial < 0) {
            vel.x -= radial * nx
            vel.z -= radial * nz
          }
        }
      }

      // 3D maxRadius / softMinRadius (handles "too far" + smooth near-base)
      const offset = p.clone().sub(basePos)
      const dist = offset.length()
      if (dist > CONFIG.reach.maxRadius) {
        offset.setLength(CONFIG.reach.maxRadius)
        p.copy(basePos).add(offset)
      } else if (dist < CONFIG.reach.softMinRadius && dist > 1e-4) {
        const push = (CONFIG.reach.softMinRadius - dist) * CONFIG.reach.softMinStrength
        offset.setLength(dist + push)
        p.copy(basePos).add(offset)
      }
      if (p.y < floorLimit) p.y = floorLimit
    }

    // Critically-damped spring step (semi-implicit Euler — stable for any dt).
    function springStep(dt: number) {
      const omega = CONFIG.spring.omega
      const f = 1 + 2 * omega * dt
      const oo = omega * omega
      const oodt = oo * dt
      const oodtdt = oodt * dt
      const det = f + oodtdt
      // For each axis: vNew = (v + oodt*(target - x)) / det; xNew = x + vNew*dt
      const vx = (springVel.x + oodt * (desiredTarget.x - springPos.x)) / det
      const vy = (springVel.y + oodt * (desiredTarget.y - springPos.y)) / det
      const vz = (springVel.z + oodt * (desiredTarget.z - springPos.z)) / det
      springVel.set(vx, vy, vz)
      springPos.x += vx * dt
      springPos.y += vy * dt
      springPos.z += vz * dt
    }

    // ── Idle pose cycle ──
    // While idle (mouse out of canvas for > enterDelaySeconds), we cycle
    // through the named poses in CONFIG.idle.cycle. Each pose runs through the
    // normal triggerPose path (transition + hold), so the visuals are identical
    // to a manual click. Mouse re-entering the canvas aborts the current idle
    // pose (poseActive cleared) and IK takes over via the velocity clamp.
    let idlePoseIndex = 0
    let idleIsRunning = false // true while a pose-cycle pose is active
    let idleNextPoseAt = 0 // earliest `now` we may trigger the next idle pose
    let wasInIdle = false // tracks idle state across frames for exit re-seed

    function updateDesiredTarget() {
      // Always read latest mouse projection if available
      if (targetPlane && mouseInCanvas) {
        raycaster.setFromCamera(mouseNDC, camera)
        raycaster.ray.intersectPlane(targetPlane, rawTarget)
      }
      if (mouseInCanvas) {
        desiredTarget.copy(rawTarget)
      } else {
        // Freeze the spring target where the arm currently is — IK is
        // overridden by the pose system during idle anyway, but this keeps the
        // spring quiet so when the user returns, handoff starts from rest.
        desiredTarget.copy(springPos)
      }
      constrainTarget(desiredTarget)
    }

    // CCD IK — full step per iteration (no per-iter damping). Per-joint
    // angular velocity clamp is applied OUTSIDE this function.
    // joint_1 (base yaw) is decoupled from CCD — driven analytically.
    // Calibration: on the first frame after model loads we sample the model's
    // *actual* rest forward direction (head minus base, projected to XZ) and
    // joint_1's rest angle. Every subsequent frame we compute the signed angle
    // from rest-forward to target-direction and add it to the rest angle. This
    // works regardless of which axis the GLB's "forward" happens to be on.
    let joint1Calibrated = false
    let joint1RestAngle = 0
    // Dynamic floor sampled from joint_2's world Y. Prevents the IK target from
    // dropping into the base cylinder (which would cause the arm to clip through
    // its own body trying to reach an unreachable point).
    let armFloorY = -Infinity
    // Positive = floor sits ABOVE joint_2 by this much. Needs to be ≥ half the
    // head's height so the head body never dips into the base top. Tune up if
    // you see clipping from above; tune down if reach feels too restricted.
    const ARM_FLOOR_OFFSET_ABOVE_JOINT2 = 0.06
    const restForwardXZ = new THREE.Vector3(0, 0, -1)
    const _targetXZ = new THREE.Vector3()
    const _headWorld = new THREE.Vector3()
    const _joint2World = new THREE.Vector3()

    function calibrateJoint1() {
      const baseCfg = CONFIG.chain[0]
      const baseNode = namedNodes[baseCfg.name]
      const headNode = namedNodes[CONFIG.endEffector]
      if (!baseNode || !headNode || !modelRoot) return
      modelRoot.updateMatrixWorld(true)
      baseNode.getWorldPosition(basePos)
      headNode.getWorldPosition(_headWorld)
      restForwardXZ.set(_headWorld.x - basePos.x, 0, _headWorld.z - basePos.z)
      if (restForwardXZ.lengthSq() < 1e-6) restForwardXZ.set(0, 0, -1)
      else restForwardXZ.normalize()
      joint1RestAngle = (baseNode.rotation as unknown as Record<string, number>)[baseCfg.axis]

      // Sample joint_2 (shoulder) world Y as the lower bound for IK targets.
      // joint_2's Y position is invariant under joint_1's yaw rotation, so this
      // value is stable for the whole session.
      const joint2Node = namedNodes[CONFIG.chain[1].name]
      if (joint2Node) {
        joint2Node.getWorldPosition(_joint2World)
        armFloorY = _joint2World.y + ARM_FLOOR_OFFSET_ABOVE_JOINT2
      }

      joint1Calibrated = true
    }

    function driveJoint1Yaw() {
      if (!joint1Calibrated) return
      const baseCfg = CONFIG.chain[0]
      const baseNode = namedNodes[baseCfg.name]
      if (!baseNode || !modelRoot) return
      modelRoot.updateMatrixWorld(true)
      baseNode.getWorldPosition(basePos)
      _targetXZ.set(springPos.x - basePos.x, 0, springPos.z - basePos.z)
      if (_targetXZ.lengthSq() < 1e-6) return
      _targetXZ.normalize()
      // Signed angle from restForwardXZ to _targetXZ around world +Y.
      // dot = cos(θ); cross.y = sin(θ) (because both vectors lie in XZ)
      const dot = restForwardXZ.x * _targetXZ.x + restForwardXZ.z * _targetXZ.z
      const crossY = restForwardXZ.z * _targetXZ.x - restForwardXZ.x * _targetXZ.z
      const offset = Math.atan2(crossY, dot)
      let desired = joint1RestAngle + offset
      desired = THREE.MathUtils.clamp(desired, baseCfg.min, baseCfg.max)
      ;(baseNode.rotation as unknown as Record<string, number>)[baseCfg.axis] = desired
    }

    function solveIKRaw() {
      const endNode = namedNodes[CONFIG.endEffector]
      if (!endNode || !modelRoot) return
      for (let iter = 0; iter < CONFIG.ik.iterations; iter++) {
        // Skip joint_1 — it's driven analytically before this runs.
        for (let i = CONFIG.chain.length - 1; i >= 1; i--) {
          const cfg = CONFIG.chain[i]
          const joint = namedNodes[cfg.name]
          if (!joint) continue
          modelRoot.updateMatrixWorld(true)
          endNode.getWorldPosition(_v1)
          joint.getWorldPosition(_v2)
          const toEnd = _v1.sub(_v2)
          const toTarget = _v3.copy(springPos).sub(joint.getWorldPosition(new THREE.Vector3()))
          _localAxis.set(0, 0, 0)
          _localAxis[cfg.axis] = 1
          _worldAxis.copy(_localAxis)
          if (joint.parent) {
            joint.parent.getWorldQuaternion(_q)
            _worldAxis.applyQuaternion(_q)
          }
          const projEnd = toEnd.clone().projectOnPlane(_worldAxis).normalize()
          const projTarget = toTarget.clone().projectOnPlane(_worldAxis).normalize()
          if (projEnd.lengthSq() < 1e-6 || projTarget.lengthSq() < 1e-6) continue
          let angle = Math.acos(THREE.MathUtils.clamp(projEnd.dot(projTarget), -1, 1))
          const cross = new THREE.Vector3().crossVectors(projEnd, projTarget)
          if (cross.dot(_worldAxis) < 0) angle = -angle
          const rot = joint.rotation as unknown as Record<string, number>
          let newAngle = rot[cfg.axis] + angle
          newAngle = THREE.MathUtils.clamp(newAngle, cfg.min, cfg.max)
          rot[cfg.axis] = newAngle
        }
      }
    }

    // ── Resize ────────────────────────────────────────────
    const onResize = () => {
      if (!mount) return
      const w = mount.clientWidth
      const h = mount.clientHeight
      if (w === 0 || h === 0) return
      camera.aspect = w / h
      camera.zoom = Math.min(1, camera.aspect / 0.55)
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
      rebuildTargetPlane()
    }
    const ro = new ResizeObserver(onResize)
    ro.observe(mount)

    let lastFrameTime = performance.now() / 1000

    const tick = () => {
      const now = performance.now() / 1000
      const dt = Math.min(0.05, now - lastFrameTime)
      lastFrameTime = now
      const currentInteractionMode = interactionModeRef.current
      setRobotArmBodyHiddenForProjection(currentInteractionMode === "projection")
      if (currentInteractionMode !== "screen") {
        screenPointerDown = false
        screenTouch.active = false
        screenTouch.visible = false
      } else if (!screenTouch.active && screenTouch.visible && now - screenTouchLastAt > 0.75) {
        screenTouch.visible = false
      }
      if (currentInteractionMode !== "screen" && currentInteractionMode !== "projection") {
        handPointerDown = false
      }
      projectionFocusReady = false

      if (modelRoot) {
        // ── Idle pose-cycle scheduler ──
        // Mouse out for > enterDelaySeconds and no pose currently animating →
        // trigger the next pose in the cycle. Mouse re-entering aborts a
        // running idle pose so IK can take back over immediately.
        const idleElapsed = now - lastMouseMove
        // Idle cycle only runs in Free mode — locked poses stay put.
        const inIdle =
          lockedModeRef.current === "free" &&
          !mouseInCanvas &&
          idleElapsed > CONFIG.idle.enterDelaySeconds

        // Mouse return aborts a running idle pose.
        if (!inIdle && idleIsRunning && poseActive) {
          poseActive = false
          idleIsRunning = false
        } else if (!inIdle && !poseActive) {
          idleIsRunning = false
        }

        // Idle exit re-seed: when leaving idle, snap the spring (and the
        // raw/desired targets) to the arm's CURRENT end-effector position.
        // Without this, the spring is still frozen near the last mouse
        // position (or wherever it was when the user left), and IK yanks the
        // joints back toward it on the first active frame — visible as a
        // "lurch toward the mouse" before the arm starts following.
        if (wasInIdle && !inIdle) {
          const head = namedNodes[CONFIG.endEffector]
          if (head) {
            modelRoot.updateMatrixWorld(true)
            head.getWorldPosition(springPos)
            springVel.set(0, 0, 0)
            desiredTarget.copy(springPos)
            rawTarget.copy(springPos)
          }
        }
        wasInIdle = inIdle

        // Trigger the next idle pose if it's time.
        if (inIdle && !poseActive && now >= idleNextPoseAt) {
          const name = CONFIG.idle.cycle[idlePoseIndex % CONFIG.idle.cycle.length]
          idlePoseIndex = (idlePoseIndex + 1) % CONFIG.idle.cycle.length
          triggerPoseRef.current?.(name as keyof typeof CONFIG.poses)
          idleIsRunning = true
        }

        if (poseActive) {
          // Pose animation owns the joints — IK is bypassed entirely.
          updatePose(dt)
          // Don't run spring/IK during a pose. The spring stays where it is;
          // it'll be re-seeded on idle exit (above) so handoff is clean.
          if (!poseActive && idleIsRunning) {
            // An idle pose just finished naturally — schedule the next one.
            idleNextPoseAt = now + CONFIG.idle.poseGapSeconds
            idleIsRunning = false
          }
        } else if (inIdle) {
          // Holding between idle poses — joints stay put, no IK.
        } else {
          // 1) Spring target chase
          updateDesiredTarget()
          springStep(dt)
          constrainTarget(springPos, springVel)

          // 2) Save current joint angles, run IK, then clamp Δ per joint by maxAngVel
          const prevAngles: number[] = []
          for (const cfg of CONFIG.chain) {
            const j = namedNodes[cfg.name]
            if (!j) {
              prevAngles.push(0)
              continue
            }
            prevAngles.push((j.rotation as unknown as Record<string, number>)[cfg.axis])
          }
          // Compute joint_1 yaw FIRST. driveJoint1Yaw writes the *unclamped*
          // desired angle into joint_1.rotation; we measure how far it had to
          // jump from prev to scale downstream IK speed (smoothstep ramp).
          driveJoint1Yaw()
          const baseCfg = CONFIG.chain[0]
          const baseNode = namedNodes[baseCfg.name]
          let alignFactor = 1
          if (baseNode) {
            const desired = (baseNode.rotation as unknown as Record<string, number>)[baseCfg.axis]
            const prev = prevAngles[0]
            let diff = desired - prev
            if (diff > Math.PI) diff -= Math.PI * 2
            else if (diff < -Math.PI) diff += Math.PI * 2
            const adiff = Math.abs(diff)
            const lo = CONFIG.joint1Align.fullSpeedBelow
            const hi = CONFIG.joint1Align.frozenAbove
            // Smoothstep returning 1 when |diff| ≤ lo, 0 when |diff| ≥ hi.
            // Continuous = no "turn-then-reach" jerk; still suppresses IK
            // during fast horizontal sweeps before the base catches up.
            const u = THREE.MathUtils.clamp((adiff - lo) / Math.max(1e-5, hi - lo), 0, 1)
            alignFactor = 1 - u * u * (3 - 2 * u)
          }
          // Always solve IK; the per-joint maxStep below is scaled by
          // alignFactor for joint_2/3/4, so they ease in proportionally as
          // joint_1 catches up to its target yaw.
          solveIKRaw()
          for (let i = 0; i < CONFIG.chain.length; i++) {
            const cfg = CONFIG.chain[i]
            const j = namedNodes[cfg.name]
            if (!j) continue
            const rot = j.rotation as unknown as Record<string, number>
            const prev = prevAngles[i]
            const cur = rot[cfg.axis]
            // joint_1 always at full speed; joint_2/3/4 scaled by alignFactor.
            const speedScale = i === 0 ? 1 : alignFactor
            const maxStep = cfg.maxAngVel * dt * speedScale
            let delta = cur - prev
            // Wrap delta to [-π, π] so atan2-driven joint_1 doesn't take the long way
            // around when crossing the ±π seam.
            if (delta > Math.PI) delta -= Math.PI * 2
            else if (delta < -Math.PI) delta += Math.PI * 2
            if (delta > maxStep) delta = maxStep
            else if (delta < -maxStep) delta = -maxStep
            rot[cfg.axis] = THREE.MathUtils.clamp(prev + delta, cfg.min, cfg.max)
          }
        }

        // Notes: snap notebook under the head only once the arm has actually
        // settled at the Extend pose. Without this gate, the snap captures
        // whatever transient position the head has mid-transition (e.g.
        // wherever the mouse left it in Free mode), giving a different
        // notebook position depending on which pose Notes was activated from.
        if (demoActiveRef.current) {
          if (!demoRig.visible && poseActive && posePinned && posePhase === "hold") {
            const head = namedNodes[CONFIG.endEffector]
            if (head) {
              head.getWorldPosition(_v1)
              demoRig.position.x = _v1.x
              demoRig.position.z = _v1.z + 0.12
              demoRig.visible = true
              demoVisibleAt = now
              lastAnimRedraw = 0
            }
          }
          if (demoRig.visible && now - lastAnimRedraw > 0.066) {
            drawAnim(now - demoVisibleAt)
            animTex.needsUpdate = true
            lastAnimRedraw = now
          }
        } else if (demoRig.visible) {
          demoRig.visible = false
        }
        }

      const statusSpeed = THREE.MathUtils.clamp(springVel.length() * 0.28, 0, 1)
      stepHeadScreenDisplays.forEach((display) => {
        display.update({
          time: now,
          lookX: 0,
          lookY: 0,
          speed: statusSpeed,
          touch: currentInteractionMode === "screen" ? screenTouch : undefined,
        })
      })

        // 5) Beam pulse curve (attack / hold / release)
      let beamI = 0
      if (beamPulseTime <= BEAM_PULSE_TOTAL) {
        const a = CONFIG.click.beamAttack
        const h = CONFIG.click.beamHold
        if (beamPulseTime < a) beamI = beamPulseTime / a
        else if (beamPulseTime < a + h) beamI = 1
        else beamI = 1 - (beamPulseTime - a - h) / CONFIG.click.beamRelease
        beamI = THREE.MathUtils.clamp(beamI, 0, 1)
        beamPulseTime += dt
        // Pinned beam (locked to stand/extend/project): hold indefinitely by
        // clamping pulseTime to end-of-hold. When unpinned, pulseTime resumes
        // progression → release ramp → off.
        if (beamPinnedRef.current) {
          const cap = CONFIG.click.beamAttack + CONFIG.click.beamHold - 0.001
          if (beamPulseTime > cap) beamPulseTime = cap
        }
      }
      spot.intensity = beamI * BEAM_MAX_INTENSITY
      beamMat.uniforms.uOpacity.value =
        currentInteractionMode === "projection" ? 0 : beamI * BEAM_MAX_OPACITY

      // Projected UI + pyramid length — driven by the pyramid-edge/floor
      // intersections. Each edge (apex → base corner) is raycast to the
      // floor plane; the 4 hits become the quad's vertices and the
      // forward distance sets the pyramid's length.
      if (beamI > 0.001 && modelRoot) {
        beamRig.getWorldPosition(_beamOrigin)
        beamRig.getWorldQuaternion(_beamQuat)
        _beamXAxis.set(1, 0, 0).applyQuaternion(_beamQuat)
        _beamYAxis.set(0, 1, 0).applyQuaternion(_beamQuat)
        _beamZAxis.set(0, 0, 1).applyQuaternion(_beamQuat)
        _beamDir.copy(_beamZAxis)
        const floorY = CONFIG.reach.floorY

        // Project scene: ignore floor; put a vertical wall at WALL_DIST along
        // the beam's horizontal aim direction and clamp the cone to it.
        if (projectActiveRef.current) {
          projectionUI.visible = false
          const hx = _beamDir.x
          const hz = _beamDir.z
          const hLen = Math.sqrt(hx * hx + hz * hz)
          if (hLen > 1e-4) {
            const nx = hx / hLen
            const nz = hz / hLen
            // World-axis offsets shared by both wall and film so they read as
            // "pushed further into the scene" together.
            const WALL_Z_SHIFT = -0.50
            const WALL_X_SHIFT = -0.25
            const WALL_Y_SHIFT = 0.25
            wall.position.set(
              _beamOrigin.x + nx * WALL_DIST + WALL_X_SHIFT,
              _beamOrigin.y + WALL_Y_SHIFT,
              _beamOrigin.z + nz * WALL_DIST + WALL_Z_SHIFT,
            )
            // Wall faces back toward the beam apex (stays vertical).
            wall.lookAt(_beamOrigin.x, wall.position.y, _beamOrigin.z)
            if (!wall.visible) {
              projectVisibleAt = now
              lastFilmRedraw = 0
            }
            wall.visible = true
            // Beam cone still uses its ideal apex→wall-plane distance so the
            // visible pyramid length stays consistent with the light.
            const t = Math.max(0.05, WALL_DIST / hLen)
            // Widen the projection (film + cone footprint) without extending
            // the cone's length — cone apex stays at origin, base at z=1, so
            // scaling x/y only fans out the base while preserving wall-hit distance.
            const PROJECT_FAN = 1.15
            beamCone.scale.set(t * PROJECT_FAN, t * PROJECT_FAN, t)
            // Film sits just in front of the wall in world space, aligned
            // with the wall surface and sized to the beam's base footprint.
            filmScreen.position.set(
              wall.position.x - nx * 0.005,
              wall.position.y,
              wall.position.z - nz * 0.005,
            )
            filmScreen.lookAt(_beamOrigin.x, filmScreen.position.y, _beamOrigin.z)
            filmScreen.scale.set(t * PROJECT_FAN, t * PROJECT_FAN, 1)
            filmScreen.visible = true
            if (now - lastFilmRedraw > 0.066) {
              drawFilm(now - projectVisibleAt)
              filmTex.needsUpdate = true
              lastFilmRedraw = now
            }
          } else {
            wall.visible = false
            filmScreen.visible = false
            beamCone.scale.setScalar(BEAM_DEFAULT_LENGTH)
          }
        } else {
          if (wall.visible) wall.visible = false
          if (filmScreen.visible) filmScreen.visible = false

          let centerT = 0
          let hitFloor = false
          if (_beamDir.y < -1e-3) {
            centerT = (floorY - _beamOrigin.y) / _beamDir.y
            hitFloor = centerT > 0
          }
          if (hitFloor) {
            projectionFocusCenter.set(
              _beamOrigin.x + _beamDir.x * centerT,
              floorY + 0.018,
              _beamOrigin.z + _beamDir.z * centerT,
            )
            projectionAwayFromHead.copy(projectionFocusCenter).sub(_beamOrigin)
            projectionAwayFromHead.y = 0
            if (projectionAwayFromHead.lengthSq() > 1e-5) {
              projectionAwayFromHead.normalize().multiplyScalar(0.08)
              projectionCameraOffset.set(-projectionAwayFromHead.z, 0.68, projectionAwayFromHead.x)
            } else {
              projectionCameraOffset.copy(projectionCameraFallbackOffset)
            }
            projectionFocusReady = true
          }

          let allCornersHit = hitFloor
          for (let i = 0; i < 4 && allCornersHit; i++) {
            const [cx, cy, cz] = _cornerLocals[i]
            _cornerDir
              .copy(_beamXAxis).multiplyScalar(cx)
              .addScaledVector(_beamYAxis, cy)
              .addScaledVector(_beamZAxis, cz)
            if (_cornerDir.y >= -1e-3) { allCornersHit = false; break }
            const t = (floorY - _beamOrigin.y) / _cornerDir.y
            if (t <= 0) { allCornersHit = false; break }
            const base = i * 3
            const hx = _beamOrigin.x + _cornerDir.x * t
            const hz = _beamOrigin.z + _cornerDir.z * t
            projectionUIPositions[base + 0] = hx
            projectionUIPositions[base + 1] = floorY + 0.002
            projectionUIPositions[base + 2] = hz
          }

          if (allCornersHit) {
            projectionFocusCenter.set(0, 0, 0)
            for (let i = 0; i < 4; i++) {
              const base = i * 3
              projectionFocusCenter.x += projectionUIPositions[base + 0]
              projectionFocusCenter.y += projectionUIPositions[base + 1]
              projectionFocusCenter.z += projectionUIPositions[base + 2]
            }
            projectionFocusCenter.multiplyScalar(0.25)
            projectionFocusCenter.y = floorY + 0.018
            projectionAwayFromHead.copy(projectionFocusCenter).sub(_beamOrigin)
            projectionAwayFromHead.y = 0
            if (projectionAwayFromHead.lengthSq() > 1e-5) {
              projectionAwayFromHead.normalize().multiplyScalar(0.08)
              projectionCameraOffset.set(-projectionAwayFromHead.z, 0.68, projectionAwayFromHead.x)
            } else {
              projectionCameraOffset.copy(projectionCameraFallbackOffset)
            }
            projectionFocusReady = true
            projectionUIGeo.attributes.position.needsUpdate = true
            // Demo mode hides the structured projection UI — the floor halo
            // (demoGlow on demoRig) takes its place.
            projectionUI.visible = currentInteractionMode !== "projection" && !demoActiveRef.current
            projectionUIMat.uniforms.uOpacity.value = beamI
            projectionUIMat.uniforms.uTime.value = now
            projectionUIMat.uniforms.uApex.value.copy(_beamOrigin)
            projectionUIMat.uniforms.uXAxis.value.copy(_beamXAxis)
            projectionUIMat.uniforms.uYAxis.value.copy(_beamYAxis)
            projectionUIMat.uniforms.uZAxis.value.copy(_beamZAxis)
            // Demo: shorten the cone so it reads as a focused spot over the
            // notebook instead of a full-height pyramid reaching the floor.
            beamCone.scale.setScalar(demoActiveRef.current ? centerT * 0.5 : centerT)
          } else {
            projectionUI.visible = false
            beamCone.scale.setScalar(BEAM_DEFAULT_LENGTH)
          }
        }
        } else {
          projectionUI.visible = false
          if (wall.visible) wall.visible = false
          if (filmScreen.visible) filmScreen.visible = false
          beamCone.scale.z = BEAM_DEFAULT_LENGTH
        }

        if (currentInteractionMode === "projection") {
          startProjectionRobotVideo()
          projectionRobotMaterial.uniforms.uOpacity.value = THREE.MathUtils.lerp(
            projectionRobotMaterial.uniforms.uOpacity.value,
            0.94,
            Math.min(1, dt * 8),
        )
        projectionRobotVideoPlane.visible = true
        const state = projectionGestureState
        if (projectionPointer.active && projectionGestureModeRef.current === "tap") {
          applyProjectionGesture(false)
        }
        if (state.isMoving) {
          const moveDistance = Math.hypot(state.targetX - state.moveStartX, state.targetY - state.moveStartY)
          const moveDuration = THREE.MathUtils.clamp(moveDistance * 0.38, 0.11, 0.28)
          const moveT = THREE.MathUtils.clamp((now - state.moveStartedAt) / moveDuration, 0, 1)
          const moveEase = 1 - Math.pow(1 - moveT, 3)
          const hops = Math.max(8, Math.ceil(moveDistance * 34))
          state.robotX = state.moveStartX + (state.targetX - state.moveStartX) * moveEase
          state.robotY = state.moveStartY + (state.targetY - state.moveStartY) * moveEase
          state.jump = Math.abs(Math.sin(moveT * Math.PI * hops)) * (1 - moveT * 0.12)
          projectionNeedsRedraw = true
          if (moveT >= 1) {
            state.robotX = state.targetX
            state.robotY = state.targetY
            state.isMoving = false
            state.jump = 0
            state.clip = "stay"
            setProjectionRobotClip("stay")
          }
        }
          state.pulse = Math.max(0, state.pulse - dt * 1.8)
          setProjectionRobotPlaneFromState()
        updateProjectionMarkerLayer(now, true)
          if (projectionNeedsRedraw || now - projectionLastRedraw > 0.033) {
            drawProjectionGestureCanvas(now)
            gestureTex.needsUpdate = true
            projectionNeedsRedraw = false
            projectionLastRedraw = now
          }
        } else {
          projectionPointer.active = false
        projectionMarkerGroup.visible = false
          projectionRobotVideoPlane.visible = false
          projectionRobotMaterial.uniforms.uOpacity.value = 0
          projectionRobotPlaybackActive = false
          Object.values(projectionRobotVideoAssets).forEach((asset) => asset.video.pause())
        }

        cameraDesiredPosition.copy(baseCameraPosition)
      cameraDesiredTarget.copy(baseCameraTarget)
      if (currentInteractionMode === "screen" && modelRoot) {
        const screenNode =
          modelRoot.getObjectByName(ROBOT_ARM_HEAD_SCREEN_NAME) ??
          namedNodes[CONFIG.endEffector]
        if (screenNode) {
          modelRoot.updateMatrixWorld(true)
          screenNode.getWorldPosition(screenWorldPosition)
          screenNode.getWorldQuaternion(screenWorldQuaternion)
          screenWorldNormal.set(0, 0, 1).applyQuaternion(screenWorldQuaternion).normalize()
          screenWorldRight.set(1, 0, 0).applyQuaternion(screenWorldQuaternion).normalize()
          screenWorldUp.set(0, 1, 0).applyQuaternion(screenWorldQuaternion).normalize()
          screenToBaseCamera.copy(baseCameraPosition).sub(screenWorldPosition)
          if (screenWorldNormal.dot(screenToBaseCamera) < 0) screenWorldNormal.multiplyScalar(-1)
          cameraDesiredTarget
            .copy(screenWorldPosition)
            .addScaledVector(screenWorldNormal, 0.004)
          cameraDesiredPosition
            .copy(screenWorldPosition)
            .addScaledVector(screenWorldNormal, 0.26)
            .addScaledVector(screenWorldRight, -0.012)
            .addScaledVector(screenWorldUp, 0.008)
        }
      } else if (currentInteractionMode === "projection") {
        const target = projectionFocusReady
          ? projectionFocusCenter
          : projectionFocusCenter.set(-0.08, CONFIG.reach.floorY + 0.018, -1.34)
        if (!projectionFocusReady) projectionCameraOffset.copy(projectionCameraFallbackOffset)
        gestureInteractionPlane.visible = true
        gestureInteractionPlane.position.copy(target)
        cameraDesiredTarget.copy(target)
        cameraDesiredPosition.copy(target).add(projectionCameraOffset)
      } else {
        gestureInteractionPlane.visible = false
      }
      const cameraEase = Math.min(1, dt * 8.5)
      camera.position.lerp(cameraDesiredPosition, cameraEase)
      camTarget.lerp(cameraDesiredTarget, cameraEase)
      camera.lookAt(camTarget)
      rebuildTargetPlane()
      let handHasTarget = false
      let handCursorActive = false
      if (
        currentInteractionMode === "screen" &&
        modelRoot &&
        (mouseInCanvas || screenPointerDown || screenTouch.active)
      ) {
        const screenNode = getScreenNode()
        if (screenNode) {
          modelRoot.updateMatrixWorld(true)
          const hit = getScreenPointerHit(screenNode, mouseNDC, screenPointerDown || screenTouch.active || handPointerDown)
          if (hit) {
            screenNode.getWorldQuaternion(screenWorldQuaternion)
            screenWorldRight.set(1, 0, 0).applyQuaternion(screenWorldQuaternion).normalize()
            screenWorldUp.set(0, 1, 0).applyQuaternion(screenWorldQuaternion).normalize()
            camera.getWorldDirection(handTargetNormal).normalize()
            handCameraRight.set(1, 0, 0).applyQuaternion(camera.quaternion).normalize()
            handCameraUp.set(0, 1, 0).applyQuaternion(camera.quaternion).normalize()
            handTargetNormal
              .addScaledVector(handCameraRight, -0.36)
              .addScaledVector(handCameraUp, 0.48)
              .normalize()
            handTargetBack
              .copy(handCameraRight).multiplyScalar(0.72)
              .addScaledVector(handCameraUp, -1.55)
            setHandActorPose(
              hit.point,
              handTargetNormal,
              handTargetBack,
              handPointerDown,
              0.42,
              dt,
              handPointerDown ? -0.009 : -0.014,
            )
            handHasTarget = true
            handCursorActive = true
          }
        }
      } else if (
        currentInteractionMode === "projection" &&
        (mouseInCanvas || handPoseDebuggerOpenRef.current)
      ) {
        gestureInteractionPlane.updateMatrixWorld(true)
        raycaster.setFromCamera(mouseNDC, camera)
        const hit = raycaster.intersectObject(gestureInteractionPlane, false)[0]
        let hasProjectionHandPoint = false
        if (hit) {
          projectionHandPoint.copy(hit.point)
          projectionHandCachedPoint.copy(hit.point)
          projectionHandCachedPointReady = true
          hasProjectionHandPoint = true
        } else if (handPoseDebuggerOpenRef.current) {
          if (projectionHandCachedPointReady) {
            projectionHandPoint.copy(projectionHandCachedPoint)
          } else {
            gestureInteractionPlane.getWorldPosition(projectionHandFallbackPoint)
            projectionHandPoint.copy(projectionHandFallbackPoint)
            projectionHandCachedPoint.copy(projectionHandFallbackPoint)
            projectionHandCachedPointReady = true
          }
          hasProjectionHandPoint = true
        }
        if (hasProjectionHandPoint) {
          handCameraRight.set(1, 0, 0).applyQuaternion(camera.quaternion).normalize()
          handCameraUp.set(0, 1, 0).applyQuaternion(camera.quaternion).normalize()
          gestureInteractionPlane.getWorldQuaternion(screenWorldQuaternion)
          handTargetNormal.set(0, 0, 1).applyQuaternion(screenWorldQuaternion).normalize()
          if (handTargetNormal.y < 0) handTargetNormal.multiplyScalar(-1)
          handTargetBack
            .copy(handCameraUp)
            .addScaledVector(handCameraRight, -0.08)
            .projectOnPlane(handTargetNormal)
          const currentProjectionGesture = projectionGestureModeRef.current
          const projectionHandOrientation: ProjectoHandOrientationMode =
            currentProjectionGesture === "lift"
              ? "palmUp"
              : currentProjectionGesture === "pinchZoom" ||
                  currentProjectionGesture === "clawRotate" ||
                  currentProjectionGesture === "swipeLeft" ||
                  currentProjectionGesture === "swipeRight"
                ? "palmLeft"
                : "palmDown"
          if (projectionHandOrientation === "palmLeft") {
            handTargetPalmNormal
              .copy(handCameraRight)
              .multiplyScalar(-1)
              .projectOnPlane(handTargetNormal)
            if (handTargetPalmNormal.lengthSq() < 1e-6) {
              handTargetPalmNormal.crossVectors(handTargetBack, handTargetNormal)
            }
            handTargetPalmNormal.normalize()
          }
          const projectionDebugPressed =
            handPoseDebuggerOpenRef.current && handPoseDebuggerTargetRef.current === "pressed"
          const projectionHandPressed = handPointerDown || projectionDebugPressed
          setHandActorPose(
            projectionHandPoint,
            handTargetNormal,
            handTargetBack,
            projectionHandPressed,
            0.6,
            dt,
            projectionHandPressed ? 0.082 : 0.105,
            projectionHandOrientation,
            projectionHandOrientation === "palmLeft" ? handTargetPalmNormal : undefined,
          )
          handHasTarget = true
          handCursorActive = true
        }
      }
      const handVisibilityTarget = handHasTarget ? 1 : 0
      const projectionHandPose = PROJECTO_HAND_POSE_MODE_BY_PROJECTION[projectionGestureModeRef.current]
      handActor.setGesturePose(
        currentInteractionMode === "projection"
          ? projectionHandPose
          : currentInteractionMode === "screen"
            ? "single"
            : "default",
      )
      handActor.update(dt)
      handVisibility += (handVisibilityTarget - handVisibility) * Math.min(1, dt * 14)
      if (!handHasTarget && handVisibility < 0.015) handPoseInitialized = false
      handActor.setOpacity(handVisibility)

      const hideNativeCursor =
        (currentInteractionMode === "projection" || currentInteractionMode === "screen") &&
        (handCursorActive || screenPointerDown || screenTouch.active)
      const canvasCursor =
        hideNativeCursor
          ? PROJECTO_HAND_CURSOR
          : currentInteractionMode === "projection" || currentInteractionMode === "screen"
            ? "default"
            : "crosshair"
      if (renderer.domElement.style.cursor !== canvasCursor) {
        renderer.domElement.style.cursor = canvasCursor
      }

      renderer.render(scene, camera)

      // Axes gizmo — always on, top-right corner, axonometric. Drawn BEFORE
      // the PIP so the PIP (when active) overlays the gizmo region.
      {
        const w = mount.clientWidth
        const h = mount.clientHeight
        const gSize = 120
        const gMargin = 24
        const gx = w - gSize - gMargin
        const gy = h - gSize - gMargin
        renderer.setScissorTest(true)
        renderer.setScissor(gx, gy, gSize, gSize)
        renderer.setViewport(gx, gy, gSize, gSize)
        renderer.autoClear = false
        renderer.clearDepth()
        renderer.render(gizmoScene, gizmoCam)
        renderer.autoClear = true
        renderer.setScissorTest(false)
        renderer.setViewport(0, 0, w, h)
      }

      // Top-down PIP — only while demo is active. Scissored viewport in
      // the top-right corner, with an opaque dark clear so the inset reads
      // as a proper mini-map rather than blending into the main frame.
      if (demoActiveRef.current) {
        const w = mount.clientWidth
        const h = mount.clientHeight
        const pipW = Math.min(340, Math.round(w * 0.45))
        const pipH = Math.round(pipW * 0.75)
        const pipMargin = 24
        const pipX = w - pipW - pipMargin
        const pipY = h - pipH - pipMargin // WebGL origin is bottom-left, but
        // since both axes flip the same way for "top-right", this is correct:
        // from bottom-left, top-right of a rect at top is (h - pipH - margin).
        renderer.setScissorTest(true)
        renderer.setScissor(pipX, pipY, pipW, pipH)
        renderer.setViewport(pipX, pipY, pipW, pipH)
        renderer.autoClear = false
        renderer.setClearColor(0x05090f, 1.0)
        renderer.clear(true, true, false)
        renderer.render(scene, topCam)
        renderer.autoClear = true
        renderer.setScissorTest(false)
        renderer.setViewport(0, 0, w, h)
        renderer.setClearColor(0x000000, 0)
      }
    }
    const stop = animateInView(mount, tick, () => {
      projectionRobotPlaybackActive = false
      Object.values(projectionRobotVideoAssets).forEach(({ video }) => video.pause())
    })

    return () => {
      disposed = true
      stop()
      window.removeEventListener("mousemove", onMouseMove)
      window.removeEventListener("pointerup", onScreenPointerUp)
      window.removeEventListener("pointerup", onHandPointerUp)
      window.removeEventListener("pointerup", onProjectionPointerUp)
      window.removeEventListener("mousemove", onProjectionMouseMove)
      window.removeEventListener("mouseup", onProjectionMouseUp)
      window.removeEventListener("pointercancel", onScreenPointerCancel)
      window.removeEventListener("pointercancel", onProjectionPointerCancel)
      ro.disconnect()
      resetProjectionGestureRef.current = null
      clearProjectionMenuRef.current = null
      if (handPoseActorRef.current === handActor) {
        handPoseActorRef.current = null
      }
      renderer.domElement.removeEventListener("click", onCanvasClick)
      renderer.domElement.removeEventListener("mouseleave", onMouseLeave)
      renderer.domElement.removeEventListener("pointerdown", onScreenPointerDown)
      renderer.domElement.removeEventListener("pointerdown", onHandPointerDown)
      renderer.domElement.removeEventListener("pointerdown", onProjectionPointerDown)
      renderer.domElement.removeEventListener("mousedown", onProjectionMouseDown)
      renderer.domElement.removeEventListener("pointermove", onScreenPointerMove)
      renderer.domElement.removeEventListener("pointermove", onProjectionPointerMove)
      Object.values(projectionRobotVideoAssets).forEach((asset) => {
        asset.video.pause()
        asset.video.removeAttribute("src")
        asset.video.load()
        asset.texture.dispose()
      })
      disposeSceneResources(scene)
      disposeSceneResources(gizmoScene)
      environment.dispose()
      pmrem.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement)
    }
  }, [stageNear])

  useEffect(() => {
    demoActiveRef.current = demoActive
  }, [demoActive])

  useEffect(() => {
    projectActiveRef.current = projectActive
  }, [projectActive])

  useEffect(() => {
    langRef.current = lang
  }, [lang])

  useEffect(() => {
    interactionModeRef.current = interactionMode
    const canvas = mountRef.current?.querySelector("canvas")
    if (canvas instanceof HTMLCanvasElement) {
      canvas.style.cursor =
        interactionMode === "projection" || interactionMode === "screen"
          ? "default"
          : "crosshair"
    }
  }, [interactionMode])

  useEffect(() => {
    projectionGestureModeRef.current = projectionGestureMode
    if (projectionGestureMode !== "tap") {
      clearProjectionMenuRef.current?.()
    }
  }, [projectionGestureMode])

  useEffect(() => {
    handPoseDebuggerOpenRef.current = handPoseDebuggerOpen
  }, [handPoseDebuggerOpen])

  useEffect(() => {
    handPoseDebuggerTargetRef.current = handPoseDebuggerTarget
  }, [handPoseDebuggerTarget])

  useEffect(() => {
    handPoseOverridesRef.current = handPoseOverrides
    handPoseActorRef.current?.setPoseOverrides(handPoseOverrides)
    if (typeof window === "undefined") return
    try {
      if (Object.keys(handPoseOverrides).length === 0) {
        window.localStorage.removeItem(PROJECTO_HAND_POSE_DEBUG_STORAGE_KEY)
      } else {
        window.localStorage.setItem(PROJECTO_HAND_POSE_DEBUG_STORAGE_KEY, JSON.stringify(handPoseOverrides))
      }
    } catch {
      // Pose editing still works when storage is disabled.
    }
  }, [handPoseOverrides])

  useEffect(() => {
    const poseMode = PROJECTO_HAND_POSE_MODE_BY_PROJECTION[projectionGestureMode]
    const snapshot = handPoseActorRef.current?.getPoseSnapshot(poseMode)
    const value = snapshot?.[handPoseDebuggerBone]?.[handPoseDebuggerTarget]
    if (value) setHandPoseDebuggerValue(cloneHandPoseTuple(value))
  }, [
    handPoseActorVersion,
    handPoseDebuggerBone,
    handPoseDebuggerOpen,
    handPoseDebuggerTarget,
    handPoseOverrides,
    projectionGestureMode,
  ])

  useEffect(() => {
    if (interactionMode !== "projection") return
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return
      }
      if (event.key === "Escape") {
        resetProjectionGestureRef.current?.()
        return
      }
      if (event.key.toLowerCase() === "d") {
        setHandPoseDebuggerOpen((open) => !open)
        event.preventDefault()
        return
      }
      const nextMode = PROJECTION_GESTURE_BY_KEY[event.key]
      if (!nextMode) return
      setProjectionGestureMode(nextMode)
      event.preventDefault()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [interactionMode])

  useEffect(() => {
    lockedModeRef.current = lockedMode
    // Notes overrides whatever lockedMode says and pins the arm to Extend,
    // independent of the pose selector. lockedMode itself is preserved so
    // the prior pose is restored when Notes turns off.
    const effective: LockMode = demoActive
      ? "extend"
      : interactionMode === "screen"
        ? "stand"
        : interactionMode === "projection"
          ? "extend"
          : lockedMode
    const beamOn =
      interactionMode !== "screen" &&
      (effective === "stand" || effective === "extend" || effective === "project")
    beamPinnedRef.current = beamOn
    if (effective === "free") {
      releasePoseRef.current?.()
    } else {
      triggerPoseRef.current?.(effective, true)
      if (beamOn) startBeamRef.current?.()
    }
  }, [lockedMode, demoActive, interactionMode])

  const activeProjectionGestureOption =
    PROJECTION_GESTURE_OPTIONS.find((option) => option.mode === projectionGestureMode) ?? PROJECTION_GESTURE_OPTIONS[0]
  const activeHandPoseMode = PROJECTO_HAND_POSE_MODE_BY_PROJECTION[projectionGestureMode]
  const selectedDebugBone =
    PROJECTO_HAND_POSE_DEBUG_BONES.find((bone) => bone.id === handPoseDebuggerBone) ?? PROJECTO_HAND_POSE_DEBUG_BONES[0]

  const setHandPoseDebugValue = (value: ProjectoHandPoseTuple) => {
    const nextValue = cloneHandPoseTuple(value)
    setHandPoseDebuggerValue(nextValue)
    setHandPoseOverrides((current) => {
      const next: ProjectoHandPoseOverrides = { ...current }
      const modeOverrides = { ...(next[activeHandPoseMode] ?? {}) }
      const boneOverrides = { ...(modeOverrides[handPoseDebuggerBone] ?? {}) }
      boneOverrides[handPoseDebuggerTarget] = nextValue
      modeOverrides[handPoseDebuggerBone] = boneOverrides
      next[activeHandPoseMode] = modeOverrides
      return next
    })
  }

  const setHandPoseDebugAxis = (axis: 0 | 1 | 2, rawValue: string) => {
    const nextValue = cloneHandPoseTuple(handPoseDebuggerValue)
    nextValue[axis] = Number(rawValue)
    setHandPoseDebugValue(nextValue)
  }

  const resetCurrentHandPoseBone = () => {
    setHandPoseOverrides((current) => {
      const next: ProjectoHandPoseOverrides = { ...current }
      const modeOverrides = { ...(next[activeHandPoseMode] ?? {}) }
      const boneOverrides = { ...(modeOverrides[handPoseDebuggerBone] ?? {}) }
      delete boneOverrides[handPoseDebuggerTarget]
      if (Object.keys(boneOverrides).length > 0) {
        modeOverrides[handPoseDebuggerBone] = boneOverrides
      } else {
        delete modeOverrides[handPoseDebuggerBone]
      }
      if (Object.keys(modeOverrides).length > 0) {
        next[activeHandPoseMode] = modeOverrides
      } else {
        delete next[activeHandPoseMode]
      }
      return next
    })
  }

  const clearHandPoseDebuggerValues = () => {
    setHandPoseOverrides({})
    setHandPoseRecordText("")
  }

  const recordCurrentHandPoseValue = () => {
    const record = {
      gesture: projectionGestureMode,
      gestureName: activeProjectionGestureOption.label.cn,
      poseMode: activeHandPoseMode,
      target: handPoseDebuggerTarget,
      bone: handPoseDebuggerBone,
      boneName: selectedDebugBone.label.cn,
      value: cloneHandPoseTuple(handPoseDebuggerValue),
    }
    setHandPoseRecordText(JSON.stringify(record, null, 2))
  }

  const copyHandPoseRecord = () => {
    if (!handPoseRecordText || typeof navigator === "undefined") return
    navigator.clipboard?.writeText(handPoseRecordText).catch((error) => {
      console.warn("Unable to copy ProjecTo hand pose record", error)
    })
  }

  return (
    <>
      <style>{MATTER_HERO_CSS}</style>
      <div ref={matterSceneRef} className="projecto-matter-scroll-scene">
        <div className="projecto-matter-hero-model-shell">
          <div ref={heroMountRef} className="projecto-matter-hero-model">
            {heroWebglFailed && (
              <div className="projecto-matter-hero-fallback">
                {lang === "cn" ? "机械臂预览暂不可用" : "Robotic arm preview is unavailable"}
              </div>
            )}
            <div
              className={`projecto-spec-hotspots${specDotsVisible ? " is-visible" : ""}`}
              aria-hidden={!specDotsVisible}
              style={{
                visibility: specDotsVisible ? "visible" : "hidden",
                pointerEvents: specDotsVisible ? "auto" : "none",
              }}
            >
              {SPEC_POINTS.map((point) => {
                const isActive = activeSpecPoint === point.id
                const isPreviewed = hoveredSpecPoint === point.id

                return (
                  <div
                    className={`projecto-spec-point projecto-spec-point-${point.id}${isActive ? " is-active" : ""}${isPreviewed ? " is-previewed" : ""}`}
                    key={point.id}
                    onMouseLeave={() => setHoveredSpecPoint(null)}
                    style={
                      {
                        "--hotspot-x": point.x,
                        "--hotspot-y": point.y,
                        "--line-x": point.callout.lineX,
                        "--line-y": point.callout.lineY,
                        "--line-rotate": point.callout.lineRotate,
                        "--line-scale-x": point.callout.lineScaleX,
                        "--line-scale-y": point.callout.lineScaleY,
                        "--card-x": point.callout.cardX,
                        "--card-y": point.callout.cardY,
                      } as CSSProperties
                    }
                  >
                    <button
                      className={`projecto-spec-hotspot${isActive ? " is-active" : ""}`}
                      type="button"
                      aria-label={point.title[lang]}
                      tabIndex={specDotsVisible ? 0 : -1}
                      onClick={() => {
                        setActiveSpecPoint(point.id)
                        setHoveredSpecPoint(point.id)
                      }}
                      onBlur={() => setHoveredSpecPoint(null)}
                      onFocus={() => {
                        setActiveSpecPoint(point.id)
                        setHoveredSpecPoint(point.id)
                      }}
                      onMouseEnter={() => {
                        setActiveSpecPoint(point.id)
                        setHoveredSpecPoint(point.id)
                      }}
                    />
                    <div className="projecto-spec-callout">
                      <MatterInfoLine className="projecto-spec-info-line" />
                      <article
                        className={`projecto-spec-callout-card${"image" in point ? " has-media" : ""}${"details" in point ? " has-details" : ""}`}
                        aria-live={isPreviewed ? "polite" : "off"}
                      >
                        <h2>{point.title[lang]}</h2>
                        {"image" in point ? (
                          <img
                            className="projecto-spec-callout-image"
                            src={point.image.src}
                            alt={point.image.alt[lang]}
                            loading="lazy"
                          />
                        ) : null}
                        <p>{point.body[lang]}</p>
                        {"details" in point ? (
                          <dl className="projecto-spec-callout-details">
                            {point.details.map((detail) => (
                              <div className="projecto-spec-callout-detail" key={detail.label[lang]}>
                                <dt>{detail.label[lang]}</dt>
                                <dd>{detail.value[lang]}</dd>
                              </div>
                            ))}
                          </dl>
                        ) : null}
                        <button type="button" onClick={nextPart}>
                          {lang === "cn" ? "下个部件" : "Next component"}
                          <span aria-hidden>↗</span>
                        </button>
                      </article>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        <section
          id="projecto-matter-hero"
          className="projecto-matter-hero"
          aria-labelledby="projecto-matter-hero-title"
        >
          <MotionPreset
            className="projecto-matter-wordmark"
            inView={false}
            transition={{ duration: 1.2, times: [0, 0.12, 0.34, 0.56, 0.78, 1], delay: 0.18 }}
            motionProps={{
              "aria-hidden": true,
              initial: { opacity: 0 },
              animate: heroTextVisible ? { opacity: [0, 1, 0.3, 1, 0.4, 1] } : { opacity: 0 },
            }}
          >
            PROJECTO
          </MotionPreset>

          <div className="projecto-matter-hero-inner">
            <div className="projecto-matter-hero-copy">
              <MotionPreset
                inView={false}
                transition={{ duration: 0.5, delay: 0.12 }}
                motionProps={{
                  initial: { opacity: 0 },
                  animate: heroTextVisible ? { opacity: 1 } : { opacity: 0 },
                }}
              >
                <h1 id="projecto-matter-hero-title">
                  <MatterTextScramble trigger={heroTextVisible} delay={0.12}>
                    {COPY.title[lang]}
                  </MatterTextScramble>
                </h1>
              </MotionPreset>
              <MotionPreset
                component="p"
                className="projecto-matter-hero-lede"
                inView={false}
                transition={{ duration: 0.5, delay: 0.28 }}
                motionProps={{
                  initial: { opacity: 0 },
                  animate: heroTextVisible ? { opacity: 1 } : { opacity: 0 },
                }}
              >
                <MatterTextScramble
                  className="projecto-matter-hero-kicker"
                  trigger={heroTextVisible}
                  delay={0.34}
                  duration={0.72}
                >
                  {COPY.definition[lang]}
                </MatterTextScramble>
                {COPY.tagline[lang]}
              </MotionPreset>
            </div>

            <MotionPreset
              className="projecto-matter-hero-bottom"
              inView={false}
              transition={{ duration: 0.5, delay: 0.42 }}
              motionProps={{
                initial: { opacity: 0, y: 42 },
                animate: heroTextVisible ? { opacity: 1, y: 0 } : { opacity: 0, y: 42 },
              }}
            >
              <div>
                <div className="projecto-matter-stat-grid">
                  <div className="projecto-matter-stat">
                    <span>{COPY.role[lang]}</span>
                    <p>{(lang === "cn" && project.roleCn) || project.role}</p>
                    <strong>{lang === "cn" ? "AI + 硬件" : "AI + Hardware"}</strong>
                  </div>
                  <div className="projecto-matter-stat">
                    <span>{COPY.year[lang]}</span>
                    <p>{HERO_FEATURES[lang].join(" · ")}</p>
                    <strong>{project.year}</strong>
                  </div>
                </div>
              </div>

              <div className="projecto-matter-scroll" aria-hidden>
                <div className="projecto-matter-scroll-text">
                  {scrollLetters.map((letter, index) => (
                    <span
                      key={`${letter}-${index}`}
                      style={
                        {
                          "--index": index,
                          "--total": scrollLetters.length,
                        } as CSSProperties
                      }
                    >
                      {letter}
                    </span>
                  ))}
                </div>
                <span className="projecto-matter-scroll-arrow">↓</span>
              </div>
            </MotionPreset>
          </div>
        </section>

        <section
          id="projecto-matter-specs"
          className={`projecto-matter-specs${specStatsVisible ? " is-stats-visible" : ""}`}
          aria-labelledby="projecto-matter-specs-title"
        >
          <div className="projecto-matter-specs-sticky">
            <div
              className="projecto-spec-stat-list"
              aria-label={lang === "cn" ? "ProjecTo 参数" : "ProjecTo specifications"}
            >
              {SPEC_STATS[lang].map((stat, index) => (
                <MotionPreset
                  className="projecto-spec-stat"
                  key={stat.label}
                  fade
                  slide
                  delay={index * 0.08}
                  transition={{ duration: 0.8 }}
                  inViewMargin="0px 0px -12% 0px"
                >
                  <span>{stat.label}</span>
                  <strong>
                    <MatterAnimatedSpecValue
                      value={stat.value}
                      trigger={specStatsVisible}
                      delay={0.16 + index * 0.08}
                    />
                  </strong>
                </MotionPreset>
              ))}
            </div>

            <div className="projecto-spec-model-wrap" aria-hidden />

            <div className="projecto-spec-card-wrap">
              <article className="projecto-spec-card" aria-live="polite">
                <h2 id="projecto-matter-specs-title">{activeSpec.title[lang]}</h2>
                <p>{activeSpec.body[lang]}</p>
                <button type="button" onClick={nextPart}>
                  {lang === "cn" ? "下个部件" : "Next component"}
                  <span aria-hidden>↗</span>
                </button>
              </article>
            </div>
          </div>
        </section>
      </div>

      <section
        id="projecto-robot-arm"
        className="projecto-robot-stage-section"
        aria-labelledby="projecto-robot-arm-title"
        style={{
          position: "relative",
          zIndex: 8,
          isolation: "isolate",
          width: "100%",
          padding: "clamp(72px, 8vw, 112px) var(--spacing-page-x) clamp(84px, 9vw, 128px)",
          background: "#000",
          color: "#ffffff",
          overflow: "hidden",
          fontFamily: "var(--font-space-grotesk), sans-serif",
        }}
      >
      <h2
        id="projecto-robot-arm-title"
        style={{
          position: "absolute",
          width: "1px",
          height: "1px",
          padding: 0,
          margin: "-1px",
          overflow: "hidden",
          clip: "rect(0, 0, 0, 0)",
          whiteSpace: "nowrap",
          border: 0,
        }}
      >
        {lang === "cn" ? "ProjecTo 机械臂交互演示" : "ProjecTo robotic arm interaction demo"}
      </h2>

      <div
        className="projecto-robot-stage-shell"
        style={{
          position: "relative",
          zIndex: 1,
          width: "min(100%, 1560px)",
          margin: "0 auto",
        }}
      >
        {/* Wide 3D canvas window */}
        <div
          className="projecto-robot-window"
          data-mode={interactionMode}
          style={{
            position: "relative",
            width: "100%",
            height: "clamp(520px, 76vh, 860px)",
            borderRadius: "28px",
            overflow: "hidden",
            border: "1px solid rgba(255,255,255,0.06)",
            boxShadow:
              "0 40px 120px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.02) inset, 0 0 200px rgba(0,0,0,0.55) inset",
            background:
              "radial-gradient(ellipse 100% 80% at 50% 62%, #3a3d42 0%, #24262a 38%, #0e0f11 100%)",
          }}
        >
          {/* far glow — atmospheric haze behind the arm */}
          <div
            aria-hidden
            style={{
              position: "absolute",
              left: "50%",
              top: "58%",
              width: "90%",
              height: "75%",
              transform: "translate(-50%, -50%)",
              background:
                "radial-gradient(ellipse, rgba(200,210,225,0.18) 0%, rgba(150,160,175,0.06) 45%, transparent 72%)",
              filter: "blur(48px)",
              pointerEvents: "none",
            }}
          />

          {/* sky/ceiling wash — distant overhead light bleed */}
          <div
            aria-hidden
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              height: "62%",
              background:
                "linear-gradient(to bottom, rgba(255,255,255,0.05) 0%, transparent 70%)",
              pointerEvents: "none",
            }}
          />

          {/* edge vignette — pushes focus to center, deeper for 3D feel */}
          <div
            aria-hidden
            style={{
              position: "absolute",
              inset: 0,
              background:
                "radial-gradient(ellipse 95% 75% at center, transparent 45%, rgba(0,0,0,0.75) 100%)",
              pointerEvents: "none",
            }}
          />

          {/* canvas — sits on top of the depth layers */}
          {webglFailed && (
            <div
              style={{
                position: "absolute",
                inset: "32px",
                zIndex: 2,
                display: "grid",
                placeItems: "center",
                border: "1px solid rgba(255,255,255,0.12)",
                borderRadius: "18px",
                background:
                  "radial-gradient(circle at 50% 42%, rgba(121,255,218,0.16), transparent 34%), rgba(0,0,0,0.28)",
                color: "rgba(255,255,255,0.82)",
                textAlign: "center",
                padding: "28px",
                fontFamily: "var(--font-jetbrains-mono), monospace",
                letterSpacing: "0.08em",
                textTransform: "uppercase",
              }}
            >
              <div>
                <strong style={{ display: "block", color: "#fff", fontSize: "18px", marginBottom: "12px" }}>
                  {lang === "cn" ? "3D 预览需要 WebGL" : "3D preview needs WebGL"}
                </strong>
                <span style={{ fontSize: "12px", lineHeight: 1.7 }}>
                  {lang === "cn"
                    ? "页面内容已保留；在支持 WebGL 的浏览器中可交互查看机械臂。"
                    : "The case study remains available; open in a WebGL-capable browser for the interactive arm."}
                </span>
              </div>
            </div>
          )}
          <div
            ref={mountRef}
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              zIndex: 1,
              display: webglFailed ? "none" : "block",
            }}
          />

          {interactionMode === "projection" && !webglFailed && (
            <div
              className="projecto-gesture-panel"
              data-debug={handPoseDebuggerOpen}
              style={{
                position: "absolute",
                left: "clamp(18px, 3.8vw, 54px)",
                top: handPoseDebuggerOpen ? "clamp(20px, 4vh, 42px)" : "clamp(150px, 16vh, 190px)",
                bottom: handPoseDebuggerOpen ? "clamp(92px, 13vh, 132px)" : "auto",
                zIndex: 20,
                width: handPoseDebuggerOpen ? "min(320px, calc(100% - 36px))" : "min(188px, calc(100% - 36px))",
                pointerEvents: "auto",
                overflowY: handPoseDebuggerOpen ? "auto" : "visible",
                overscrollBehavior: "contain",
                border: "1px solid rgba(151, 255, 219, 0.18)",
                borderRadius: "12px",
                background: "rgba(5, 12, 16, 0.46)",
                boxShadow: "0 14px 34px rgba(0,0,0,0.28), inset 0 0 0 1px rgba(255,255,255,0.04)",
                padding: "10px 11px 11px",
                color: "rgba(235,250,255,0.86)",
                fontFamily: "var(--font-jetbrains-mono), monospace",
                backdropFilter: "blur(10px)",
              }}
            >
              <select
                className="projecto-gesture-select"
                aria-label={lang === "cn" ? "切换手势" : "Select gesture"}
                value={projectionGestureMode}
                onChange={(event) => setProjectionGestureMode(event.currentTarget.value as ProjectionGestureMode)}
              >
                {PROJECTION_GESTURE_OPTIONS.map((option) => (
                  <option key={option.mode} value={option.mode}>{option.label[lang]}</option>
                ))}
              </select>
              <div
                className="projecto-gesture-label"
                style={{
                  marginBottom: "8px",
                  color: "rgba(235,250,255,0.58)",
                  fontSize: "10px",
                  fontWeight: 700,
                  lineHeight: 1.25,
                  letterSpacing: "0.04em",
                }}
              >
                {lang === "cn" ? "选择手势或按数字键" : "Select or use number keys"}
              </div>
              <div
                className="projecto-gesture-options"
                style={{
                  display: "grid",
                  gap: "4px",
                }}
              >
                {PROJECTION_GESTURE_OPTIONS.map((option) => {
                  const active = option.mode === projectionGestureMode
                  return (
                    <button
                      type="button"
                      key={option.mode}
                      aria-pressed={active}
                      onClick={() => setProjectionGestureMode(option.mode)}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "18px 1fr",
                        alignItems: "center",
                        columnGap: "12px",
                        minHeight: "18px",
                        borderRadius: "6px",
                        padding: "2px 5px",
                        background: active ? "rgba(151,255,219,0.13)" : "transparent",
                        color: active ? "#bffff0" : "rgba(235,250,255,0.56)",
                        fontSize: "10.5px",
                        fontWeight: 700,
                        lineHeight: 1.15,
                      }}
                    >
                      <span
                        style={{
                          color: active ? "#9bffdc" : "rgba(235,250,255,0.42)",
                          textAlign: "left",
                        }}
                      >
                        {option.key}
                      </span>
                      <span style={{ textAlign: "right" }}>
                        {option.label[lang]}
                      </span>
                    </button>
                  )
                })}
              </div>
              <button
                type="button"
                onClick={() => setHandPoseDebuggerOpen((open) => !open)}
                style={{
                  width: "100%",
                  marginTop: "10px",
                  border: "1px solid rgba(151,255,219,0.2)",
                  borderRadius: "8px",
                  background: handPoseDebuggerOpen ? "rgba(151,255,219,0.14)" : "rgba(255,255,255,0.04)",
                  color: handPoseDebuggerOpen ? "#bffff0" : "rgba(235,250,255,0.68)",
                  cursor: "pointer",
                  fontFamily: "inherit",
                  fontSize: "10px",
                  fontWeight: 800,
                  lineHeight: 1,
                  padding: "8px 9px",
                  textAlign: "left",
                }}
              >
                {lang === "cn" ? "姿态调试器 D" : "Pose debugger D"}
              </button>

              {handPoseDebuggerOpen && (
                <div
                  style={{
                    marginTop: "10px",
                    borderTop: "1px solid rgba(151,255,219,0.12)",
                    paddingTop: "10px",
                    display: "grid",
                    gap: "9px",
                  }}
                >
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "70px 1fr",
                      gap: "8px",
                      color: "rgba(235,250,255,0.72)",
                      fontSize: "10px",
                      lineHeight: 1.25,
                    }}
                  >
                    <span style={{ color: "rgba(235,250,255,0.42)" }}>
                      {lang === "cn" ? "当前手势" : "Gesture"}
                    </span>
                    <span style={{ color: "#bffff0", fontWeight: 800, textAlign: "right" }}>
                      {activeProjectionGestureOption.key} / {activeProjectionGestureOption.label[lang]}
                    </span>
                    <span style={{ color: "rgba(235,250,255,0.42)" }}>
                      {lang === "cn" ? "姿态通道" : "Pose"}
                    </span>
                    <span style={{ textAlign: "right" }}>{activeHandPoseMode}</span>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
                    {(["initial", "pressed"] as const).map((target) => {
                      const active = target === handPoseDebuggerTarget
                      return (
                        <button
                          key={target}
                          type="button"
                          onClick={() => setHandPoseDebuggerTarget(target)}
                          style={{
                            border: "1px solid rgba(151,255,219,0.18)",
                            borderRadius: "8px",
                            background: active ? "rgba(151,255,219,0.16)" : "rgba(255,255,255,0.035)",
                            color: active ? "#bffff0" : "rgba(235,250,255,0.58)",
                            cursor: "pointer",
                            fontFamily: "inherit",
                            fontSize: "10px",
                            fontWeight: 800,
                            padding: "7px 6px",
                          }}
                        >
                          {target === "initial"
                            ? lang === "cn" ? "初始姿态" : "Initial"
                            : lang === "cn" ? "点击后" : "Pressed"}
                        </button>
                      )
                    })}
                  </div>

                  <label
                    style={{
                      display: "grid",
                      gap: "5px",
                      color: "rgba(235,250,255,0.44)",
                      fontSize: "10px",
                      fontWeight: 700,
                    }}
                  >
                    {lang === "cn" ? "骨骼" : "Bone"}
                    <select
                      value={handPoseDebuggerBone}
                      onChange={(event) => setHandPoseDebuggerBone(event.currentTarget.value)}
                      style={{
                        width: "100%",
                        border: "1px solid rgba(151,255,219,0.16)",
                        borderRadius: "8px",
                        background: "rgba(0,0,0,0.36)",
                        color: "rgba(235,250,255,0.82)",
                        fontFamily: "inherit",
                        fontSize: "10px",
                        fontWeight: 700,
                        padding: "7px 8px",
                      }}
                    >
                      {PROJECTO_HAND_POSE_DEBUG_BONES.map((bone) => (
                        <option key={bone.id} value={bone.id}>
                          {bone.label[lang]} / {bone.id}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div style={{ display: "grid", gap: "7px" }}>
                    {(["X", "Y", "Z"] as const).map((axis, index) => {
                      const axisIndex = index as 0 | 1 | 2
                      return (
                        <label
                          key={axis}
                          style={{
                            display: "grid",
                            gridTemplateColumns: "16px 1fr 58px",
                            alignItems: "center",
                            gap: "7px",
                            color: "rgba(235,250,255,0.5)",
                            fontSize: "10px",
                            fontWeight: 800,
                          }}
                        >
                          <span>{axis}</span>
                          <input
                            type="range"
                            min="-1.8"
                            max="1.8"
                            step="0.01"
                            value={handPoseDebuggerValue[axisIndex]}
                            onChange={(event) => setHandPoseDebugAxis(axisIndex, event.currentTarget.value)}
                          />
                          <input
                            type="number"
                            min="-1.8"
                            max="1.8"
                            step="0.01"
                            value={handPoseDebuggerValue[axisIndex]}
                            onChange={(event) => setHandPoseDebugAxis(axisIndex, event.currentTarget.value)}
                            style={{
                              width: "58px",
                              border: "1px solid rgba(151,255,219,0.14)",
                              borderRadius: "6px",
                              background: "rgba(0,0,0,0.3)",
                              color: "rgba(235,250,255,0.8)",
                              fontFamily: "inherit",
                              fontSize: "10px",
                              padding: "4px 5px",
                            }}
                          />
                        </label>
                      )
                    })}
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
                    <button
                      type="button"
                      onClick={recordCurrentHandPoseValue}
                      style={{
                        border: "1px solid rgba(151,255,219,0.18)",
                        borderRadius: "8px",
                        background: "rgba(151,255,219,0.1)",
                        color: "#bffff0",
                        cursor: "pointer",
                        fontFamily: "inherit",
                        fontSize: "10px",
                        fontWeight: 800,
                        padding: "7px 6px",
                      }}
                    >
                      {lang === "cn" ? "记录当前" : "Record"}
                    </button>
                    <button
                      type="button"
                      onClick={resetCurrentHandPoseBone}
                      style={{
                        border: "1px solid rgba(255,255,255,0.12)",
                        borderRadius: "8px",
                        background: "rgba(255,255,255,0.035)",
                        color: "rgba(235,250,255,0.62)",
                        cursor: "pointer",
                        fontFamily: "inherit",
                        fontSize: "10px",
                        fontWeight: 800,
                        padding: "7px 6px",
                      }}
                    >
                      {lang === "cn" ? "重置骨骼" : "Reset bone"}
                    </button>
                    <button
                      type="button"
                      onClick={copyHandPoseRecord}
                      style={{
                        border: "1px solid rgba(255,255,255,0.12)",
                        borderRadius: "8px",
                        background: "rgba(255,255,255,0.035)",
                        color: "rgba(235,250,255,0.62)",
                        cursor: "pointer",
                        fontFamily: "inherit",
                        fontSize: "10px",
                        fontWeight: 800,
                        padding: "7px 6px",
                      }}
                    >
                      {lang === "cn" ? "复制记录" : "Copy"}
                    </button>
                    <button
                      type="button"
                      onClick={clearHandPoseDebuggerValues}
                      style={{
                        border: "1px solid rgba(255,115,115,0.18)",
                        borderRadius: "8px",
                        background: "rgba(255,80,80,0.05)",
                        color: "rgba(255,190,190,0.74)",
                        cursor: "pointer",
                        fontFamily: "inherit",
                        fontSize: "10px",
                        fontWeight: 800,
                        padding: "7px 6px",
                      }}
                    >
                      {lang === "cn" ? "清空全部" : "Clear all"}
                    </button>
                  </div>

                  {handPoseRecordText && (
                    <pre
                      style={{
                        maxHeight: "120px",
                        overflow: "auto",
                        margin: 0,
                        border: "1px solid rgba(151,255,219,0.12)",
                        borderRadius: "8px",
                        background: "rgba(0,0,0,0.32)",
                        color: "rgba(235,250,255,0.64)",
                        fontSize: "9px",
                        lineHeight: 1.45,
                        padding: "8px",
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {handPoseRecordText}
                    </pre>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Bottom control bar — pose presets + scene toggles */}
          {!webglFailed && (
            <BottomBar
              lockedMode={lockedMode}
              setLockedMode={setLockedMode}
              demoActive={demoActive}
              setDemoActive={setDemoActive}
              projectActive={projectActive}
              setProjectActive={setProjectActive}
              interactionMode={interactionMode}
              setInteractionMode={setInteractionMode}
              lang={lang}
              triggerPoseRef={triggerPoseRef}
              releasePoseRef={releasePoseRef}
            />
          )}

          {/* Top-down PIP frame — DOM overlay synced to the Three.js scissor
              region. Size/position must match the top-right 4:3 viewport
              above. Visible only while demo is active. */}
          {demoActive && (
            <div
              style={{
                position: "absolute",
                top: "24px",
                right: "24px",
                width: "min(340px, 45%)",
                aspectRatio: "4 / 3",
                zIndex: 3,
                pointerEvents: "none",
                border: "1px solid rgba(244, 239, 228, 0.45)",
                borderRadius: "4px",
                boxShadow: "inset 0 0 0 1px rgba(244, 239, 228, 0.08)",
              }}
            >
              {/* Corner brackets */}
              {(["tl", "tr", "bl", "br"] as const).map((c) => {
                const isT = c[0] === "t"
                const isL = c[1] === "l"
                return (
                  <div
                    key={c}
                    style={{
                      position: "absolute",
                      width: "10px",
                      height: "10px",
                      top: isT ? "-2px" : undefined,
                      bottom: !isT ? "-2px" : undefined,
                      left: isL ? "-2px" : undefined,
                      right: !isL ? "-2px" : undefined,
                      borderTop: isT ? "2px solid rgba(244, 239, 228, 0.95)" : undefined,
                      borderBottom: !isT ? "2px solid rgba(244, 239, 228, 0.95)" : undefined,
                      borderLeft: isL ? "2px solid rgba(244, 239, 228, 0.95)" : undefined,
                      borderRight: !isL ? "2px solid rgba(244, 239, 228, 0.95)" : undefined,
                    }}
                  />
                )
              })}
              <div
                style={{
                  position: "absolute",
                  top: "6px",
                  left: "8px",
                  fontFamily: "var(--font-jetbrains-mono), monospace",
                  fontSize: "9px",
                  letterSpacing: "0.18em",
                  color: "rgba(244, 239, 228, 0.9)",
                  textTransform: "uppercase",
                  background: "rgba(5, 10, 18, 0.55)",
                  padding: "2px 6px",
                  borderRadius: "2px",
                }}
              >
                Top View · PIP
              </div>
              <div
                style={{
                  position: "absolute",
                  bottom: "6px",
                  right: "8px",
                  fontFamily: "var(--font-jetbrains-mono), monospace",
                  fontSize: "8px",
                  letterSpacing: "0.2em",
                  color: "rgba(150, 255, 185, 0.85)",
                  textTransform: "uppercase",
                  display: "flex",
                  alignItems: "center",
                  gap: "5px",
                }}
              >
                <span
                  style={{
                    display: "inline-block",
                    width: "6px",
                    height: "6px",
                    borderRadius: "50%",
                    background: "rgba(150, 255, 185, 0.95)",
                    boxShadow: "0 0 6px rgba(150, 255, 185, 0.7)",
                  }}
                />
                LIVE
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
    </>
  )
}
