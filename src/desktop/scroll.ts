import Lenis from 'lenis'

let smooth: Lenis | undefined

export const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function scrollToY(y: number) {
  if (smooth) {
    smooth.resize()
    smooth.scrollTo(y, { duration: 0.85 })
  } else {
    document.querySelector('.scroller')?.scrollTo({ top: y, behavior: reduced() ? 'instant' : 'smooth' })
  }
}

export function mountScroll(wrapper: HTMLElement, restored: number) {
  const content = wrapper.querySelector('main')!
  const header = wrapper.querySelector('header')!
  const observer = new ResizeObserver(() => onScroll())
  wrapper.scrollTop = restored
  const onScroll = () => header.classList.toggle('is-glass', wrapper.scrollTop > 5)
  observer.observe(header)
  onScroll()
  wrapper.addEventListener('scroll', onScroll, { passive: true })
  if (!reduced()) {
    smooth = new Lenis({
      wrapper,
      content,
      autoRaf: true,
      smoothWheel: true,
      lerp: 0.12,
      prevent: (node) => node.closest('[data-lenis-prevent]') !== null,
    })
  }
  return () => {
    observer.disconnect()
    wrapper.removeEventListener('scroll', onScroll)
    smooth?.destroy()
    smooth = undefined
  }
}
