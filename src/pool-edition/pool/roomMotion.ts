// Match the camera landing and the stagger of Kia Bai’s pool-motion.js using
// native scroll containers and Web Animations. Keep the reading rail separate.
const groups = [
  '.aboutside > *',
  '.playside > section:first-child > *',
  '.playside .pgcard',
  '.case-head > *',
  '.reader-story > :not(.case-head)',
].join(',')

function revealInView(room: HTMLElement) {
  const stage = room.parentElement!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const parts = Array.from(room.querySelectorAll<HTMLElement>(groups))
  const waiting = new Set<HTMLElement>()
  const active = new Set<Animation>()
  let frame = 0
  const flush = () => {
    if (frame || !waiting.size || !stage.hasAttribute('data-arrived')) return
    frame = requestAnimationFrame(() => {
      frame = 0
      let order = 0
      for (const part of parts) {
        if (!waiting.delete(part)) continue
        part.style.removeProperty('opacity')
        const move = part.animate(
          [
            { opacity: 0, translate: '0 20px' },
            { opacity: 1, translate: '0 0' },
          ],
          {
            duration: 500,
            delay: Math.min(200, order++ * 50),
            easing: 'cubic-bezier(.12,.23,.5,1)',
            fill: 'backwards',
          },
        )
        active.add(move)
        move.onfinish = () => active.delete(move)
      }
    })
  }
  const visibility = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        waiting.add(entry.target as HTMLElement)
        visibility.unobserve(entry.target)
      }
      flush()
    },
    { root: room },
  )
  const landing = new MutationObserver(flush)
  const skip = () => {
    cancelAnimationFrame(frame)
    visibility.disconnect()
    landing.disconnect()
    waiting.clear()
    for (const move of active) move.cancel()
    for (const part of parts) part.style.removeProperty('opacity')
  }
  const focus = (event: FocusEvent) => {
    const target = event.target
    if (target instanceof HTMLElement && target.matches(':focus-visible') && target !== room) skip()
  }
  if (!reduced.matches) {
    landing.observe(stage, { attributes: true, attributeFilter: ['data-arrived'] })
    for (const part of parts) {
      part.style.opacity = '0'
      visibility.observe(part)
    }
    // Keyboard navigation may jump past an unrevealed section.
    room.addEventListener('focusin', focus)
    reduced.addEventListener('change', skip)
  }
  return () => {
    reduced.removeEventListener('change', skip)
    room.removeEventListener('focusin', focus)
    skip()
  }
}

// Drive only wheel input. Native touch inertia, keyboard actions, scroll-to
// links, nested text panels and pinch-to-zoom keep the browser's own behavior.
export function bindMotion(room: HTMLElement, horizontal = false) {
  const stopReveal = revealInView(room)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const offset = horizontal ? 'scrollLeft' : 'scrollTop'
  let frame = 0,
    last = 0,
    current = 0,
    goal = 0
  function stop() {
    cancelAnimationFrame(frame)
    frame = 0
  }
  function step(time: number) {
    frame = 0
    if (Math.abs(room[offset] - current) > 1) return
    const dt = Math.min(0.08, Math.max(0, time - last) / 1000)
    last = time
    current += (goal - current) * (1 - Math.exp(-9 * dt))
    if (Math.abs(goal - current) < 0.5 || reduced.matches) current = goal
    room[offset] = current
    if (current !== goal) frame = requestAnimationFrame(step)
  }
  function wheel(e: WheelEvent) {
    if (
      e.ctrlKey ||
      e.metaKey ||
      e.defaultPrevented ||
      room.closest('[inert]') ||
      room.querySelector('dialog[open]')
    )
      return
    const x = Math.abs(e.deltaX) > Math.abs(e.deltaY)
    if (!horizontal && (x || reduced.matches)) return
    if (e.target instanceof Element && horizontal && !x) {
      const section = e.target.closest<HTMLElement>('.strip-vertical')
      if (
        section &&
        (e.deltaY < 0
          ? section.scrollTop > 0
          : section.scrollTop + section.clientHeight < section.scrollHeight - 1)
      )
        return
    }
    const span = horizontal ? room.clientWidth : room.clientHeight
    const max = (horizontal ? room.scrollWidth : room.scrollHeight) - span
    if (max <= 0 || !e.cancelable) return
    const delta = (x ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? span : 1)
    e.preventDefault()
    if (!frame || Math.abs(room[offset] - current) > 1) {
      goal = current = room[offset]
      last = performance.now()
    }
    goal = Math.max(0, Math.min(max, goal + delta))
    if (reduced.matches) {
      stop()
      room[offset] = goal
    } else if (!frame) frame = requestAnimationFrame(step)
  }
  room.addEventListener('wheel', wheel, { passive: false })
  room.addEventListener('pointerdown', stop)
  window.addEventListener('keydown', stop, true)
  return () => {
    stop()
    stopReveal()
    room.removeEventListener('pointerdown', stop)
    window.removeEventListener('keydown', stop, true)
    room.removeEventListener('wheel', wheel)
  }
}
