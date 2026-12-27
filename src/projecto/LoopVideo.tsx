import { useEffect, useRef } from 'react'
import { useInView, useReducedMotion } from 'framer-motion'

export function LoopVideo({ src, label }: { src: string; label: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  const visible = useInView(ref)
  const manual = useReducedMotion()
  useEffect(() => {
    const video = ref.current
    if (!video || !visible) return
    if (!manual)
      video.play().catch(() => {
        video.controls = true
      })
    return () => video.pause()
  }, [visible, manual])
  return (
    <video ref={ref} src={src} muted loop playsInline controls={!!manual} preload="none" aria-label={label} />
  )
}
