import { useEffect, useRef, useState } from 'react'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

function release(model: T.Group) {
  model.traverse((node) => {
    if (!(node instanceof T.Mesh)) return
    node.geometry.dispose()
    const materials = Array.isArray(node.material) ? node.material : [node.material]
    materials.forEach((material) => material.dispose())
  })
}

export default function AboutFigure() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current!
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true })
    if (!gl) return

    const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
    renderer.setClearColor(0, 0)
    const scene = new T.Scene()
    const camera = new T.OrthographicCamera(-0.4, 0.4, 0.575, -0.575, 0.1, 6)
    camera.position.z = 2
    const light = (color: string, power: number, x: number, y: number, z: number) => {
      const source = new T.DirectionalLight(color, power)
      source.position.set(x, y, z)
      scene.add(source)
    }
    scene.add(new T.HemisphereLight('#fffaf5', '#d0daef', 1.46))
    light('#fff0dd', 1.86, -2, 3, 3.7)
    light('#f1f6ff', 0.58, 3, 0.3, 2)
    light('#ffe6c4', 2.15, -3, 2.4, -3.2)

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let figure: T.Group | undefined
    let disposed = false
    let visible = false
    let painted = false
    let frame = 0
    let previous = 0
    let yaw = -0.14
    let pitch = 0

    function render(time: number) {
      frame = 0
      if (!visible || document.hidden || disposed || !figure || gl!.isContextLost()) return
      if (!reduced.matches) frame = requestAnimationFrame(render)
      // The small figure needs fewer frames than the pool simulation.
      if (previous && time - previous < 1000 / 32) return
      const dt = previous ? Math.min(0.1, (time - previous) / 1000) : 0.033
      previous = time
      if (reduced.matches) {
        figure.rotation.set(0, -0.14, 0)
      } else {
        const idle = Math.sin(time * 0.00098)
        figure.rotation.y = T.MathUtils.damp(figure.rotation.y, yaw + idle * 0.045, 5, dt)
        figure.rotation.x = T.MathUtils.damp(
          figure.rotation.x,
          pitch + Math.cos(time * 0.0016) * 0.018,
          5,
          dt,
        )
        figure.rotation.z = idle * 0.012
      }
      renderer.render(scene, camera)
      if (!painted) {
        painted = true
        setReady(true)
      }
    }

    function refresh() {
      cancelAnimationFrame(frame)
      previous = 0
      if (figure && visible && !document.hidden && !disposed) frame = requestAnimationFrame(render)
    }
    function resize() {
      const { clientWidth: width, clientHeight: height } = canvas
      if (!width || !height) return
      renderer.setPixelRatio(Math.min(2.5, window.devicePixelRatio || 1))
      renderer.setSize(width, height, false)
      camera.right = (0.575 * width) / height
      camera.left = -camera.right
      camera.updateProjectionMatrix()
      refresh()
    }
    function follow(event: PointerEvent) {
      if (!visible || reduced.matches || event.pointerType === 'touch') return
      const box = canvas.getBoundingClientRect()
      yaw = Math.tanh((event.clientX - box.left - box.width / 2) / 320) * 0.37
      pitch = Math.tanh((event.clientY - box.top - box.height * 0.36) / 240) * 0.12
    }
    function relax() {
      yaw = -0.14
      pitch = 0
    }
    function lost() {
      painted = false
      setReady(false)
    }
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      refresh()
    })
    const sizing = new ResizeObserver(resize)
    visibility.observe(canvas)
    sizing.observe(canvas)
    window.addEventListener('pointermove', follow, { passive: true })
    document.documentElement.addEventListener('pointerleave', relax)
    document.addEventListener('visibilitychange', refresh)
    reduced.addEventListener('change', refresh)
    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', refresh)
    new GLTFLoader().load(
      '/pool/jiajie.glb',
      ({ scene: model }) => {
        if (disposed) return release(model)
        figure = model
        figure.rotation.y = -0.14
        scene.add(figure)
        resize()
      },
      undefined,
      () => {
        if (!disposed) setReady(false)
      },
    )

    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      sizing.disconnect()
      visibility.disconnect()
      window.removeEventListener('pointermove', follow)
      document.documentElement.removeEventListener('pointerleave', relax)
      document.removeEventListener('visibilitychange', refresh)
      reduced.removeEventListener('change', refresh)
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', refresh)
      if (figure) release(figure)
      renderer.dispose()
      if (!canvas.isConnected) renderer.forceContextLoss()
    }
  }, [])

  // Keep the old portrait anchor. The transparent canvas overscan protects shoes and hair on tilt.
  return (
    <span
      className="chibi"
      aria-hidden="true"
      style={{ display: 'block', aspectRatio: '522 / 760', transform: 'none' }}
    >
      <img
        src="/portraits/avatar.png"
        alt=""
        style={{
          display: 'block',
          height: '100%',
          width: '100%',
          transform: 'scaleX(1.23)',
          opacity: ready ? 0 : 1,
        }}
      />
      <canvas
        ref={canvasRef}
        style={{ position: 'absolute', inset: '-6%', width: '112%', height: '112%', opacity: ready ? 1 : 0 }}
      />
    </span>
  )
}
