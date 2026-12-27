import { useRef, useEffect, useCallback, useState } from 'react'
import { useLang } from './LanguageContext'

const VIDEO_SOURCES = Array.from({ length: 10 }, (_, i) => `/projects/projecto/videos/v${i + 1}_s.mp4`)
const SCROLL_HEIGHT = '540vh'
const NARRATION_SCROLL_DISTANCE = 220

type OpeningLine = {
  id: string
  cnKicker: string
  enKicker: string
  cnLead: string
  enLead: string
  cnBody: string
  enBody: string
}

const OPENING_LINES: OpeningLine[] = [
  {
    id: '01',
    cnKicker: '概念',
    enKicker: 'Concept',
    cnLead: 'ProjecTo 是桌面上的多模态 Copilot 原型。',
    enLead: 'ProjecTo is a multimodal copilot prototype for the desk.',
    cnBody: '它把摄像头、投影、语音和机械臂接入同一个真实桌面。',
    enBody: 'It connects camera, projection, voice, and robotic motion into one physical workspace.',
  },
  {
    id: '02',
    cnKicker: '场景',
    enKicker: 'Context',
    cnLead: '工作不只发生在屏幕里。',
    enLead: 'Work does not only happen inside a screen.',
    cnBody: '纸张、样品、手势和临时笔记，才是桌面创作者真正的上下文。',
    enBody: 'Paper, samples, gestures, and notes are the real context of a desktop creator.',
  },
  {
    id: '03',
    cnKicker: '感知',
    enKicker: 'Perception',
    cnLead: '它先看见，再理解。',
    enLead: 'It sees first, then understands.',
    cnBody: '视觉模型识别纸张与物体，ASR 捕捉语音指令，手势定位用户意图。',
    enBody: 'Vision reads paper and objects, ASR captures commands, and gestures locate intent.',
  },
  {
    id: '04',
    cnKicker: '编排',
    enKicker: 'Orchestration',
    cnLead: '一句话，被路由成一串桌面工具调用。',
    enLead: 'One sentence is routed into a chain of desk tool calls.',
    cnBody: '识别目标、映射坐标、选择投影或机械臂工具，再把反馈落回真实物体旁边。',
    enBody:
      'Detect the target, map coordinates, choose projection or arm tools, then return feedback beside the object.',
  },
  {
    id: '05',
    cnKicker: '功能',
    enKicker: 'Workflows',
    cnLead: '三套闭环落地。',
    enLead: 'Three loops become usable workflows.',
    cnBody: '纸质阅读、物品定位、笔记归档，让 AI 从聊天窗口走进真实工作流。',
    enBody: 'Paper reading, object locating, and note archiving bring AI out of the chat window.',
  },
  {
    id: '06',
    cnKicker: '验证',
    enKicker: 'Validation',
    cnLead: '从用户指令继续迭代。',
    enLead: 'Iteration starts from real commands.',
    cnBody: '8 名情境访谈、16 次任务走查和 28 条异常案例记录，定义了下一版要解决的边界。',
    enBody:
      '8 contextual interviews, 16 task walkthroughs, and 28 failure-case notes define the v2 boundaries.',
  },
]

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

export default function ScrollVideoHero() {
  const { lang } = useLang()
  const containerRef = useRef<HTMLDivElement>(null)
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([])
  const activeIndexRef = useRef(0)
  const rafId = useRef(0)
  const [scrollProgress, setScrollProgress] = useState(0)

  const setVideoRef = useCallback((el: HTMLVideoElement | null, i: number) => {
    videoRefs.current[i] = el
  }, [])

  useEffect(() => {
    const container = containerRef.current
    const reader = container?.closest('dialog')
    if (!container || !reader) return
    let lastProgress = -1
    let scheduled = false

    const switchTo = (next: number) => {
      const prev = activeIndexRef.current
      videoRefs.current.forEach((video, index) => {
        if (video) video.style.opacity = index === next ? '1' : '0'
      })

      activeIndexRef.current = next
      if (next === prev) return

      for (const n of [next - 1, next, next + 1]) {
        const neighbor = videoRefs.current[n]
        if (neighbor && neighbor.preload !== 'auto') neighbor.preload = 'auto'
      }
    }

    const update = () => {
      const rect = container.getBoundingClientRect()
      const scrollable = container.offsetHeight - reader.clientHeight
      if (scrollable <= 0) return

      const progress = clamp01(-rect.top / scrollable)
      if (Math.abs(progress - lastProgress) >= 0.0005) {
        lastProgress = progress
        setScrollProgress(progress)
      }

      const raw = progress * VIDEO_SOURCES.length
      const segIndex = Math.min(VIDEO_SOURCES.length - 1, Math.floor(raw))
      const segProgress = clamp01(raw - segIndex)

      switchTo(segIndex)

      const vid = videoRefs.current[segIndex]
      if (vid && vid.readyState >= 1 && vid.duration) {
        const target = segProgress * vid.duration
        if (Math.abs(vid.currentTime - target) > 0.02) vid.currentTime = target
      }
    }

    const runScheduledUpdate = () => {
      scheduled = false
      update()
    }

    const scheduleUpdate = () => {
      if (scheduled) return
      scheduled = true
      rafId.current = requestAnimationFrame(runScheduledUpdate)
    }

    reader.addEventListener('scroll', scheduleUpdate, { passive: true })
    window.addEventListener('resize', scheduleUpdate)
    const videos = videoRefs.current.filter((v): v is HTMLVideoElement => !!v)
    videos.forEach((video) => video.addEventListener('loadedmetadata', scheduleUpdate))
    update()

    return () => {
      videos.forEach((video) => video.removeEventListener('loadedmetadata', scheduleUpdate))
      reader.removeEventListener('scroll', scheduleUpdate)
      window.removeEventListener('resize', scheduleUpdate)
      cancelAnimationFrame(rafId.current)
    }
  }, [])

  const lineProgress = Math.min(OPENING_LINES.length - 0.001, scrollProgress * OPENING_LINES.length)
  const activeLine = Math.min(OPENING_LINES.length - 1, Math.floor(lineProgress))

  return (
    <section
      ref={containerRef}
      className={`projecto-opening-root lang-${lang}`}
      style={{ height: SCROLL_HEIGHT, position: 'relative' }}
    >
      <div className="projecto-opening-sticky">
        {VIDEO_SOURCES.map((src, i) => (
          <video
            key={src}
            ref={(el) => setVideoRef(el, i)}
            src={src}
            muted
            playsInline
            preload={i < 2 ? 'auto' : 'none'}
            className="projecto-opening-video"
            style={{ opacity: i === 0 ? 1 : 0 }}
          />
        ))}

        <div className="projecto-opening-shade" />

        <div className="projecto-opening-narration">
          {OPENING_LINES.map((line, index) => {
            const localProgress = lineProgress - index
            const isVisible = localProgress >= 0 && localProgress < 1
            let opacity = 0
            let translateY = NARRATION_SCROLL_DISTANCE

            if (isVisible) {
              if (index !== 0 && localProgress < 0.24) {
                const t = localProgress / 0.24
                opacity = t
                translateY = NARRATION_SCROLL_DISTANCE * (1 - t)
              } else if (localProgress < 0.72) {
                opacity = 1
                translateY = 0
              } else {
                const t = (localProgress - 0.72) / 0.28
                opacity = 1 - t
                translateY = -NARRATION_SCROLL_DISTANCE * t
              }
            }

            const side = index % 2 === 0 ? 'side-left' : 'side-right'

            return (
              <article
                key={line.id}
                className={`projecto-opening-line ${side}`}
                aria-hidden={!isVisible}
                style={{
                  opacity,
                  transform: `translate3d(0, ${translateY}px, 0)`,
                }}
              >
                <p className="projecto-opening-kicker">
                  {line.id} / {lang === 'cn' ? line.cnKicker : line.enKicker}
                </p>
                <p className="projecto-opening-lead">{lang === 'cn' ? line.cnLead : line.enLead}</p>
                <p className="projecto-opening-body">{lang === 'cn' ? line.cnBody : line.enBody}</p>
              </article>
            )
          })}
        </div>

        <div className="projecto-opening-count" aria-hidden>
          {scrollProgress === 0 && <span>{lang === 'cn' ? '向下滚动 ↓' : 'Scroll ↓'}</span>}
          {String(activeLine + 1).padStart(2, '0')} / {String(OPENING_LINES.length).padStart(2, '0')}
        </div>
      </div>
    </section>
  )
}
