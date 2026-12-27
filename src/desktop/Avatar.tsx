import { useEffect, useRef } from 'react'
import { reduced } from './scroll'

export function Avatar({ about = false }: { about?: boolean }) {
  const face = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const head = face.current!
    if (reduced()) return
    const follow = (e: PointerEvent) => {
      const { left, top, width, height } = head.getBoundingClientRect()
      const x = e.clientX - left - width / 2
      const y = e.clientY - top - height / 2
      const d = Math.max(Math.hypot(x, y), 155)
      head.style.setProperty('--look-x', (x / d).toFixed(3))
      head.style.setProperty('--look-y', (y / d).toFixed(3))
    }
    const reset = () => {
      head.style.setProperty('--look-x', '0')
      head.style.setProperty('--look-y', '0')
    }
    window.addEventListener('pointermove', follow, { passive: true })
    document.documentElement.addEventListener('pointerleave', reset)
    return () => {
      window.removeEventListener('pointermove', follow)
      document.documentElement.removeEventListener('pointerleave', reset)
    }
  }, [])
  return (
    <div ref={face} className={'face' + (about ? ' about-face' : '')}>
      <div className="face__float">
        <div className="face__tilt">
          <img src="/portraits/avatar.webp" alt="郝佳杰 · Jiajie Hao" fetchPriority="high" draggable={false} />
          <img className="expression smile" src="/portraits/smile.webp" alt="" draggable={false} />
          <img className="expression pout" src="/portraits/pout.webp" alt="" draggable={false} />
          <div className="gaze" aria-hidden="true" />
        </div>
      </div>
      {about && <img className="photo" src="/portraits/portrait.jpg" alt="郝佳杰 · Jiajie Hao" />}
    </div>
  )
}
