import * as React from 'react'
import {
  AnimatePresence,
  motion,
  useInView,
  type HTMLMotionProps,
  type Transition,
  type Variant,
} from 'framer-motion'

type MotionComponent = keyof typeof motion

type MotionPresetProps = {
  id?: string
  children?: React.ReactNode
  className?: string
  component?: MotionComponent
  transition?: Transition
  delay?: number
  inView?: boolean
  inViewMargin?: string
  inViewOnce?: boolean
  blur?: string | boolean
  slide?:
    | {
        direction?: 'up' | 'down' | 'left' | 'right'
        offset?: number
      }
    | boolean
  fade?: { initialOpacity?: number; opacity?: number } | boolean
  zoom?:
    | {
        initialScale?: number
        scale?: number
      }
    | boolean
  motionProps?: Omit<HTMLMotionProps<'div'>, 'children' | 'className' | 'ref' | 'transition'>
}

const motionComponents = motion as unknown as Record<string, typeof motion.div>

export function MotionPreset({
  id,
  children,
  className,
  component = 'div',
  transition = { duration: 0.7, ease: [0.22, 1, 0.36, 1] },
  delay = 0,
  inView = true,
  inViewMargin = '0px 0px -12% 0px',
  inViewOnce = true,
  blur = false,
  slide = false,
  fade = false,
  zoom = false,
  motionProps = {},
}: MotionPresetProps) {
  const localRef = React.useRef<HTMLDivElement | null>(null)
  const inViewResult = useInView(localRef, {
    once: inViewOnce,
    margin: inViewMargin as `${number}px` | `${number}%` | `${number}px ${number}px ${number}px ${number}px`,
  })
  const isInView = !inView || inViewResult

  const hiddenVariant: Variant = {}
  const visibleVariant: Variant = {}

  if (blur) {
    hiddenVariant.filter = blur === true ? 'blur(10px)' : `blur(${blur})`
    visibleVariant.filter = 'blur(0px)'
  }

  if (slide) {
    const offset = slide === true ? 64 : (slide.offset ?? 64)
    const direction = slide === true ? 'down' : (slide.direction ?? 'down')
    const axis = direction === 'up' || direction === 'down' ? 'y' : 'x'

    hiddenVariant[axis] = direction === 'left' || direction === 'up' ? -offset : offset
    visibleVariant[axis] = 0
  }

  if (fade) {
    hiddenVariant.opacity = fade === true ? 0 : (fade.initialOpacity ?? 0)
    visibleVariant.opacity = fade === true ? 1 : (fade.opacity ?? 1)
  }

  if (zoom) {
    hiddenVariant.scale = zoom === true ? 0.92 : (zoom.initialScale ?? 0.92)
    visibleVariant.scale = zoom === true ? 1 : (zoom.scale ?? 1)
  }

  const MotionComponent = motionComponents[component as string] ?? motion.div

  return (
    <AnimatePresence>
      <MotionComponent
        id={id}
        ref={localRef}
        initial="hidden"
        animate={isInView ? 'visible' : 'hidden'}
        exit="hidden"
        variants={{ hidden: hiddenVariant, visible: visibleVariant }}
        transition={{ ...transition, delay: (transition.delay ?? 0) + delay }}
        className={className}
        {...motionProps}
      >
        {children}
      </MotionComponent>
    </AnimatePresence>
  )
}
