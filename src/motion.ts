import { useLayoutEffect, useRef } from 'react'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'

const clamp = (n: number) => Math.max(0, Math.min(1, n))

export function useMotion() {
  const scroll = useRef<Lenis | null>(null)
  useLayoutEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const small = matchMedia('(max-width: 767px)')
    const root = document.documentElement
    const hero = document.getElementById('home')!
    const dock = document.querySelector<HTMLElement>('.dock')!
    const portrait = document.querySelector<HTMLElement>('.portrait')!
    const intro = document.querySelector<HTMLElement>('.statement')!
    const stage = document.querySelector<HTMLElement>('.work-stage')!
    const cursor = document.querySelector<HTMLElement>('.cursor')!
    let h = 0,
      travel = 0,
      compact = false,
      staticMode = false
    let pending = 0
    function paint() {
      pending = 0
      const y = window.scrollY
      const about = intro.getBoundingClientRect()
      const workTop = stage.getBoundingClientRect().top
      const t = clamp(y / h)
      const p = compact ? t : t * t * (3 - 2 * t)
      root.style.setProperty('--dock', Math.max(0, travel - y) + 'px')
      if (y <= 2 * h) {
        const width = compact ? 60 + 16 * p : 35 - 6.2 * p
        const height = compact ? 50 + 12 * p : 100 - 20 * p
        portrait.style.width = width + 'vw'
        portrait.style.height = height + 'svh'
        portrait.style.left = (compact ? 50 : 42.3 - 1.95 * p) + '%'
        portrait.classList.toggle('looking', !staticMode && t > 0.57)
        hero.style.opacity = compact && !staticMode ? String(clamp(2.8 - t * 4.5)) : '1'
      }
      const amount = staticMode
        ? 1
        : clamp(((0.85 * h - about.top) / (0.28 * h + 0.65 * about.height)) * 1.08)
      intro.style.setProperty('--read', String(amount))
      stage.style.setProperty('--shift', (staticMode ? 0 : Math.min(h, Math.max(-h, workTop)) * -0.2) + 'px')
    }
    function measure() {
      compact = small.matches
      staticMode = reduced.matches
      h = hero.clientHeight
      travel = Math.min(window.innerHeight, h) - dock.offsetHeight
      paint()
    }
    function schedule() {
      if (!pending) pending = requestAnimationFrame(paint)
    }
    function motionPreference() {
      scroll.current?.destroy()
      scroll.current = reduced.matches ? null : new Lenis({ autoRaf: true, lerp: 0.115 })
      measure()
    }
    function pointer(event: PointerEvent) {
      if (event.pointerType !== 'mouse') return
      cursor.style.translate = event.clientX + 'px ' + event.clientY + 'px'
      cursor.classList.add('visible')
      const element = event.target as HTMLElement
      cursor.classList.toggle('active', Boolean(element.closest('button, a')))
    }
    function hide() {
      cursor.classList.remove('visible')
    }
    function hash() {
      const target = location.hash.substring(1) || 'home'
      if (['home', 'info', 'about', 'work', 'contact'].includes(target)) go(target, true)
    }

    motionPreference()
    const observer = new ResizeObserver(measure)
    observer.observe(hero)
    observer.observe(dock)
    observer.observe(document.body)
    const titleObserver = new IntersectionObserver(([entry], observer) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('arrived')
        observer.disconnect()
      }
    })
    titleObserver.observe(document.querySelector('.work-heading')!)
    let initial = 0
    function alignSection() {
      initial = requestAnimationFrame(hash)
    }
    if (location.hash) {
      if (document.readyState === 'complete') alignSection()
      else window.addEventListener('load', alignSection, { once: true })
    }
    reduced.addEventListener('change', motionPreference)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('hashchange', hash)
    window.addEventListener('pointermove', pointer, { passive: true })
    document.documentElement.addEventListener('pointerleave', hide)
    window.addEventListener('blur', hide)
    return () => {
      observer.disconnect()
      titleObserver.disconnect()
      scroll.current?.destroy()
      cancelAnimationFrame(pending)
      cancelAnimationFrame(initial)
      reduced.removeEventListener('change', motionPreference)
      window.removeEventListener('load', alignSection)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('hashchange', hash)
      window.removeEventListener('pointermove', pointer)
      document.documentElement.removeEventListener('pointerleave', hide)
      window.removeEventListener('blur', hide)
    }
  }, [])

  function go(id: string, immediate = false) {
    const block = document.getElementById(id)
    if (!block) return
    let y = block.getBoundingClientRect().top + window.scrollY
    if (id === 'info') y -= Math.max(8, 100 - window.innerHeight * 0.15)
    if (id === 'about') y += matchMedia('(max-width:767px)').matches ? 0 : 25
    if (scroll.current) {
      scroll.current.resize()
      scroll.current.scrollTo(y, { duration: 1.1, immediate, force: true })
    } else window.scrollTo(0, y)
  }
  function lock(active: boolean) {
    if (active) scroll.current?.stop()
    else scroll.current?.start()
  }
  return { go, lock }
}
