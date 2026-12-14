'use client'

import { useEffect, useRef } from 'react'
import type * as Three from 'three'

type ThreeModule = typeof Three

// Same 5 x 7 grid as mark.svg. The tiny corner radii keep the bevels continuous.
function glyph(THREE: ThreeModule) {
  const path = new THREE.Shape()
  const corner = 0.047
  path.moveTo(corner, 7)
  path.lineTo(2 - corner, 7)
  path.quadraticCurveTo(2, 7, 2, 7 - corner)
  path.lineTo(2, 4.5 + corner)
  path.quadraticCurveTo(2, 4.5, 2 + corner, 4.5)
  path.lineTo(2.25, 4.5)
  path.absarc(2.25, 4.75, 0.25, -Math.PI / 2, 0, false)
  path.lineTo(2.5, 5 - corner)
  path.quadraticCurveTo(2.5, 5, 2.5 + corner, 5)
  path.lineTo(3, 5)
  path.absarc(3, 3, 2, Math.PI / 2, 0, true)
  path.lineTo(5, corner)
  path.quadraticCurveTo(5, 0, 5 - corner, 0)
  path.lineTo(3 + corner, 0)
  path.quadraticCurveTo(3, 0, 3, corner)
  path.lineTo(3, 3 - corner)
  path.quadraticCurveTo(3, 3, 3 - corner, 3)
  path.lineTo(2.25, 3)
  path.absarc(2.25, 2.75, 0.25, Math.PI / 2, Math.PI, false)
  path.lineTo(2, corner)
  path.quadraticCurveTo(2, 0, 2 - corner, 0)
  path.lineTo(corner, 0)
  path.quadraticCurveTo(0, 0, 0, corner)
  path.lineTo(0, 7 - corner)
  path.quadraticCurveTo(0, 7, corner, 7)
  path.closePath()

  return new THREE.ExtrudeGeometry(path, {
    depth: 1.76,
    curveSegments: 20,
    bevelEnabled: true,
    bevelThickness: 0.031,
    bevelSize: 0.028,
    bevelSegments: 8,
  }).center()
}

// Analytic studio reflections. The reflected viewing ray moves across the light
// strips as the mesh turns. No remote HDR map or extra render passes are needed.
const vertexShader = `
  varying vec3 point;
  varying vec3 localNormal;
  varying vec3 eyeNormal;
  void main() {
    point = position;
    localNormal = normal;
    eyeNormal = normalMatrix * normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const fragmentShader = `
  varying vec3 point;
  varying vec3 localNormal;
  varying vec3 eyeNormal;

  float strip(float d, float w) {
    float u = d / w;
    return 1.0 / (1.0 + u * u);
  }

  void main() {
    vec3 n = normalize(localNormal);
    vec3 v = normalize(eyeNormal);
    vec3 r = reflect(vec3(0., 0., -1.), v);
    float x = point.x / 5.0;
    float y = point.y / 7.0;
    float z = point.z / 1.82;
    float fresnel = pow(1.0 - clamp(v.z, 0.0, 1.0), 4.0);

    vec3 silver = vec3(0.87, 0.91, 1.0);
    vec3 amber = vec3(1.0, 0.25, 0.062);
    vec3 blue = vec3(0.18, 0.34, 0.94);

    // Broad, dim reflections in the black polished face.
    float sweep = y - 0.57 * x + 0.38 * r.x + 0.43 * r.y;
    float warmth = smoothstep(-0.07, 0.97, -x - y);
    float cool = smoothstep(-0.05, 0.65, x - 0.33 * y);
    vec3 face = vec3(0.024, 0.025, 0.031);
    face += silver * (0.038 * strip(sweep + 0.58, 0.22)
                    + 0.112 * strip(sweep - 0.69, 0.30));
    face += vec3(0.042, 0.021, 0.014) * warmth;
    face += blue * 0.026 * cool;

    // Side walls pick up a warm low light and a narrow cool overhead strip.
    float low = smoothstep(-0.33, 0.70, -y - 0.51 * x);
    float wall = 0.5 + z;
    vec3 side = vec3(0.024, 0.025, 0.03);
    side += silver * (0.009 + 0.054 * wall + 0.062 * fresnel);
    side += silver * 0.13 * strip(z + 0.18 * r.z + 0.36 * y + 0.11, 0.19);
    side += amber * low * (0.15 + 0.42 * strip(z + 0.42 * y + 0.13, 0.32));
    side += blue * cool * (0.10 + 0.16 * strip(z - 0.3, 0.2));

    vec3 top = vec3(0.053, 0.055, 0.064);
    top += silver * (0.14 * strip(x + 0.22 * z - r.y + 0.58, 0.24)
                   + 0.12 * strip(z - 0.8 * x + 0.12 * r.z, 0.36));
    top += blue * cool * 0.13;
    vec3 body = mix(side, top, n.y * n.y);
    body = mix(body, face * 0.48, n.z * n.z);

    // A rounded edge sweeps through the studio in about two screen pixels.
    float rim = 4.0 * n.z * n.z * (1.0 - n.z * n.z);
    float glint = strip(r.y + 0.23 * r.x + 0.51 * y + 0.38 * x, 0.25)
                + strip(r.x - 0.23 * r.y - 0.82 + 0.49 * x, 0.20);
    vec3 tint = mix(silver, amber, 0.97 * low);
    tint = mix(tint, blue, 0.84 * cool);
    body += tint * rim * (0.30 + 0.26 * fresnel + 0.51 * glint);
    body += silver * rim * 0.22 * strip(r.z + 0.15, 0.21);

    // Sub-code-value dithering prevents bands in the nearly black gradients.
    float grain = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))));
    gl_FragColor = vec4(body + (grain - 0.5) / 255., 1.);
  }
`

function mount(THREE: ThreeModule, host: HTMLDivElement) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
  const canvas = renderer.domElement
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;'
  renderer.setClearColor(0x000000, 0)
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 50)
  camera.position.z = 15
  const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader })
  const mesh = new THREE.Mesh(glyph(THREE), material)
  scene.add(mesh)
  host.appendChild(canvas)

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const pointer = new THREE.Vector2()
  const aim = new THREE.Vector2()
  let visible = false
  let frame = 0
  let elapsed = 0
  let last = 0

  function draw(now: number) {
    frame = 0
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (reduced.matches) {
      pointer.set(0, 0)
      elapsed = 0
    } else {
      elapsed += dt
      pointer.lerp(aim, 1 - Math.exp(-5 * dt))
    }
    mesh.rotation.set(
      0.22 + 0.063 * pointer.y + 0.016 * Math.sin(elapsed * 0.49),
      0.24 + 0.065 * pointer.x + 0.027 * Math.sin(elapsed * 0.41),
      0.019 + 0.008 * Math.sin(elapsed * 0.36),
      'YXZ',
    )
    mesh.position.y = 0.09 * Math.sin(elapsed * 0.75)
    renderer.render(scene, camera)
    if (!reduced.matches && visible && !document.hidden) {
      frame = requestAnimationFrame(draw)
    }
  }

  function update() {
    cancelAnimationFrame(frame)
    if (visible && !document.hidden) frame = requestAnimationFrame(draw)
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = host
    if (!width || !height) return
    const scale = Math.min((width * 0.62) / 5.55, (height * 0.81) / 7.2)
    camera.right = width / (2 * scale)
    camera.left = -camera.right
    camera.top = height / (2 * scale)
    camera.bottom = -camera.top
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    renderer.setSize(width, height, false)
    update()
  }

  function follow(event: PointerEvent) {
    if (!visible || reduced.matches || event.pointerType === 'touch') return
    const rect = host.getBoundingClientRect()
    aim
      .set(
        ((event.clientX - rect.left) * 2) / rect.width - 1,
        ((event.clientY - rect.top) * 2) / rect.height - 1,
      )
      .clampScalar(-1, 1)
  }
  const reset = () => aim.set(0, 0)
  const bounds = new ResizeObserver(resize)
  bounds.observe(host)
  resize()
  reduced.addEventListener('change', update)
  document.addEventListener('visibilitychange', update)
  document.addEventListener('pointerleave', reset)
  window.addEventListener('pointermove', follow, { passive: true })

  return {
    show(value: boolean) {
      visible = value
      update()
    },
    dispose() {
      cancelAnimationFrame(frame)
      bounds.disconnect()
      reduced.removeEventListener('change', update)
      document.removeEventListener('visibilitychange', update)
      document.removeEventListener('pointerleave', reset)
      window.removeEventListener('pointermove', follow)
      mesh.geometry.dispose()
      material.dispose()
      renderer.dispose()
      canvas.remove()
    },
  }
}

export default function Monogram() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const host = ref.current
    if (!host) return
    let live = true
    let loading = false
    let visible = false
    let model: ReturnType<typeof mount> | undefined
    const fallback = host.querySelector('svg')
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting
        model?.show(visible)
        if (!visible || loading || model) return
        loading = true
        import('three')
          .then((THREE) => {
            if (!live) return
            model = mount(THREE, host)
            model.show(visible)
            if (fallback) fallback.style.visibility = 'hidden'
          })
          .catch(() => {
            // The inline silhouette is also suitable for devices without WebGL.
            observer.disconnect()
          })
      },
      { rootMargin: '160px' },
    )
    observer.observe(host)
    return () => {
      live = false
      observer.disconnect()
      model?.dispose()
      if (fallback) fallback.style.visibility = ''
    }
  }, [])

  return (
    <div
      ref={ref}
      aria-hidden="true"
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        display: 'grid',
        placeItems: 'center',
      }}
    >
      <svg width="59%" height="80%" viewBox="0 0 20 28" fill="#18181a">
        <path d="M0 0h8v10h1a1 1 0 0 0 1-1V8h2a8 8 0 0 1 8 8v12h-8V16H9a1 1 0 0 0-1 1v11H0Z" />
      </svg>
    </div>
  )
}
