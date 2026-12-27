// Pool motion study for Jiajie Hao. Rendering, optics and motion adapted from
// https://kiabai.me/ (Kia Bai), original pool-core, pool-water, pool-deck,
// pool-lens and pool-scenes. Local-only prototype. See README.md for credits.

import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { items, works } from './layout'
import { edgeMap, floorMap } from './mosaic'
import { createLens } from './lens'

export function buildPool(canvas, state) {
  let disposed = false,
    mapWorker = null
  let reduceMotion = state.reduced
  const wrapper = canvas.closest('main')
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  if (
    !renderer.extensions.has('EXT_color_buffer_float') &&
    !renderer.extensions.has('EXT_color_buffer_half_float')
  ) {
    renderer.dispose()
    throw new Error('Floating point framebuffers unavailable')
  }
  const DPR_STEPS = [2, 1.5, 1.25, 1, 1, 0.8],
    WEAK_STEP = 4
  const IS_PHONE = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820
  const BASE_STEP = IS_PHONE ? 1 : 0
  let dprStep = BASE_STEP
  const targetPR = () => Math.min(devicePixelRatio, DPR_STEPS[dprStep])
  renderer.setPixelRatio(targetPR())
  renderer.setClearColor(921617, 1)
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  renderer.toneMapping = THREE.NoToneMapping
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 80)
  camera.up.set(0, 0, -1)
  const POOL = 3.1
  const DEPTH = 1.5
  const SIM = 344
  const DROP_K = 2.3 / POOL
  const SUN = new THREE.Vector3(0.42, 1, -0.36).normalize()
  const LIGHT = SUN
  const SUN_COLOR = new THREE.Color(1, 0.97, 0.9)
  const SUN_IN_WATER = (() => {
    const sinI = Math.hypot(SUN.x, SUN.z),
      sinT = sinI / 1.333
    return new THREE.Vector3((SUN.x / sinI) * sinT, Math.sqrt(1 - sinT * sinT), (SUN.z / sinI) * sinT)
  })()
  const S = (n) => n.toFixed(4)
  const NIGHT = {
    value: state.night ? 1 : 0,
  }
  const MOON_COLOR = new THREE.Color(0.2, 0.23, 0.29)
  const STONE = { day: [0.957, 0.957, 0.9412], night: [0.255, 0.263, 0.282] }
  const NIGHT_GLSL = `
    uniform float uNight;
    const vec3 LAMP = vec3(1.0, 0.84, 0.66);
    const vec3 NIGHT_E = vec3(0.07, 0.24, 0.31);
    const float LAMP_I = 0.6;                          // how bright the lamps are
    const vec3 NIGHT_GLOW = vec3(0.01, 0.20, 0.25);    // the water's own blue where the lamps light it
    // the deck's stone at night, pool.css --deck (#414348): the day's white stone under a moon, a cool grey light enough
    const vec3 DECK_N = vec3(${STONE.night.join(', ')});`
  const POOL_LONG = 2.3
  const POOL_HALF = new THREE.Vector2(2.3, 1.4)
  const DECK_TILE = 0.2
  const RIM = 0.22
  let READ_PX = 600
  const LIP = 0.02,
    LIP_ROUND = 0.05
  const POOL_R_PX = 24
  const POOL_R = { value: POOL_R_PX / READ_PX }
  const LENS_U = {
    uLensH: { value: 0 },
    uLensDraw: { value: 2 },
    uLensF: { value: new THREE.Vector4(1, 0, 0, 0) },
    uLensV: { value: new THREE.Vector4(0.4, 0.58, 0.83, 4) },
    uLensDisc: { value: 0 },
    uLensMost: { value: 1 },
    uLensNear: { value: 0 },
    uLensSee: { value: new THREE.Vector2(1, 1) },
    uLensPx: { value: new THREE.Vector2(1, 1) },
    uLensHalf: { value: POOL_HALF },
    tLensFar: { value: null },
    tLensNear: { value: null },
  }
  const LENS_SCALE_GLSL = `
    uniform float uLensH, uLensDraw, uLensDisc, uLensMost, uLensNear;
    uniform vec4 uLensF, uLensV;
    uniform vec2 uLensSee, uLensPx, uLensHalf;`
  const LENS_GLSL =
    LENS_SCALE_GLSL +
    `
    uniform sampler2D tLensFar, tLensNear;
    vec2 lensUv(){ return gl_FragCoord.xy * uLensPx; }
    // the distance of a point y over the water, as the eye sees it: water brings what lies in it a quarter nearer
    float lensT(float y){ float f = uLensH / (uLensH + ${S(0.75 * DEPTH)}); return (uLensH / max(uLensH - y, 0.1) - f) / (1.0 - f); }
    float lensFocus(vec2 uv){
      vec2 p = abs((uv * 2.0 - 1.0) * uLensSee / uLensHalf);
      float f = uLensF.x + uLensF.y * smoothstep(uLensV.x, uLensV.y, p.y);
      f = mix(f, max(f, 1.0), uLensF.w * smoothstep(0.78, 0.96, p.x));
      return min(f + uLensF.z * max(p.y - uLensV.z, 0.0), uLensV.w);
    }
    // the radius a point's blur opens to: + in front of the focus, - behind it, 0 close to it
    float lensDisc(float t, float focus){ float d = t - focus; return clamp(sign(d) * max(abs(d) - 0.12, 0.0) * uLensDisc, -uLensMost, uLensMost); }
    // back to display values, whatever is blurred in front laid over
    vec4 lensShow(vec3 light, vec2 uv){
      if (uLensNear > 0.0) { vec4 n = texture2D(tLensNear, uv); light = light * (1.0 - n.a) + n.rgb; }
      return vec4(sqrt(clamp(light, 0.0, 1.0)), 1.0);
    }
    // the last step of a shader: its point's display colour and distance. Light adds up in linear light, so a colour is squared
    // for the blur, near enough
    vec4 lensOut(vec3 col, float t){
      if (uLensH <= 0.0) return vec4(col, 1.0);
      vec2 uv = lensUv();
      float d = lensDisc(t, lensFocus(uv));
      if (uLensDraw < 1.5) return vec4(col * col, d);
      float k = smoothstep(0.35, 1.25, abs(d));
      if (k + uLensNear == 0.0) return vec4(col, 1.0);
      return lensShow(k > 0.0 ? mix(col * col, texture2D(tLensFar, uv).rgb, k) : col * col, uv);
    }`
  function makeDaySky() {
    const w = 512,
      h = 256
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d')
    const sky = g.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, '#4f9fe0')
    sky.addColorStop(0.3, '#8ccbf2')
    sky.addColorStop(0.49, '#e6f5ff')
    sky.addColorStop(0.52, '#bfe6ee')
    sky.addColorStop(1, '#6cc4d2')
    g.fillStyle = sky
    g.fillRect(0, 0, w, h)
    const d = SUN
    const lu = (Math.atan2(d.z, d.x) / (2 * Math.PI) + 0.5) * w,
      lv = (Math.acos(d.y) / Math.PI) * h
    const L = g.createRadialGradient(lu, lv, 0, lu, lv, 18)
    L.addColorStop(0, 'rgba(255,252,240,1)')
    L.addColorStop(0.3, 'rgba(255,250,235,0.85)')
    L.addColorStop(1, 'rgba(255,250,235,0)')
    g.fillStyle = L
    g.fillRect(0, 0, w, h)
    const t = new THREE.CanvasTexture(c)
    t.mapping = THREE.EquirectangularReflectionMapping
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }
  const daySky = makeDaySky()
  function makeNightSky() {
    const w = 512,
      h = 256
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d')
    const sky = g.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, '#081322')
    sky.addColorStop(0.4, '#10233a')
    sky.addColorStop(0.5, '#1c3048')
    sky.addColorStop(1, '#0b2638')
    g.fillStyle = sky
    g.fillRect(0, 0, w, h)
    const d = SUN
    const lu = (Math.atan2(d.z, d.x) / (2 * Math.PI) + 0.5) * w,
      lv = (Math.acos(d.y) / Math.PI) * h
    const L = g.createRadialGradient(lu, lv, 0, lu, lv, 16)
    L.addColorStop(0, 'rgba(235,238,245,0.9)')
    L.addColorStop(0.3, 'rgba(200,210,230,0.45)')
    L.addColorStop(1, 'rgba(200,210,230,0)')
    g.fillStyle = L
    g.fillRect(0, 0, w, h)
    const t = new THREE.CanvasTexture(c)
    t.mapping = THREE.EquirectangularReflectionMapping
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }
  const nightSky = makeNightSky()
  class Water {
    constructor(renderer2) {
      this.renderer = renderer2
      const canFloat =
        renderer2.extensions.has('EXT_color_buffer_float') &&
        renderer2.extensions.has('OES_texture_float_linear')
      const opts = {
        type: canFloat ? THREE.FloatType : THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        depthBuffer: false,
        stencilBuffer: false,
      }
      this.a = new THREE.WebGLRenderTarget(SIM, SIM, opts)
      this.b = new THREE.WebGLRenderTarget(SIM, SIM, opts)
      this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
      this.scene = new THREE.Scene()
      const vert = `varying vec2 coord;
      void main(){ coord = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`
      this.dropMat = new THREE.ShaderMaterial({
        uniforms: {
          tInput: { value: null },
          center: { value: new THREE.Vector2() },
          radius: { value: 0.05 },
          strength: { value: 0.01 },
        },
        vertexShader: vert,
        fragmentShader: `precision highp float;
        const float PI = 3.141592653589793;
        uniform sampler2D tInput; uniform vec2 center; uniform float radius, strength;
        varying vec2 coord;
        void main(){
          vec4 info = texture2D(tInput, coord);
          vec2 diff = coord - (center * 0.5 + 0.5);
          float u = dot(diff, diff) / (radius * radius);
          if (u < 12.0) info.r += strength * (1.0 - u) * exp(-u);
          gl_FragColor = info;
        }`,
      })
      this.stepMat = new THREE.ShaderMaterial({
        uniforms: {
          tInput: { value: null },
          delta: { value: new THREE.Vector2(1 / SIM, 1 / SIM) },
          uStep: { value: 1 },
        },
        vertexShader: vert,
        fragmentShader: `precision highp float;
        uniform sampler2D tInput; uniform vec2 delta;
        uniform float uStep;             // this step's length: 1 is the tuned step
        varying vec2 coord;
        void main(){
          vec4 info = texture2D(tInput, coord);
          vec2 dx = vec2(delta.x, 0.0), dy = vec2(0.0, delta.y);
          vec2 n = texture2D(tInput, coord + dy).rg, so = texture2D(tInput, coord - dy).rg;
          vec2 e = texture2D(tInput, coord + dx).rg, w = texture2D(tInput, coord - dx).rg;
          vec2 ne = texture2D(tInput, coord + dx + dy).rg, nw = texture2D(tInput, coord - dx + dy).rg;
          vec2 se = texture2D(tInput, coord + dx - dy).rg, sw = texture2D(tInput, coord - dx - dy).rg;
          // the nine-point Laplacian of height (x) and velocity (y). The diagonals make it the same
          // in every direction, so a ring stays round; the old four-point one ran square and sat
          // exactly at its stability limit
          vec2 lap = (4.0 * (n + so + e + w) + (ne + nw + se + sw) - 20.0 * info.rg) / 6.0;
          // the height's curvature drives the vertical velocity. A trace of viscosity (lap.y) quiets
          // grid-scale chatter and barely touches a real ripple. The -r term pulls the level home;
          // the drop kernel is already volume-neutral.
          info.g += (0.5 * lap.x - 0.0009 * info.r + 0.004 * lap.y) * uStep;
          info.g *= pow(0.9958, uStep);   // damping, per step. Kia (v50 review): thicker water, so more than before
          info.r += info.g * uStep;
          // bleed energy at the rim so ripples die instead of reflecting into a grid
          vec2 edge = min(coord, 1.0 - coord);
          info.rg *= pow(mix(0.90, 1.0, smoothstep(0.0, 0.05, min(edge.x, edge.y))), uStep);
          gl_FragColor = info;
        }`,
      })
      this.normalMat = new THREE.ShaderMaterial({
        uniforms: {
          tInput: { value: null },
          delta: { value: new THREE.Vector2(1 / SIM, 1 / SIM) },
        },
        vertexShader: vert,
        fragmentShader: `precision highp float;
        uniform sampler2D tInput; uniform vec2 delta;
        varying vec2 coord;
        void main(){
          vec4 info = texture2D(tInput, coord);
          vec3 dx = vec3(delta.x * ${S(2 * POOL)}, texture2D(tInput, vec2(coord.x + delta.x, coord.y)).r - info.r, 0.0);
          vec3 dy = vec3(0.0, texture2D(tInput, vec2(coord.x, coord.y + delta.y)).r - info.r, delta.y * ${S(2 * POOL)});
          info.ba = normalize(cross(dy, dx)).xz;
          gl_FragColor = info;
        }`,
      })
      this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.dropMat)
      this.quad.frustumCulled = false
      this.scene.add(this.quad)
      const prev = renderer2.getRenderTarget()
      const prevColor = renderer2.getClearColor(new THREE.Color()),
        prevAlpha = renderer2.getClearAlpha()
      renderer2.setClearColor(0, 0)
      renderer2.setRenderTarget(this.a)
      renderer2.clear()
      renderer2.setRenderTarget(this.b)
      renderer2.clear()
      renderer2.setRenderTarget(prev)
      renderer2.setClearColor(prevColor, prevAlpha)
    }
    get texture() {
      return this.a.texture
    }
    _pass(mat) {
      this.quad.material = mat
      mat.uniforms.tInput.value = this.a.texture
      const prev = this.renderer.getRenderTarget()
      this.renderer.setRenderTarget(this.b)
      this.renderer.render(this.scene, this.cam)
      this.renderer.setRenderTarget(prev)
      const t = this.a
      this.a = this.b
      this.b = t
    }
    addDrop(x, z, radius, strength) {
      this.dropMat.uniforms.center.value.set(x / POOL, -z / POOL)
      this.dropMat.uniforms.radius.value = radius
      this.dropMat.uniforms.strength.value = strength
      this._pass(this.dropMat)
    }
    step(s = 1) {
      this.stepMat.uniforms.uStep.value = s
      this._pass(this.stepMat)
    }
    updateNormals() {
      this._pass(this.normalMat)
    }
  }
  const water = new Water(renderer)
  const TILT_DROP = 0.045
  const DRIFT_PUSH = 5
  const WAVE_THRUST = 11
  const DRIFT_DAMP = 0.972
  const FLOAT_Y = 0

  // Layout uses the actual water plane. Objects are ordered by landing time.
  const WORK_ORDER = works.map((w) => w.id)
  const TILES = [
    ...works.map(({ id, name }) => ({ id, name, kind: 'work' })),
    ...items.slice(0, 3).map((id) => ({ id, name: id, kind: id })),
  ].map((def) => ({ ...def, x: 0, z: 0 }))
  const TALL_TOP = 3,
    TALL_X = [-0.55, 0, 0.55, -0.55, 0, 0.55]
  const TILE_SPOTS = {
    wide: {
      ...Object.fromEntries(WORK_ORDER.map((id, i) => [id, [(i - 2.5) * 0.267, 0.64]])),
      about: [-0.75, -0.64],
      playground: [0, -0.66],
      guestbook: [0.75, -0.64],
    },
    tall: {
      ...Object.fromEntries(WORK_ORDER.map((id, i) => [id, [TALL_X[i], 0.66]])),
      about: [-0.55, -0.72],
      playground: [0, -0.72],
      guestbook: [0.55, -0.72],
    },
  }
  const ICON = 0.4
  function squircleShape(size, n) {
    const a = size / 2,
      sh = new THREE.Shape()
    const N = 96
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * Math.PI * 2
      const ct = Math.cos(t),
        st = Math.sin(t)
      const x = Math.sign(ct) * a * Math.pow(Math.abs(ct), 2 / n)
      const y = Math.sign(st) * a * Math.pow(Math.abs(st), 2 / n)
      if (i === 0) sh.moveTo(x, y)
      else sh.lineTo(x, y)
    }
    return sh
  }
  const surfaceLoader = new THREE.TextureLoader()
  function makeArt({ id }) {
    const tex = surfaceLoader.load('/icons/' + id + '.webp')
    tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4)
    return { tex }
  }
  const CLOUD_FADE = 0.5
  const CLOUD_GLSL = `
  float cloudAt(vec2 p){
    if (cloudOn < 0.01) return 0.0;              // cloudOn also fades them: out while a page is open
    vec2 l = (p - cloudRect.xy) / cloudRect.zw;
    vec2 fall = clamp((1.0 - abs(l)) * cloudRect.zw / ${S(CLOUD_FADE)}, 0.0, 1.0);
    float f = fall.x * fall.y;
    return f > 0.0 ? texture2D(cloudMap, l * 0.5 + 0.5).r * f * f * (3.0 - 2.0 * f) * cloudOn : 0.0;
  }`
  const cloudU = {
    cloudMap: { value: null },
    cloudRect: { value: new THREE.Vector4(0, 0, 1, 1) },
    cloudOn: { value: 0 },
  }
  const glassU = { ...cloudU, uCloudShift: { value: new THREE.Vector2() } }
  const rgb = (hex) => {
    const n = parseInt(hex.slice(1), 16)
    return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
  }
  const CLAY_VERT = `varying vec3 vN, vW; varying vec2 vL, vUv;
  void main(){
    vL = vec2(position.x, -position.z); vUv = uv;
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`
  const CLAY_FRAG = `precision highp float;
  uniform sampler2D tArt, cloudMap;
  uniform vec4 cloudRect;
  uniform float cloudOn, uArt, uArtRound, uHover, uUV, uLevel, uHold;
  uniform vec3 uColor, sun;
  uniform vec2 uArtHalf, shift;
  varying vec3 vN, vW; varying vec2 vL, vUv;
  ${CLOUD_GLSL}
  ${NIGHT_GLSL}
  ${LENS_GLSL}
  float rbox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main(){
    vec3 n = normalize(gl_FrontFacing ? vN : -vN);
    vec3 base = uUV > 0.5 ? texture2D(tArt, vUv).rgb : uColor;
    if (uArt > 0.5) {
      vec3 art = texture2D(tArt, clamp(vL / uArtHalf * 0.5 + 0.5, 0.003, 0.997)).rgb;
      // with a frame, the picture is printed on the top only, inside it; without one it runs over the edges
      float inArt = smoothstep(0.0,0.63,n.y);
      // Small highlights on the shoulder and a solid tinted sidewall.
      base = mix(art * 0.68, base, 0.39);
      base = mix(base, art, inArt);
    }
    // soft clay light: the sun wrapped round the form, the sky filling from above, a little sheen
    float wrap = clamp((dot(n, sun) + 0.45) / 1.45, 0.0, 1.0);
    vec3 col = base * (0.52 + 0.56 * wrap * wrap) * (0.9 + 0.1 * n.y);
    col += vec3(1.0, 0.98, 0.94) * 0.09 * pow(max(dot(reflect(-sun, n), vec3(0.0, 1.0, 0.0)), 0.0), 12.0);
    // at night the same colours under a faint moon, and the lit pool's blue on the sides that face the water
    vec3 colN = base * (0.40 + 0.24 * wrap * wrap) * (0.9 + 0.1 * n.y) + base * NIGHT_E * 1.4 * (1.0 - max(n.y, 0.0));
    col = mix(col, colN, uNight);
    col *= 1.0 + 0.06 * uHover;
    vec3 V = normalize(cameraPosition - vW);
    float gloss = pow(max(0.0,dot(reflect(-sun,n), V)), 24.0);
    if(uArt>0.5){
      col+=vec3(0.25,0.26,0.27)*gloss*(1.0-0.65*uNight);
      col+=vec3(0.16,0.19,0.21)*pow(1.0-max(dot(n,V),0.0),3.0);
    }
    float cl = cloudAt(vW.xz + shift);
    col *= 1.0 - 0.3 * cl;
    // below the waterline it is seen through the water: a pale haze of the pool's blue, thicker the
    // further down, and a thin bright line where the surface meets it
    float d = uLevel - vW.y;
    vec3 seen = mix(col * vec3(0.86, 0.95, 1.0), mix(vec3(0.56, 0.86, 0.96), vec3(0.18, 0.52, 0.70), uNight), clamp(0.18 + 3.0 * max(d, 0.0), 0.0, 0.6));
    col = mix(col, seen, smoothstep(-0.002, 0.004, d));
    // Its width is set on screen, a few pixels, since seen from above a side wall squashes any band
    // measured in world units to a hairline. At night a softer line of the pool's light
    float rim = 1.0 - smoothstep(0.0, 3.5 * fwidth(d) + 0.003, abs(d));
    col = mix(col, mix(vec3(1.0), vec3(0.62, 0.86, 1.0), uNight), mix(0.7, 0.5, uNight) * rim);
    gl_FragColor = lensOut(col, uLensH > 0.0 ? mix(lensT(d > 0.0 ? uLevel - 0.75 * d : vW.y), lensFocus(lensUv()), uHold) : 1.0);
  }`
  function clayMat({
    tex = null,
    color = '#FFFFFF',
    artHalf = new THREE.Vector2(ICON / 2, ICON / 2),
    artRound = 0,
    uvTex = null,
  } = {}) {
    return new THREE.ShaderMaterial({
      uniforms: {
        tArt: { value: tex || uvTex },
        uArt: { value: tex ? 1 : 0 },
        uArtHalf: { value: artHalf },
        uArtRound: { value: artRound },
        uUV: { value: uvTex ? 1 : 0 },
        uLevel: { value: 0 },
        uColor: { value: rgb(color) },
        uHover: { value: 0 },
        sun: { value: SUN.clone() },
        uNight: NIGHT,
        ...LENS_U,
        uHold: { value: 0 },
        shift: glassU.uCloudShift,
        cloudMap: cloudU.cloudMap,
        cloudRect: cloudU.cloudRect,
        cloudOn: cloudU.cloudOn,
      },
      vertexShader: CLAY_VERT,
      fragmentShader: CLAY_FRAG,
      blending: THREE.NoBlending,
    })
  }
  function smoothNormals(geo) {
    const p = geo.attributes.position.array,
      n = geo.attributes.normal.array,
      N = p.length / 3,
      slot = new Map(),
      at = new Int32Array(N),
      sum = []
    const q = (v) => {
      const r = Math.round(v * 1e4)
      return r === 0 && v < 0 ? 4e4 : r + 32768
    }
    for (let i = 0, k = 0; i < N; i++, k += 3) {
      const key = (q(p[k]) * 131072 + q(p[k + 1])) * 131072 + q(p[k + 2])
      let s = slot.get(key)
      if (s === void 0) {
        s = sum.length
        slot.set(key, s)
        sum.push(0, 0, 0)
      }
      at[i] = s
      sum[s] += n[k]
      sum[s + 1] += n[k + 1]
      sum[s + 2] += n[k + 2]
    }
    for (let i = 0, k = 0; i < N; i++, k += 3) {
      const s = at[i],
        x = sum[s],
        y = sum[s + 1],
        z = sum[s + 2],
        l = Math.hypot(x, y, z) || 1
      n[k] = x / l
      n[k + 1] = y / l
      n[k + 2] = z / l
    }
    geo.attributes.normal.needsUpdate = true
    return geo
  }
  function puffy(shape, t, b) {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: t - 2 * b,
      bevelEnabled: true,
      bevelThickness: b,
      bevelSize: b,
      bevelSegments: 8,
      curveSegments: 12,
    })
    geo.center()
    geo.rotateX(-Math.PI / 2)
    return smoothNormals(geo)
  }
  const CLAY_T = 0.28,
    CLAY_B = 0.03
  const clayTileGeo = puffy(squircleShape(ICON - 2 * CLAY_B, 4.2), CLAY_T, CLAY_B)

  const MODELS = {
    about: { url: '/pool/jiajie.glb', len: 0.62, figure: true },
    playground: { url: '/pool/duck.glb', len: 0.48 },
    guestbook: { url: '/pool/cloud.glb', len: 0.44 },
  }
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  async function loadModel({ url, len, figure }) {
    const { scene: group } = await loader.loadAsync(url)
    if (figure) {
      group.rotateX(-Math.PI / 2)
      group.rotateY(-0.105)
    }
    group.updateMatrixWorld(true)
    const bounds = new THREE.Box3().setFromObject(group, true)
    const center = bounds.getCenter(new THREE.Vector3())
    const size = bounds.getSize(new THREE.Vector3())
    const k = len / Math.max(size.x, size.z)
    const parts = []
    group.traverse((child) => {
      if (!child.isMesh) return
      const mat = child.material,
        tex = mat.map
      if (tex) tex.colorSpace = THREE.NoColorSpace
      const geo = child.geometry.clone()
      // Bake quantized glTF coordinates at floating-point precision. A translated
      // model can be well outside the normalised source range of [-1, 1].
      for (const key of ['position', 'normal']) {
        const attr = geo.getAttribute(key)
        if (!attr || !attr.normalized) continue
        const values = new Float32Array(3 * attr.count)
        for (let i = 0; i < attr.count; i++) {
          values[3 * i] = attr.getX(i)
          values[3 * i + 1] = attr.getY(i)
          values[3 * i + 2] = attr.getZ(i)
        }
        geo.setAttribute(key, new THREE.BufferAttribute(values, 3))
      }
      geo.applyMatrix4(child.matrixWorld)
      geo.translate(-center.x, -center.y, -center.z)
      geo.scale(k, k, k)
      // Keep the toy’s neck, hair and shoes above the moving waterline.
      if (figure) geo.translate(0, 0.047, 0)
      parts.push({ geo, tex, color: '#' + mat.color.getHexString() })
      child.geometry.dispose()
      mat.dispose()
    })
    return { parts, half: size.multiplyScalar(k / 2) }
  }
  const MASK_CELLS = 3,
    MASK_PAD = 1.3
  const MASK_AREA = {
    about: 0.1559927717470481,
    playground: 0.12411179828457332,
    guestbook: 0.09515068247715563,
  }
  const maskTex = new THREE.Texture()
  maskTex.minFilter = maskTex.magFilter = THREE.LinearFilter
  maskTex.generateMipmaps = false
  maskTex.flipY = false
  // Rasterize each model's actual top view once for sun occlusion. The
  // three cells move and rotate in world space with their corresponding mesh.
  const atlas = document.createElement('canvas')
  atlas.width = 384 * MASK_CELLS
  atlas.height = 384
  const masks = atlas.getContext('2d')
  masks.fillStyle = 'black'
  masks.fillRect(0, 0, atlas.width, atlas.height)
  maskTex.image = atlas
  function castSilhouette(parts, half, cell) {
    const size = atlas.height
    const path = new Path2D()
    for (const { geo } of parts) {
      const vertices = geo.getAttribute('position'),
        indices = geo.index
      const point = (i) => {
        const n = indices ? indices.getX(i) : i
        return [vertices.getX(n), vertices.getZ(n)]
      }
      for (let i = 0; i < (indices?.count ?? vertices.count); i += 3) {
        const [ax, az] = point(i),
          [bx, bz] = point(i + 1),
          [cx, cz] = point(i + 2)
        if ((bx - ax) * (cz - az) - (bz - az) * (cx - ax) >= 0) continue
        path.moveTo(ax, az)
        path.lineTo(bx, bz)
        path.lineTo(cx, cz)
        path.closePath()
      }
    }
    masks.save()
    masks.translate((cell + 0.5) * size, size * 0.5)
    masks.scale(size / (2 * half.x * MASK_PAD), size / (2 * half.z * MASK_PAD))
    masks.fillStyle = 'white'
    masks.filter = 'blur(6px)'
    masks.fill(path)
    masks.restore()
    maskTex.needsUpdate = true
  }
  function fitModel(g, model, cell) {
    const ud = g.userData
    return loadModel(model).then(({ parts, half }) => {
      if (disposed) {
        for (const p of parts) {
          p.geo.dispose()
          p.tex?.dispose()
        }
        return
      }
      for (const p of parts) {
        const m = clayMat(p.tex ? { uvTex: p.tex } : { color: p.color })
        m.side = THREE.DoubleSide
        m.uniforms.uHover.value = ud.hover
        ud.mats.push(m)
        const mesh = new THREE.Mesh(p.geo, m)
        mesh.raycast = () => {}
        mesh.renderOrder = FLOAT_ORDER
        g.add(mesh)
      }
      ud.hw0 = half.x
      ud.hd0 = half.z
      ud.thick = 2 * half.y
      ud.corner = Math.min(half.x, half.z) * 0.6
      ud.pickBox.geometry.dispose()
      ud.pickBox.geometry = new THREE.BoxGeometry(2 * half.x, 2 * half.y, 2 * half.z)
      castSilhouette(parts, half, cell)
      ud.mask = new THREE.Vector4(cell / MASK_CELLS, 0, 1 / MASK_CELLS, 1)
      ud.area = MASK_AREA[ud.app.id]
    })
  }
  const FLOAT_ORDER = 20
  const tileScene = new THREE.Group()
  scene.add(tileScene)
  const appTiles = []
  TILES.forEach((def, i) => {
    let g = new THREE.Group(),
      mats,
      art = null,
      hw = ICON / 2,
      hd = ICON / 2,
      corner = 0,
      thick = CLAY_T
    let pickBox = null
    if (MODELS[def.id]) {
      mats = []
      pickBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.2, 0.5),
        new THREE.MeshBasicMaterial({ visible: false }),
      )
      g.add(pickBox)
      hw = 0.2
      hd = 0.25
      corner = 0.15
      thick = 0.2
    } else {
      art = makeArt(def)
      const m = clayMat({ tex: art.tex })
      mats = [m]
      const mesh = new THREE.Mesh(clayTileGeo, m)
      mesh.renderOrder = FLOAT_ORDER
      g.add(mesh)
    }
    g.position.set(def.x, FLOAT_Y, def.z)
    g.userData = {
      app: def,
      isApp: true,
      home: new THREE.Vector2(def.x, def.z),
      art,
      mats,
      hover: 0,
      hw0: hw,
      hd0: hd,
      halfW: hw,
      halfD: hd,
      phase: 2.1 + i * 1.23,
      thick,
      corner,
      stop: 1,
      ox: 0,
      oz: 0,
      vx: 0,
      vz: 0,
      yaw: 0,
      vyaw: 0,
      hy: FLOAT_Y,
      slopeX: 0,
      slopeZ: 0,
      mass: 1,
      settle: 0,
      size: 1,
      state: 'float',
      pick: true,
      label: def.name,
      labelAlways: true,
      room: def.kind === 'guestbook' ? null : def.id,
      say: def.kind === 'guestbook',
      rest: new THREE.Vector2(def.x, def.z),
      pickBox,
      mask: null,
    }
    if (!reduceMotion) {
      const y0 = 2.3 + (i % 3) * 0.35
      Object.assign(g.userData, {
        state: 'fall',
        y: y0,
        y0,
        vy: 0,
        delay: 0.3 + i * 0.13,
        spin: (i % 2 ? 1 : -1) * (0.7 + 0.12 * i),
      })
      g.visible = false
    }
    tileScene.add(g)
    appTiles.push(g)
    if (MODELS[def.id])
      fitModel(g, MODELS[def.id], Object.keys(MODELS).indexOf(def.id)).catch((e) =>
        console.warn(def.id + ' model failed to load', e),
      )
  })
  const FALL_G = 7.5
  function updateFall(dt) {
    for (const b of appTiles) {
      const ud = b.userData
      if (ud.state !== 'fall') continue
      if (ud.delay > 0) {
        ud.delay -= dt
        continue
      }
      b.visible = true
      ud.vy -= FALL_G * dt
      ud.y += ud.vy * dt
      const left = Math.max(0, (ud.y - FLOAT_Y) / (ud.y0 - FLOAT_Y))
      ud.yaw = ud.spin * left * left
      if (ud.y <= FLOAT_Y) {
        const x = ud.home.x + ud.ox,
          z = ud.home.y + ud.oz,
          sp = Math.min(1, -ud.vy / 5)
        ud.y = ud.hy = FLOAT_Y
        ud.state = 'float'
        ud.yaw = 0
        ud.vyaw = 0
        ud.settle = 4
        water.addDrop(x, z, 0.05 * DROP_K * ud.size, -0.08 * sp)
        addRipple(x, z, -0.06 * sp)
      }
    }
  }
  const floaters = appTiles
  function layoutFloats() {
    const tall = portraitMode(),
      spots = TILE_SPOTS[tall ? 'tall' : 'wide']
    fitFloorText()
    appTiles.forEach((g) => {
      const ud = g.userData,
        sp = spots[ud.app.id]
      ud.rest.set(sp[0] * POOL_HALF.x, sp[1] * POOL_HALF.y)
    })
    if (tall) underFloorText()
    lensWords()
  }
  const UNDER_GAP = 0.17
  const DUCK_GAP = 0.3
  function underFloorText() {
    const ln = FT.lines,
      last = ln[ln.length - 1],
      prev = ln[ln.length - 2] || last
    const floorZ = (last.z + Math.max(0.08, (last.z - prev.z) * 0.5)) * FT.scale
    const rowZ = seenAt(floorZ) + UNDER_GAP + ICON * 0.5,
      rowZ2 = rowZ + ICON + DUCK_GAP
    for (const g of appTiles) {
      const ud = g.userData,
        i = WORK_ORDER.indexOf(ud.app.id)
      if (i >= 0)
        ud.rest.y = i < TALL_TOP ? Math.min(rowZ, POOL_HALF.y * 0.39) : Math.min(rowZ2, POOL_HALF.y * 0.73)
    }
  }
  const COARSE = IS_PHONE || devicePixelRatio <= 1.25
  const CAUSTIC_RES = COARSE ? 768 : 1024
  const causticsRT = new THREE.WebGLRenderTarget(CAUSTIC_RES, CAUSTIC_RES, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RedFormat,
    depthBuffer: false,
    type: THREE.HalfFloatType,
  })
  const causticsScene = new THREE.Scene()
  const causticsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const MAX_BLOCKS = TILES.length
  const CAUSTIC_GRID = COARSE ? 420 : 560

  function portraitMode() {
    return camera.aspect < 1 || (SCREEN.w < 685 && SCREEN.h > 450)
  }
  let language, FLOOR_WORDS, NAME, FLOOR_CJK
  const LOGO_H = 250
  function floorPieces(s) {
    return FLOOR_CJK ? s.match(/[^，、；：]+[，、；：]?/g) : s.split(' ')
  }
  function localize() {
    language = state.lang
    FLOOR_CJK = language === 'zh'
    FLOOR_WORDS = FLOOR_CJK
      ? ['你好，我是佳杰。', '我做智能硬件，也设计机器人学习平台。']
      : ['Hi, I’m Jiajie.', 'I design robot platforms and smart devices.']
    NAME = FLOOR_CJK ? '佳杰。' : 'Jiajie.'
    loadFloorFaces()
  }
  const TEXT_PPU = 512
  const TEXT_D = 0.04
  const TEXT_REACH = Math.ceil(TEXT_D * TEXT_PPU + 0.5) + 1
  const MOSAIC = 0.014
  const MAX_LINES = 4
  const faceOf = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim()
  const textFont = (weight, px, v) => `${weight} ${px}px ${faceOf(v)}`
  const FT = {
    tex: new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1),
    key: '',
    w: 1,
    h: 1,
    scale: 1,
    lines: [],
  }
  FT.tex.needsUpdate = true
  function drawFloorText(tall) {
    FT.inFace =
      !document.fonts ||
      [
        [700, FLOOR_WORDS[0]],
        [500, FLOOR_WORDS[1]],
      ].every(([w, s]) => document.fonts.check(textFont(w, 64, '--display'), s))
    const PPU = TEXT_PPU,
      m0 = document.createElement('canvas').getContext('2d')
    const S2 = 0.2
    m0.font = textFont(500, S2 * PPU, '--display')
    const SEP = FLOOR_CJK ? '' : ' '
    const words = floorPieces(FLOOR_WORDS[1]),
      n = Math.min(tall ? 3 : 2, words.length),
      widthOf = (ws) => m0.measureText(ws.join(SEP)).width
    let body = null,
      bodyW = Infinity
    ;(function split(start, k, acc) {
      if (k === 1) {
        const s = [...acc, words.slice(start)],
          w = Math.max(...s.map(widthOf))
        if (w < bodyW) {
          bodyW = w
          body = s.map((ws) => ws.join(SEP))
        }
        return
      }
      for (let e = start + 1; e <= words.length - k + 1; e++) split(e, k - 1, [...acc, words.slice(start, e)])
    })(0, n, [])
    m0.font = textFont(700, 100, '--display')
    const helloEm = m0.measureText(FLOOR_WORDS[0]).width / 100
    const S1 = Math.min(S2 * 2.1, (1.1 * bodyW) / PPU / helloEm)
    const lines = [
      { text: FLOOR_WORDS[0], size: S1, weight: 700, face: '--display' },
      ...body.map((text) => ({ text, size: S2, weight: 500, face: '--display' })),
    ]
    lines[0].base = S1 * 0.95
    for (let i = 1; i < lines.length; i++)
      lines[i].base =
        i === 1 ? lines[0].base + S1 * 0.32 + S2 * 1.05 : lines[i - 1].base + S2 * (FLOOR_CJK ? 1.5 : 1.3)
    const blockW = Math.max(helloEm * S1, bodyW / PPU),
      blockH = lines[lines.length - 1].base + S2 * 0.28
    const pad = Math.ceil(TEXT_D * PPU) + 2
    const W = Math.ceil(blockW * PPU) + 2 * pad,
      H = Math.ceil(blockH * PPU) + 2 * pad
    const cv = document.createElement('canvas')
    cv.width = W
    cv.height = H
    const g = cv.getContext('2d', { willReadFrequently: true })
    g.fillStyle = '#000'
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#fff'
    g.textAlign = 'center'
    g.textBaseline = 'alphabetic'
    for (const ln of lines) {
      g.font = textFont(ln.weight, ln.size * PPU, ln.face)
      g.fillText(ln.text, W / 2, pad + ln.base * PPU)
      ln.hw = g.measureText(ln.text).width / 2 / PPU
      ln.mid = pad + (ln.base - ln.size * 0.35) * PPU
    }
    const cv2 = document.createElement('canvas')
    cv2.width = W
    cv2.height = H
    const g2 = cv2.getContext('2d', { willReadFrequently: true })
    g2.drawImage(cv, 0, 0)
    const h0 = lines[0],
      base0 = pad + h0.base * PPU
    g.font = g2.font = textFont(h0.weight, h0.size * PPU, h0.face)
    const lineW = g.measureText(h0.text).width,
      preW = g.measureText(h0.text.slice(0, -NAME.length)).width
    g.textAlign = 'left'
    const nameM = g.measureText(NAME)
    g.textAlign = 'center'
    const nx0 = W / 2 - lineW / 2 + preW
    const ix0 = nx0 - nameM.actualBoundingBoxLeft,
      ix1 = nx0 + nameM.actualBoundingBoxRight
    const iy0 = base0 - nameM.actualBoundingBoxAscent,
      iy1 = base0 + nameM.actualBoundingBoxDescent
    g2.fillStyle = '#000'
    g2.fillRect(ix0 - 3, iy0 - 3, ix1 - ix0 + 6, iy1 - iy0 + 6)
    const T = MOSAIC * PPU,
      toTile = (v, c) => Math.round((v - c) / T)
    const rows = Math.max(6, Math.round((iy1 - iy0) / T)),
      per = rows / LOGO_H
    const cols = Math.max(12, Math.round((ix1 - ix0) / T))
    const gy1 = toTile(iy1, H / 2),
      gy0 = gy1 - rows
    const gx0 = toTile((ix0 + ix1) / 2, W / 2) - Math.round(cols / 2)
    const bw = Math.max(2, Math.floor((cols - 5 * Math.max(1, Math.round(21 * per))) / 6))
    const spare = Math.max(5, cols - 6 * bw),
      gBase = Math.floor(spare / 5),
      gExtra = spare - 5 * gBase
    const gaps = [0, 1, 2, 3, 4].map((i) => gBase + ([2, 0, 4, 1, 3].indexOf(i) < gExtra ? 1 : 0))
    const colX = [0]
    for (let i = 0; i < 5; i++) colX.push(colX[i] + bw + gaps[i])
    const vy = (u) => Math.round(u * per)
    const armTop = vy(111),
      low = vy(132),
      vGap = low - armTop
    const blocks = [
      [colX[0], 0, bw, rows],
      [colX[1], 0, bw, armTop],
      [colX[1], low, bw, rows - low],
      [colX[2], low - vGap - bw, bw, bw],
      [colX[2], low, bw, rows - low],
      [colX[3], low, bw, rows - low],
      [colX[4], low, bw, rows - low],
      [colX[5], rows - bw, bw, bw],
    ]
    g2.fillStyle = '#fff'
    for (const [tx, ty, tw, th] of blocks) {
      const px = W / 2 + (gx0 + tx) * T,
        py = H / 2 + (gy0 + ty) * T
      g2.fillRect(px, py, tw * T, th * T)
    }
    FT.name = {
      x0: (ix0 - W / 2) / PPU,
      x1: (ix1 - W / 2) / PPU,
      z: ((iy0 + iy1) / 2 - H / 2) / PPU,
    }
    const line = new Uint8Array(H)
    for (let y = 0; y < H; y++) {
      let li = 0
      for (let k = 1; k < lines.length; k++)
        if (Math.abs(y - lines[k].mid) < Math.abs(y - lines[li].mid)) li = k
      line[y] = Math.round((li / (MAX_LINES - 1)) * 255)
    }
    const job = { W, H, line, px: g.getImageData(0, 0, W, H).data, logo: null }
    {
      const all = blocks
        .map(([tx, ty, tw, th]) => [
          W / 2 + (gx0 + tx) * T,
          H / 2 + (gy0 + ty) * T,
          W / 2 + (gx0 + tx + tw) * T,
          H / 2 + (gy0 + ty + th) * T,
        ])
        .concat([[ix0 - 3, iy0 - 3, ix1 + 3, iy1 + 3]])
      const E = 2 * (TEXT_REACH + 2),
        x0 = Math.max(0, Math.floor(Math.min(...all.map((r) => r[0]))) - E),
        y0 = Math.max(0, Math.floor(Math.min(...all.map((r) => r[1]))) - E)
      const w = Math.min(W, Math.ceil(Math.max(...all.map((r) => r[2]))) + E) - x0,
        h = Math.min(H, Math.ceil(Math.max(...all.map((r) => r[3]))) + E) - y0
      job.logo = { x0, y0, w, h, px: g2.getImageData(x0, y0, w, h).data }
    }
    FT.w = W / 2 / PPU
    FT.h = H / 2 / PPU
    FT.lines = lines.map((ln) => ({ z: (ln.mid - H / 2) / PPU, hw: ln.hw }))

    const show = (out) => {
      const tex = new THREE.DataTexture(out, W, H, THREE.RGBAFormat, THREE.UnsignedByteType)
      tex.minFilter = tex.magFilter = THREE.LinearFilter
      tex.generateMipmaps = false
      tex.needsUpdate = true
      FT.tex.dispose()
      waterMat.uniforms.textTex.value = FT.tex = tex
    }
    if (mapWorker) mapWorker.terminate()
    if (window.Worker && !reduceMotion) {
      try {
        const worker = (mapWorker = new Worker(new URL('./mosaic.worker.js', import.meta.url), {
          type: 'module',
        }))
        function finish(out) {
          worker.terminate()
          if (worker === mapWorker && !disposed) {
            mapWorker = null
            show(out)
          }
        }
        worker.onmessage = ({ data }) => finish(data)
        worker.onerror = () => finish(floorMap(job))
        worker.postMessage(job)
        return
      } catch {
        mapWorker = null
      }
    }
    show(floorMap(job))
  }
  function fitFloorText() {
    const tall = portraitMode(),
      key = [language, tall ? 'tall' : 'wide', faceOf('--display')].join('|')
    if (key !== FT.key) {
      FT.key = key
      drawFloorText(tall)
    }
    const fh = waterMat.uniforms.floorHalf.value,
      mx = tall ? 0.15 : 0.45,
      mz = tall ? 0.6 : 0.5
    FT.scale = Math.min(1.3, (fh.x - mx) / FT.w, (fh.y - mz) / FT.h, tall ? (fh.y * 0.255) / FT.h : 1.3)
    waterMat.uniforms.textRect.value.set(0, 0, FT.w * FT.scale, FT.h * FT.scale)
    waterMat.uniforms.textScale.value = FT.scale
  }
  function loadFloorFaces() {
    if (!document.fonts) return
    Promise.all([
      document.fonts.load(textFont(700, 64, '--display'), FLOOR_WORDS[0]),
      document.fonts.load(textFont(500, 64, '--display'), FLOOR_WORDS[1]),
    ])
      .then(() => {
        if (!disposed && FT.key && !FT.inFace) {
          FT.key = ''
          layoutFloats()
        }
      })
      .catch(() => {})
  }

  // The hover layer uses the same two-way tile dissolve and refraction as text.
  const FLOOR_WORKS = Object.fromEntries(works.map((w) => [w.id, [w.name, w.category]]))
  const FLOOR_VIDEO = Object.fromEntries(works.map((w) => [w.id, { aspect: 16 / 9 }]))
  const FLOOR_VIDEO_LINE = false
  const FLOOR_VIDEO_FILL = 0.8
  const FLOOR_VIDEO_WIDE = 0.6
  const FLOOR_VIDEO_NAME = 0.7
  const ALT_TURN = 0.45
  const ALT_HOLD = 0.2
  const ALT = {
    maps: {},
    key: '',
    want: null,
    held: 0,
    a: { id: null, mix: 0 },
    b: { id: null, mix: 0 },
    blank: new THREE.DataTexture(new Uint8Array([255, 0, 255, 255]), 1, 1),
  }
  ALT.blank.needsUpdate = true
  function drawWorkText(id) {
    const [name, line] = FLOOR_WORKS[id],
      tall = portraitMode(),
      CJK = /[㐀-鿿]/.test(line),
      vid = FLOOR_VIDEO[id]
    const PPU = TEXT_PPU,
      m0 = document.createElement('canvas').getContext('2d'),
      SEP = CJK ? '' : ' '
    const pieces = CJK ? line.match(/[^，、；：。]+[，、；：。]?/g) : line.split(' ')
    const S2 = 0.2
    m0.font = textFont(500, S2 * PPU, '--display')
    const n = Math.min(tall ? 3 : 2, pieces.length),
      widthOf = (ws) => m0.measureText(ws.join(SEP)).width
    let body = null,
      bodyW = Infinity
    ;(function split(start, k, acc) {
      if (k === 1) {
        const s = [...acc, pieces.slice(start)],
          w = Math.max(...s.map(widthOf))
        if (w < bodyW) {
          bodyW = w
          body = s.map((ws) => ws.join(SEP))
        }
        return
      }
      for (let e = start + 1; e <= pieces.length - k + 1; e++)
        split(e, k - 1, [...acc, pieces.slice(start, e)])
    })(0, n, [])
    m0.font = textFont(700, 100, '--display')
    const nameEm = m0.measureText(name).width / 100
    let S1 = Math.min(S2 * 2.1, (1.1 * bodyW) / PPU / nameEm)
    const gapOf = (s12, s22) => [s12 * 0.95, s12 * 0.95 + s12 * 0.32 + s22 * 1.05]
    if (vid && !FLOOR_VIDEO_LINE) body = []
    let blockW = Math.max(nameEm * S1, bodyW / PPU),
      blockH = gapOf(S1, S2)[1] + (body.length - 1) * S2 * (CJK ? 1.5 : 1.3) + S2 * 0.28
    const pad = Math.ceil(TEXT_D * PPU) + 2
    let fit = Math.min(1, (2 * FT.w - (2 * pad) / PPU) / blockW, (2 * FT.h - (2 * pad) / PPU) / blockH),
      vtext = null
    if (vid) {
      S1 = 0.4 * FLOOR_VIDEO_NAME
      blockW = Math.max(nameEm * S1, body.length ? bodyW / PPU : 0)
      blockH = body.length
        ? gapOf(S1, S2)[1] + (body.length - 1) * S2 * (CJK ? 1.5 : 1.3) + S2 * 0.28
        : S1 * 0.95
      fit = Math.min(1, (2 * FT.w - (2 * pad) / PPU) / blockW)
      vtext = {
        blockH: blockH * fit,
        inkTop: S1 * 0.23 * fit,
        inkH: (blockH - S1 * 0.23) * fit,
        gap: S2 * 0.5 * fit,
      }
    }
    const s1 = S1 * fit,
      s2 = S2 * fit
    blockW *= fit
    blockH *= fit
    const lines = [
      { text: name, size: s1, weight: 700 },
      ...body.map((text) => ({ text, size: s2, weight: 500 })),
    ]
    lines[0].base = s1 * 0.95
    for (let i = 1; i < lines.length; i++)
      lines[i].base = i === 1 ? gapOf(s1, s2)[1] : lines[i - 1].base + s2 * (CJK ? 1.5 : 1.3)
    const W = Math.ceil(blockW * PPU) + 2 * pad,
      H = Math.ceil(blockH * PPU) + 2 * pad
    const cv = document.createElement('canvas')
    cv.width = W
    cv.height = H
    const g = cv.getContext('2d', { willReadFrequently: true })
    g.fillStyle = '#000'
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#fff'
    g.textAlign = 'center'
    g.textBaseline = 'alphabetic'
    for (const ln of lines) {
      g.font = textFont(ln.weight, ln.size * PPU, '--display')
      g.fillText(ln.text, W / 2, pad + ln.base * PPU)
    }
    const N = W * H,
      q = edgeMap(g.getImageData(0, 0, W, H).data, W, H),
      out = new Uint8Array(N * 4)
    for (let i = 0; i < N; i++) {
      out[i * 4] = q[i]
      out[i * 4 + 3] = 255
    }
    const tex = new THREE.DataTexture(out, W, H, THREE.RGBAFormat, THREE.UnsignedByteType)
    tex.minFilter = tex.magFilter = THREE.LinearFilter
    tex.generateMipmaps = false
    tex.needsUpdate = true
    return { tex, w: W / 2 / PPU, h: H / 2 / PPU, vtext }
  }
  function videoLayout(m, aspect) {
    const k = FT.scale,
      T = m.vtext,
      textH = T.inkH * k,
      gap = T.gap * k,
      pad = ((Math.ceil(TEXT_D * TEXT_PPU) + 2) / TEXT_PPU) * k
    const F = waterMat.uniforms.floorHalf.value
    // Preserve a clear gap between the preview and the three floating controls.
    const fill = portraitMode() ? FLOOR_VIDEO_FILL : 0.54
    const R = F.y * fill
    const wMax = 2 * F.x * FLOOR_VIDEO_WIDE
    let s = 1,
      vh = Math.min(2 * R - textH - gap, wMax / aspect)
    if (vh < 1.4 * textH) {
      s = (2 * R) / (2.4 * textH + gap)
      vh = Math.min(1.4 * textH * s, wMax / aspect)
    }
    const top = -(s * (textH + gap) + vh) / 2
    return {
      z: top + s * ((T.blockH * k) / 2 - T.inkTop * k),
      k: s,
      box: {
        z: top + s * (textH + gap) + vh / 2,
        hw: (vh * aspect) / 2,
        hh: vh / 2,
      },
    }
  }
  function workMap(id) {
    if (ALT.key !== FT.key) {
      for (const m of Object.values(ALT.maps)) m.tex.dispose()
      ALT.maps = {}
      ALT.key = FT.key
    }
    return ALT.maps[id] || (ALT.maps[id] = drawWorkText(id))
  }
  function updateWorkWords(dt) {
    const U = waterMat.uniforms,
      A = ALT.a,
      B = ALT.b
    const ud = hovered && hovered.userData,
      app = ud && ud.app
    const now = app && FLOOR_WORKS[app.id] && VIEW.mode === 'home' && PTR.kind !== 'touch' ? app.id : null
    if (now) (ALT.want = now), (ALT.held = 0)
    else if (ALT.want && (ALT.held += dt) > ALT_HOLD) ALT.want = null
    if (ALT.key !== FT.key && A.id) (A.id = B.id = null), (A.mix = B.mix = 0)
    const want = ALT.want,
      step = reduceMotion ? 1 : dt / ALT_TURN
    const up = (s) => {
        s.mix = Math.min(1, s.mix + step)
      },
      down = (s) => {
        s.mix = Math.max(0, s.mix - step)
      }
    if (!A.id || (A.mix === 0 && want !== A.id)) {
      A.id = want
      B.id = null
      B.mix = 0
    }
    if (!want) {
      down(A)
      B.mix = Math.min(B.mix, A.mix)
    } else if (want === A.id) {
      up(A)
      down(B)
    } else if (!B.id || want === B.id) {
      B.id = want
      up(B)
    } else down(B)
    if (B.id && B.mix === 0 && want !== B.id) B.id = null
    if (B.id && B.mix === 1) {
      A.id = B.id
      A.mix = 1
      B.id = null
      B.mix = 0
    }
    if (!A.id) A.mix = 0
    const put = (s, tex, rect) => {
      if (!s.id) return
      const m = workMap(s.id),
        v = FLOOR_VIDEO[s.id],
        L = v ? (m.lay = videoLayout(m, v.aspect)) : { z: 0, k: 1 }
      U[tex].value = m.tex
      U[rect].value.set(0, L.z, m.w * FT.scale * L.k, m.h * FT.scale * L.k)
    }
    put(A, 'altTex', 'altRect')
    put(B, 'altTex2', 'altRect2')
    const ease = (s) => (s.id ? s.mix * s.mix * (3 - 2 * s.mix) : 0)
    U.altMix.value = ease(A)
    U.altMix2.value = ease(B)
    updateFloorVideo(step)
  }
  const FV = {}
  const FV_LAND = 0.4
  function updateFloorVideo(step) {
    const U = waterMat.uniforms,
      A = ALT.a,
      B = ALT.b

    for (const s of [A, B]) {
      if (!s.id || FV[s.id]) continue
      const tex = surfaceLoader.load('/projects/' + s.id + '.webp')
      FV[s.id] = { tex, mix: 0 }
      if (s.id === 'projecto' && !reduceMotion) {
        const video = document.createElement('video')
        video.loop = video.playsInline = video.muted = true
        video.src = '/projects/projecto/videos/v5_s.mp4'
        FV[s.id].video = video
        FV[s.id].movie = new THREE.VideoTexture(video)
      }
    }
    for (const [id, f] of Object.entries(FV)) {
      const slot = id === A.id ? A : id === B.id ? B : null
      if (f.video) {
        if (slot && !state.paused && !reduceMotion) {
          if (f.video.paused && !f.blocked)
            f.video.play().catch(() => {
              f.blocked = true
            })
        } else if (!f.video.paused) f.video.pause()
      }
      f.ready = !!f.tex.image
      f.mix = slot && f.ready ? Math.min(1, f.mix + step) : Math.max(0, f.mix - step)
    }
    U.vidR.value = (Math.max(POOL_R.value - LIP, 0.004) * (HOME_Y + DEPTH / 1.333)) / HOME_Y
    for (const [s, n] of [
      [A, ''],
      [B, '2'],
    ]) {
      const f = FV[s.id],
        mix = f && f.ready ? Math.min(f.mix, s.mix) : 0
      U['vidMix' + n].value = mix * mix * (3 - 2 * mix)

      if (!mix) continue
      U['vidTex' + n].value = f.video?.readyState >= 2 && !reduceMotion ? f.movie : f.tex
      const b = workMap(s.id).lay.box
      U['vidRect' + n].value.set(-b.hw, b.z - b.hh, b.hw, b.z + b.hh)
    }
  }
  const TEXT_GLSL = `
    uniform sampler2D textTex;
    uniform vec4 textRect;                 // the map on the floor: its centre (x, z) and half size
    uniform float textScale;               // the map's size against the size it was drawn at
    uniform float lineRise[${MAX_LINES}];  // how far each line has come up, 0 to 1
    uniform float logoMix;                 // 0: the name in letters; 1: the logo. Between, tiles turn at random
    uniform sampler2D altTex;              // a work's name and line, on the cursor over its float (FLOOR_WORKS)
    uniform vec4 altRect;
    uniform float altMix;                  // 0: the hello; 1: the work. Between, tiles turn at random
    uniform sampler2D altTex2;             // the next work, turning straight from that one (updateWorkWords)
    uniform vec4 altRect2;
    uniform float altMix2;
    uniform sampler2D vidTex, vidTex2;     // the slots' works' videos, a's and b's (FLOOR_VIDEO, updateFloorVideo), read in screenAt
    uniform vec4 vidRect, vidRect2;        // their boxes on the floor: x0, z0, x1, z1
    uniform float vidMix, vidMix2;         // how far their tiles have turned in (0: no video in that slot)
    uniform float vidR;                    // their corners' radius on the floor (updateFloorVideo)
    const float TEXT_D = ${S(TEXT_D)};
    const float MOSAIC = ${S(MOSAIC)};
    // the words at floor point p: x, the signed distance to the nearest letter's edge (negative
    // inside, reaching out to TEXT_D); y, the line it belongs to
    vec2 textAt(vec2 p, float logo){
      vec2 l = (p - textRect.xy) / textRect.zw;
      if (abs(l.x) >= 1.0 || abs(l.y) >= 1.0) return vec2(TEXT_D * textScale, 0.0);
      vec4 t = texture2D(textTex, l * 0.5 + 0.5);
      return vec2((mix(t.r, t.b, logo) * 2.0 - 1.0) * TEXT_D * textScale, floor(t.g * ${MAX_LINES - 1}.0 + 0.5));
    }
    // a work's words at p, as textAt's x: the first slot's, or the next one's (two)
    float altAt(vec2 p, bool two){
      vec2 l = (p - (two ? altRect2.xy : altRect.xy)) / (two ? altRect2.zw : altRect.zw);
      if (abs(l.x) >= 1.0 || abs(l.y) >= 1.0) return TEXT_D * textScale;
      float r = two ? texture2D(altTex2, l * 0.5 + 0.5).r : texture2D(altTex, l * 0.5 + 0.5).r;
      return (r * 2.0 - 1.0) * TEXT_D * textScale;
    }
    float riseOf(float i){ return i < 0.5 ? lineRise[0] : i < 1.5 ? lineRise[1] : i < 2.5 ? lineRise[2] : lineRise[3]; }
    // the mosaic: square tiles on a grid. A tile whose centre lies inside a letter is dark blue, set in
    // pale grout, each a shade apart from the next; a line's tiles turn up at random as it comes in
    vec3 mosaicAt(vec2 p, vec3 alb){
      float m = MOSAIC * textScale;
      vec2 cell = floor(p / m);
      vec2 hs = fract(sin(vec2(dot(cell, vec2(12.9898, 78.233)), dot(cell, vec2(39.3468, 11.135)))) * 43758.5453);
      // each tile turns from the word to the logo at its own moment as logoMix runs from 0 to 1
      float turn = fract(hs.x * 17.13 + hs.y * 5.71);
      // and from the hello to a work, at a moment of its own; from that work to the next at the same moment
      float wt = fract(hs.y * 13.71 + hs.x * 3.19);
      bool two = wt < altMix2 * 1.02 - 0.01;
      if (two || wt < altMix * 1.02 - 0.01) {
        if (altAt((cell + 0.5) * m, two) > 0.0) return alb;
      } else {
        vec2 t = textAt((cell + 0.5) * m, step(turn, logoMix * 1.02 - 0.01));
        if (t.x > 0.0) return alb;
        if (hs.x >= riseOf(t.y)) return alb;
      }
      vec2 f = fract(p / m), e = min(f, 1.0 - f);
      float tile = smoothstep(0.05, 0.16, min(e.x, e.y));
      return mix(alb * 0.93, vec3(0.06, 0.16, 0.30) * (0.86 + 0.28 * hs.y), tile);
    }`
  const CHOP_SCALE = 1.7
  const CHOP_WAVES = [
    [8, 34, 0],
    [31, 22, 1.3],
    [54, 27, 2.1],
    [79, 36, 0.4],
    [101, 39, 4],
    [124, 24, 2.7],
    [148, 29, 5.1],
    [170, 31, 0.9],
  ]
  const CHOP_GLSL = `
    uniform float uT, uChop;
    vec2 chop(vec2 p){
      vec2 s = vec2(0.0);
${CHOP_WAVES.map(([deg, k0, ph]) => {
  const a = (deg * Math.PI) / 180,
    k = k0 / CHOP_SCALE,
    d = `vec2(${S(Math.cos(a))}, ${S(Math.sin(a))})`
  return `      s += ${d} * ${S(1.35 / k)} * cos(dot(p, ${d}) * ${S(k)} - uT * ${S(0.6 * Math.sqrt(k))} + ${S(ph)});`
}).join('\n')}
      return s * uChop;
    }`
  const FLOOR_HIT_GLSL = `
    const float IOR = 1.0 / 1.333;
    const float POOL = ${S(POOL)};
    const float DEPTH = ${S(DEPTH)};
    uniform sampler2D water; uniform vec3 light;
    uniform float uFocal, uSimGain;
    ${CHOP_GLSL}
    vec3 toFloor(vec3 origin, vec3 dir){ return origin + dir * ((-origin.y - DEPTH) / dir.y); }
    // where the sunlight through grid point xy (in -1..1) lands on the floor
    vec3 floorHit(vec2 xy){
      vec4 info = texture2D(water, xy * 0.5 + 0.5);
      info.ba *= uSimGain;   // the sim runs hot; tame its slope before refracting
      info.ba += chop(xy * POOL);
      vec2 slope = clamp(info.ba, vec2(-0.999), vec2(0.999));
      float sl = min(dot(slope, slope), 0.999);
      vec3 normal = normalize(vec3(slope.x, sqrt(max(0.001, 1.0 - sl)), slope.y));
      vec3 flatRay = refract(-light, vec3(0.0, 1.0, 0.0), IOR);
      vec3 surface = vec3(xy.x * POOL, 0.0, -xy.y * POOL);
      vec3 flatHit = toFloor(surface, flatRay);
      vec3 bentHit = toFloor(surface + vec3(0.0, info.r, 0.0), refract(-light, normal, IOR));
      return flatHit + (bentHit - flatHit) * uFocal;
    }`
  const causticsU = {
    water: { value: null },
    light: { value: LIGHT.clone() },
    uT: { value: 0 },
    uChop: { value: 0.6 },
    uFocal: { value: 1 },
    uSimGain: { value: 0.5 },
    tLand: { value: null },
    uFrom: { value: new THREE.Vector2() },
  }
  const LANDS = true && renderer.extensions.has('EXT_color_buffer_float')
  const landRT = LANDS
    ? new THREE.WebGLRenderTarget(CAUSTIC_GRID + 3, CAUSTIC_GRID + 3, {
        type: THREE.FloatType,
        format: THREE.RGFormat,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        depthBuffer: false,
      })
    : null
  if (LANDS) causticsU.tLand.value = landRT.texture
  const landMat = new THREE.ShaderMaterial({
    uniforms: causticsU,
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `precision highp float;
    ${FLOOR_HIT_GLSL}
    void main(){ gl_FragColor = vec4(floorHit((gl_FragCoord.xy - 1.5) * (2.0 / ${CAUSTIC_GRID}.0) - 1.0).xz, 0.0, 1.0); }`,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
  })
  const causticsMat = new THREE.ShaderMaterial({
    uniforms: causticsU,
    vertexShader: `
    attribute float band;
    uniform vec2 uFrom;              // the first grid point drawn
    varying float vLight;
    #define H (2.0 / ${CAUSTIC_GRID}.0)
    #if ${LANDS ? 1 : 0}
      const float POOL = ${S(POOL)};
      const float DEPTH = ${S(DEPTH)};
      const float IOR = 1.0 / 1.333;
      uniform vec3 light;
      uniform highp sampler2D tLand;     // said out loud: left to itself a phone may read it at half the precision
      vec2 landAt(vec2 g){ return texelFetch(tLand, ivec2(g) + 1, 0).xy; }
    #else
      ${FLOOR_HIT_GLSL}
      vec2 landAt(vec2 g){ return floorHit(g * H - 1.0).xz; }
    #endif
    void main(){
      // How much light gathers here: the area a grid cell covered on the floor with flat water,
      // over the area it covers now, measured at this vertex from its neighbours. Per vertex, so
      // it blends smoothly across each triangle; reading it per triangle (dFdx in the fragment
      // shader) made each triangle one flat value, and the web showed as blurry little squares.
      vec2 g = min(uFrom + position.xy + vec2(band, 0.0), vec2(${CAUSTIC_GRID}.0));
      vec2 a = landAt(g + vec2(1.0, 0.0)) - landAt(g - vec2(1.0, 0.0)), b = landAt(g + vec2(0.0, 1.0)) - landAt(g - vec2(0.0, 1.0));
      float newArea = abs(a.x * b.y - a.y * b.x);
      float flatArea = (2.0 * H * POOL) * (2.0 * H * POOL);
      vLight = clamp(flatArea / max(newArea, 1e-7), 0.0, 4.0);
      vec3 flatRay = refract(-light, vec3(0.0, 1.0, 0.0), IOR);
      vec2 clip = (landAt(g) + flatRay.xz / flatRay.y * DEPTH) / POOL;
      gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
    }`,
    fragmentShader: `precision highp float;
    varying float vLight;
    void main(){ gl_FragColor = vec4(vLight, 0.0, 0.0, 1.0); }`,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  const BAND = 16
  const causticsGeo = new THREE.InstancedBufferGeometry()
  {
    const n = BAND + 1,
      at = new Float32Array(n * (CAUSTIC_GRID + 1) * 3),
      ix = new Uint16Array(BAND * CAUSTIC_GRID * 6)
    for (let y = 0, o = 0; y <= CAUSTIC_GRID; y++)
      for (let x = 0; x < n; x++) {
        at[o++] = x
        at[o++] = y
        o++
      }
    for (let y = 0, o = 0; y < CAUSTIC_GRID; y++)
      for (let x = 0; x < BAND; x++) {
        const ll = y * n + x,
          lr = ll + 1,
          ul = ll + n,
          ur = ul + 1
        ix[o++] = ul
        ix[o++] = ll
        ix[o++] = ur
        ix[o++] = ll
        ix[o++] = lr
        ix[o++] = ur
      }
    causticsGeo.setAttribute('position', new THREE.BufferAttribute(at, 3))
    causticsGeo.setIndex(new THREE.BufferAttribute(ix, 1))
    causticsGeo.setAttribute(
      'band',
      new THREE.InstancedBufferAttribute(
        Float32Array.from({ length: Math.ceil(CAUSTIC_GRID / BAND) }, (_, i) => i * BAND),
        1,
      ),
    )
  }
  const causticsMesh = new THREE.Mesh(causticsGeo, causticsMat)
  causticsMesh.frustumCulled = false
  causticsScene.add(causticsMesh)
  const causticsTmp = causticsRT.clone()
  causticsRT.texture.wrapS = causticsRT.texture.wrapT = THREE.MirroredRepeatWrapping
  const causticsBlurMat = new THREE.ShaderMaterial({
    uniforms: { src: { value: null }, dir: { value: new THREE.Vector2() } },
    vertexShader: `varying vec2 coord;
    void main(){ coord = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `precision highp float;
    uniform sampler2D src; uniform vec2 dir;
    varying vec2 coord;
    void main(){
      float c = texture2D(src, coord).r * 0.2270270270
              + (texture2D(src, coord + dir * 1.3846153846).r + texture2D(src, coord - dir * 1.3846153846).r) * 0.3162162162
              + (texture2D(src, coord + dir * 3.2307692308).r + texture2D(src, coord - dir * 3.2307692308).r) * 0.0702702703;
      gl_FragColor = vec4(c, 0.0, 0.0, 1.0);
    }`,
    depthTest: false,
    depthWrite: false,
  })
  const causticsBlurScene = new THREE.Scene()
  const causticsBlurQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), causticsBlurMat)
  causticsBlurQuad.frustumCulled = false
  causticsBlurScene.add(causticsBlurQuad)
  const CAUSTIC_BEND = 0.45,
    CAUSTIC_EDGE = 0.8
  const causticNeed = new THREE.Vector4(),
    causticHas = new THREE.Vector4(1, 1, -1, -1)
  function aimCaustics() {
    const fh = waterMat.uniforms.floorHalf.value,
      X = Math.max(POOL_HALF.x, fh.x),
      Z = Math.max(POOL_HALF.y, fh.y)
    let x0 = -X,
      x1 = X,
      z0 = -Z,
      z1 = Z
    if (VIEW.mode === 'room') {
      const c = camFor(VIEW.room),
        hz = HOME_Y * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)
      const ex = wallFoot(hz * camera.aspect, HOME_Y) + CAUSTIC_EDGE,
        ez = wallFoot(hz, HOME_Y) + CAUSTIC_EDGE
      x0 = Math.max(x0, c.x - ex)
      x1 = Math.min(x1, c.x + ex)
      z0 = Math.max(z0, c.z - ez)
      z1 = Math.min(z1, c.z + ez)
    }
    const kx = (SUN_IN_WATER.x / SUN_IN_WATER.y) * DEPTH,
      kz = (SUN_IN_WATER.z / SUN_IN_WATER.y) * DEPTH,
      in1 = (v) => THREE.MathUtils.clamp(v / POOL, -1, 1)
    causticNeed.set(
      in1(x0 + Math.min(kx, 0)),
      in1(-z1 - Math.max(kz, 0)),
      in1(x1 + Math.max(kx, 0)),
      in1(-z0 - Math.min(kz, 0)),
    )
  }
  function causticPart(rt, more) {
    const n = rt.width,
      N = causticNeed,
      x = Math.max(0, Math.floor((N.x * 0.5 + 0.5) * n) - more),
      y = Math.max(0, Math.floor((N.y * 0.5 + 0.5) * n) - more)
    rt.scissor.set(
      x,
      y,
      Math.min(n, Math.ceil((N.z * 0.5 + 0.5) * n) + more) - x,
      Math.min(n, Math.ceil((N.w * 0.5 + 0.5) * n) + more) - y,
    )
    rt.scissorTest = true
  }
  function drawCaustics(due) {
    aimCaustics()
    const N = causticNeed,
      has = causticHas
    if (!due && has.x <= N.x && has.y <= N.y && has.z >= N.z && has.w >= N.w) return
    has.copy(N)
    causticsU.water.value = water.texture
    const m = CAUSTIC_BEND / POOL + 20 / CAUSTIC_RES,
      cell = (v) => THREE.MathUtils.clamp(((v + 1) * CAUSTIC_GRID) / 2, 0, CAUSTIC_GRID)
    const x0 = Math.floor(cell(N.x - m)),
      y0 = Math.floor(cell(N.y - m)),
      x1 = Math.ceil(cell(N.z + m)),
      y1 = Math.ceil(cell(N.w + m)),
      bands = Math.ceil((x1 - x0) / BAND)
    causticsU.uFrom.value.set(x0, y0)
    causticsGeo.instanceCount = bands
    causticsGeo.setDrawRange(0, (y1 - y0) * BAND * 6)
    const pass = causticsBlurQuad
    if (LANDS) {
      landRT.scissor.set(x0, y0, Math.min(CAUSTIC_GRID, x0 + bands * BAND) - x0 + 3, y1 - y0 + 3)
      landRT.scissorTest = true
      pass.material = landMat
      renderer.autoClear = false
      renderer.setRenderTarget(landRT)
      renderer.render(causticsBlurScene, causticsCam)
      pass.material = causticsBlurMat
    }
    causticPart(causticsRT, 9)
    renderer.setRenderTarget(causticsRT)
    renderer.autoClear = true
    renderer.setClearColor(0, 1)
    renderer.render(causticsScene, causticsCam)
    renderer.autoClear = false
    const u = causticsBlurMat.uniforms
    u.src.value = causticsRT.texture
    u.dir.value.set(1 / causticsRT.width, 0)
    causticPart(causticsTmp, 5)
    renderer.setRenderTarget(causticsTmp)
    renderer.render(causticsBlurScene, causticsCam)
    u.src.value = causticsTmp.texture
    u.dir.value.set(0, 1 / causticsRT.height)
    causticPart(causticsRT, 1)
    renderer.setRenderTarget(causticsRT)
    renderer.render(causticsBlurScene, causticsCam)
    renderer.setRenderTarget(null)
    renderer.setClearColor(921617, 1)
    renderer.autoClear = true
  }
  const waterMat = new THREE.ShaderMaterial({
    uniforms: {
      water: { value: null },
      caustics: { value: causticsRT.texture },
      eye: { value: new THREE.Vector3() },
      sky: { value: daySky },
      skyN: { value: nightSky },
      uNight: NIGHT,
      ...LENS_U,
      lampP: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) },
      lampD: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) },
      sun: { value: SUN.clone() },
      sunColor: { value: SUN_COLOR.clone() },
      poolHalf: { value: POOL_HALF },
      uDepth: { value: DEPTH },
      floorHalf: { value: new THREE.Vector2(1.9, 1.2) },
      poolR: POOL_R,
      uT: { value: 0 },
      uChop: { value: 0.6 },
      textTex: { value: FT.tex },
      textRect: { value: new THREE.Vector4(0, 0, 1, 1) },
      textScale: { value: 1 },
      lineRise: { value: new Array(MAX_LINES).fill(0) },
      logoMix: { value: 0 },
      altTex: { value: ALT.blank },
      altRect: { value: new THREE.Vector4(0, 0, 1, 1) },
      altMix: { value: 0 },
      altTex2: { value: ALT.blank },
      altRect2: { value: new THREE.Vector4(0, 0, 1, 1) },
      altMix2: { value: 0 },
      vidTex: { value: ALT.blank },
      vidRect: { value: new THREE.Vector4() },
      vidMix: { value: 0 },
      vidR: { value: 0.04 },
      vidTex2: { value: ALT.blank },
      vidRect2: { value: new THREE.Vector4() },
      vidMix2: { value: 0 },
      cloudMap: cloudU.cloudMap,
      cloudRect: cloudU.cloudRect,
      cloudOn: cloudU.cloudOn,
      blockCenters: {
        value: Array.from({ length: MAX_BLOCKS }, () => new THREE.Vector3(999, 999, 999)),
      },
      blockHalfs: {
        value: Array.from({ length: MAX_BLOCKS }, () => new THREE.Vector3(0.001, 0.001, 0.001)),
      },
      blockTurn: {
        value: Array.from({ length: MAX_BLOCKS }, () => new THREE.Vector2(1, 0)),
      },
      blockFloor: {
        value: Array.from({ length: MAX_BLOCKS }, () => new THREE.Vector3(999, 999, 0)),
      },
      blockShape: {
        value: Array.from({ length: MAX_BLOCKS }, () => new THREE.Vector2(0, 1)),
      },
      maskMap: { value: maskTex },
      blockMask: {
        value: Array.from({ length: MAX_BLOCKS }, () => new THREE.Vector4()),
      },
      blockCount: { value: 0 },
      projTex: { value: null },
      projCenter: { value: new THREE.Vector2(99, 99) },
      projHalf: { value: new THREE.Vector2(0.3, 0.19) },
      projYaw: { value: 0 },
      projAmt: { value: 0 },
      projCrop: { value: new THREE.Vector2(1, 1) },
    },
    blending: THREE.NoBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
    uniform vec2 poolHalf;
    varying vec3 vFlat;
    void main(){
      vFlat = vec3(position.x * (poolHalf.x + 0.05), 0.0, -position.y * (poolHalf.y + 0.05));
      gl_Position = projectionMatrix * modelViewMatrix * vec4(vFlat, 1.0);
    }`,
    fragmentShader: `precision highp float;
    const float IOR = 1.0 / 1.333;
    const float POOL = ${S(POOL)};
    uniform float uDepth;              // how deep this pool is: the big one 1.5, the little one shallow
    #define DEPTH uDepth
    uniform sampler2D water, caustics, sky, skyN;
    uniform vec3 lampP[6], lampD[6];
    uniform vec3 eye, sun, sunColor;
    uniform vec2 poolHalf, floorHalf;
    uniform float poolR;
    uniform sampler2D cloudMap;
    uniform vec4 cloudRect;
    uniform float cloudOn;
    uniform vec3 blockCenters[${MAX_BLOCKS}];
    uniform vec3 blockHalfs[${MAX_BLOCKS}];
    uniform vec2 blockTurn[${MAX_BLOCKS}];
    uniform vec3 blockFloor[${MAX_BLOCKS}];
    uniform vec2 blockShape[${MAX_BLOCKS}];
    uniform vec4 blockMask[${MAX_BLOCKS}];
    uniform sampler2D maskMap;
    uniform int blockCount;   // x: a rounded block's corner radius (0: an icon's squircle); y: how much sun its body stops
    uniform sampler2D projTex;
    uniform vec2 projCenter, projHalf, projCrop;
    uniform float projYaw, projAmt;
    ${NIGHT_GLSL}
    ${LENS_GLSL}
    ${TEXT_GLSL}
    // the projected loop at floor point p: its colour, and how much of it lands there (soft-cornered,
    // turned with its tile)
    vec4 projectionAt(vec2 p){
      if (projAmt < 0.002) return vec4(0.0);
      vec2 q = p - projCenter;
      float c = cos(projYaw), s = sin(projYaw);
      vec2 l = vec2(q.x * c - q.y * s, q.x * s + q.y * c) / projHalf;
      vec2 a = abs(l);
      if (a.x > 1.05 || a.y > 1.05) return vec4(0.0);
      vec2 d = max(a - 0.84, 0.0);
      float edge = 1.0 - smoothstep(0.1, 0.17, length(d));
      return vec4(texture2D(projTex, vec2(l.x, -l.y) * projCrop * 0.5 + 0.5).rgb, edge * projAmt);
    }
    ${CHOP_GLSL}
    vec3 skyTex(vec2 uv){
      vec3 c = uNight < 0.999 ? texture2D(sky, uv).rgb : vec3(0.0);   // one look-up by day or by night, two only between
      return uNight > 0.001 ? mix(c, texture2D(skyN, uv).rgb, uNight) : c;
    }
    vec3 skyAt(vec3 d){ return skyTex(vec2(atan(d.z, d.x) / 6.2831853 + 0.5, 1.0 - acos(clamp(d.y, -1.0, 1.0)) / 3.1415927)); }
    varying vec3 vFlat;                // this point of the still surface
    const float DISPLACE = 0.28;       // the surface is read from its normals, not its height
    const float CEILING = 0.030;       // it may never rise past this, so nothing floating on it can be swallowed, whatever the sim does

    // Bright light rolls off instead of clipping flat. Each channel rolls off on its own, which
    // turns the brightest blue toward cyan and white, the way sunlit water burns out; a fifth of
    // it rolls off by the brightest channel instead, which keeps the hue, so the lit floor stays
    // azure rather than going turquoise
    vec3 shoulder(vec3 x){
      const float K = 0.78;
      vec3 over = max(x - K, 0.0);
      vec3 each = min(x, vec3(K)) + over / (1.0 + over / (1.0 - K));
      float m = max(max(x.r, x.g), x.b);
      float om = max(m - K, 0.0);
      vec3 hue = x * ((min(m, K) + om / (1.0 + om / (1.0 - K))) / max(m, 1e-4));
      return mix(each, hue, 0.2);
    }

    // Light under the water. SW is the sun's direction once it has crossed the surface.
    const vec3 SKY_E = vec3(0.28, 0.58, 0.64);          // the sky's share, arriving from everywhere
    vec3 skyE(){ return mix(SKY_E, NIGHT_E, uNight); }  // at night the lit water's own glow takes its place
    const vec3 SW = vec3(${SUN_IN_WATER.toArray()
      .map((v) => v.toFixed(7))
      .join(', ')});
    // The lamps (night): three a side, set into the two long walls a third of the way down, each facing straight out
    // n: brightest straight out of a lamp, falling off softly with distance, so the pool is lit everywhere and no
    // corner goes dark (rgb). On a wall (lens 1) the lamps set into it also show, round lenses: a warm core and a soft
    // halo, how much in a
    vec4 lampsAt(vec3 p, vec3 n, float lens){
      vec3 sum = vec3(0.0); float glow = 0.0;
      for (int i = 0; i < 6; i++){
        vec3 v = lampP[i] - p;
        float d2 = dot(v, v);
        vec3 l = v * inversesqrt(max(d2, 1e-4));
        sum += max(dot(n, l), 0.0) * (0.35 + 0.65 * max(dot(-l, lampD[i]), 0.0)) / (1.0 + 1.1 * d2);
        if (lens > 0.0 && dot(n, lampD[i]) > 0.5) glow += 0.75 * exp(-d2 / 0.0035) + 0.22 * exp(-d2 / 0.03);
      }
      return vec4(LAMP * LAMP_I * sum, glow);
    }
    // the caustic ratio where the sun reaches a point under water (on the floor, or on top of the
    // mark a little above it): 1 for flat water
    float floorLight(vec3 p){
      vec2 uv = (p.xz + SW.xz / SW.y * (-p.y)) / POOL;
      uv = vec2(uv.x, -uv.y) * 0.5 + 0.5;
      return texture2D(caustics, uv).r;             // mirrored past the map's edge (see causticsRT)
    }
    // the floats' shadows: walk from this point up the sun's ray to each float's height and test
    // its footprint, turned as it is turned, in its own shape. All of them are glass. An icon's
    // tile stops the sun only where the icon is set inside it, so its shadow is the icon's,
    // soft-edged; the mark's clear blocks stop little of it. The clear rims gather a faint ring of
    // light onto the floor (y). Under an icon only skylight is left, and no caustics
    // one float's part in that, q from the middle of its shadow: x multiplies into the shade, y adds to the ring. It is handed the
    // float's numbers, not its place in the list: WebGL 1 lets only a loop itself look a list up
    vec2 shadowOf(vec2 q, vec2 hb, vec2 turn, vec4 mask, vec2 shape){
      hb = max(hb, vec2(1e-3));
      vec2 l = vec2(q.x * turn.x - q.y * turn.y, q.x * turn.y + q.y * turn.x);
      float sq;
      if (mask.z > 0.0) {       // a model: its own outline, seen from above and softened
        vec2 mu = l / (hb * ${S(MASK_PAD)}) * 0.5 + 0.5;
        float m = (mu.x > 0.0 && mu.x < 1.0 && mu.y > 0.0 && mu.y < 1.0) ? texture2D(maskMap, mask.xy + mu * mask.zw).r : 0.0;
        sq = (0.5 - m) * 0.44;          // full shadow inside, none outside, the same soft edge as the shapes
      } else if (shape.x > 0.0) {      // a rounded block, measured against its narrow half
        vec2 qq = abs(l) - hb + shape.x;
        sq = (length(max(qq, 0.0)) + min(max(qq.x, qq.y), 0.0) - shape.x) / min(hb.x, hb.y);
      } else {                          // an icon's squircle; the icon starts inside the rim
        vec2 a = abs(l) / hb;
        sq = pow(pow(a.x, 4.2) + pow(a.y, 4.2), 1.0 / 4.2) - 1.0;      // 0 on the tile's edge
      }
      return vec2(mix(1.0, 1.0 - 0.9 * shape.y, 1.0 - smoothstep(-0.14, 0.08, sq)), (1.7 - 0.7 * shape.y) * exp(-pow((sq + 0.07) / 0.16, 2.0)));
    }
    vec2 floatShadow(vec3 p){
      const vec3 sw = SW;
      float shade = 1.0, ring = 0.0;
      for (int i = 0; i < ${MAX_BLOCKS}; i++){
        if (i >= blockCount) break;
        vec2 q = p.xz + sw.xz * ((blockCenters[i].y - p.y) / sw.y) - blockCenters[i].xz;
        if (dot(q, q) > blockFloor[i].z) continue;                       // far from this one
        vec2 s = shadowOf(q, blockHalfs[i].xz, blockTurn[i], blockMask[i], blockShape[i]);
        shade *= s.x; ring += s.y;
      }
      return vec2(shade, ring);
    }
    // the same on the floor, where nearly all of it is asked for
    vec2 floorShadow(vec2 p){
      float shade = 1.0, ring = 0.0;
      for (int i = 0; i < ${MAX_BLOCKS}; i++){
        if (i >= blockCount) break;
        vec2 q = p - blockFloor[i].xy;
        if (dot(q, q) > blockFloor[i].z) continue;
        vec2 s = shadowOf(q, blockHalfs[i].xz, blockTurn[i], blockMask[i], blockShape[i]);
        shade *= s.x; ring += s.y;
      }
      return vec2(shade, ring);
    }
    // is the sun's way up from this point blocked by a wall? (the walls reach the surface). Cast
    // from where each wall meets the floor, as if it stood upright there: cast from the lip of a
    // leaning wall, the shadow strip on the floor grew by the lean
    float wallShadow(vec3 p){
      const vec3 sw = SW;
      vec2 s = p.xz + sw.xz * (-p.y / sw.y);            // where that ray leaves the water
      vec2 inPool = floorHalf - abs(s);
      return smoothstep(-0.03, 0.05, min(inPool.x, inPool.y));
    }
    // 0.55 in small cells it was too loud, at 0.38 the water stopped looking clear
    float web(float r){ return 1.0 + (clamp(r, 0.55, 3.0) - 1.0) * 0.62; }
    // how much cloud shadow lies on the floor at p: the guestbook's lines, soft-edged
    ${CLOUD_GLSL}
    float cloudMask(vec2 p){ return cloudAt(p); }
    // how much of the sun gets past that much cloud (only skylight is left in a cloud's shadow)
    float cloudSun(float m){ return 1.0 - 0.92 * m; }
    // and how much of the sky. Where the sun reaches (reach 1) a cloud takes a little of the sky
    // as well. Where it does not (a wall turned from the sun, the strip a wall shades, the floor
    // under a tile) the sky is all the light there is, so the cloud takes more of it; otherwise a
    // on the way in as well as on the way out)
    float cloudSky(float m, float reach){ return 1.0 - mix(0.65, 0.3, clamp(reach, 0.0, 1.0)) * m; }
    // at night the lamps outshine the moon, so a line's shadow takes the lamps' light too, or it would barely show
    float cloudLamp(float m){ return 1.0 - 0.7 * m; }

    vec3 plaster(vec3 p){
      float mottle = 1.0 + 0.05 * sin(p.x * 3.4 + p.z * 2.1) + 0.04 * sin(p.x * -2.3 + p.z * 4.4 + 1.7);
      return vec3(0.86, 0.95, 0.97) * mottle;
    }
    // the floor at p, the words laid into it in mosaic
    vec3 floorAt(vec3 p){
      float L = floorLight(p);
      vec3 alb = mosaicAt(p.xz, plaster(p));
      // a soft darkening into the corners where the floor meets the walls
      vec2 toWall = floorHalf - abs(p.xz);
      float ao = mix(0.72, 1.0, smoothstep(0.0, 0.35, min(toWall.x, toWall.y)));
      vec2 fs = floorShadow(p.xz);
      float past = wallShadow(p), reach = fs.x * past, cm = cloudMask(p.xz);
      vec3 E = sunColor * (web(L) * 0.95 * reach + 0.07 * fs.y * past) * cloudSun(cm) + skyE() * cloudSky(cm, reach);
      // at night the lamps, a little shaded under each float, and the guestbook's lines thrown on as light
      if (uNight > 0.001) E += uNight * lampsAt(p, vec3(0.0, 1.0, 0.0), 0.0).rgb * mix(1.0, fs.x, 0.6) * cloudLamp(cm);
      return alb * E * ao;
    }
    // n points into the pool
    vec3 wallAt(vec3 p, vec3 n){
      const vec3 sw = SW;
      float lambert = max(0.0, dot(n, sw));
      // light reaches the wall through the same moving surface; take the floor's web where the
      // sun's ray through this point lands, fading toward the top, where it has not focused yet
      vec3 pf = p - sw * ((p.y + DEPTH) / sw.y);
      float L = floorLight(pf);
      float k = clamp(-p.y / DEPTH, 0.0, 1.0);          // 0 at the surface, 1 at the floor
      float focus = mix(1.0, web(L), k);
      float ao = mix(0.72, 1.0, smoothstep(0.0, 0.35, p.y + DEPTH));
      vec3 albedo = vec3(0.30, 0.86, 0.96);             // painted pool-blue, so it reads azure even just under the surface
      // a cloud's line climbs a wall straight out from the floor, as far up it as the sun's slant
      // under water carries a shadow. The same on every wall, so a line comes in over the right
      // and top walls just as it leaves over the left and bottom ones (on a wall turned from the
      // sun no real shadow lands; this one is for the eye)
      float cm = cloudMask(p.xz - n.xz * (abs(sw.xz) / sw.y) * (p.y + DEPTH));
      float lit = floatShadow(p).x * wallShadow(p);
      vec3 E = sunColor * focus * lambert * 1.1 * lit * cloudSun(cm) + skyE() * (0.8 + 0.2 * (1.0 - k)) * cloudSky(cm, lambert / 0.3 * lit);
      vec3 glow = vec3(0.0);
      if (uNight > 0.001) {
        vec4 lt = lampsAt(p, n, 1.0);
        E += uNight * lt.rgb * cloudLamp(cm);
        glow = LAMP * lt.a * uNight;   // the lenses shine on their own, not lit by anything
      }
      return albedo * E * ao + glow;
    }
    // What the water does to light on its way: it absorbs red first, green next, and glows with
    // Absorbing green faster than blue keeps it from drifting turquoise. The glow builds at one
    // rate for every channel: built per channel, it came out green-heavy, and dark things on the
    // floor (the logo) read teal instead of navy
    vec3 throughWater(vec3 c, float viewLen, float depth){
      float L = viewLen + depth / max(SW.y, 0.3);
      // at night the lamps' light alone would come out violet-blue (hue 213): the water lets a little more green through,
      vec3 T = exp(-mix(vec3(0.52, 0.27, 0.07), vec3(0.52, 0.15, 0.07), uNight) * L);
      return c * T + mix(vec3(0.02, 0.26, 0.38), NIGHT_GLOW, uNight) * (1.0 - exp(-0.35 * L));
    }

    // how far along a ray the wall it is heading for lies, on one axis. The wall on side s (+1 or
    // -1) is the plane s*x + lean*y = lip: at the surface it stands at the lip, and it reaches
    // lip + lean*DEPTH at the floor
    float wallT(float p, float py, float r, float ry, float lip, float lean){
      float s = r >= 0.0 ? 1.0 : -1.0;
      float den = s * r + lean * ry;
      return den > 1e-5 ? (lip - s * p - lean * py) / den : 1e9;
    }

    // a rounded rectangle: signed distance (negative inside) and the outward way at p
    float sdRB(vec2 p, vec2 h, float r){ vec2 q = abs(p) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
    vec2 outRB(vec2 p, vec2 h, float r){ vec2 q = abs(p) - h + r;
      vec2 g = (q.x > 0.0 && q.y > 0.0) ? normalize(q) : (q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0)); return g * sign(p); }
    float lensGrain(){ return (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; }   // a hair of noise: a smooth blur shows no bands
    // is a blurred float near p (from the camera's middle)? Its soft edge shows some of the water behind it
    bool lensNearBy(vec2 p){
      if (uLensNear == 0.0) return false;
      for (int i = 0; i < ${MAX_BLOCKS}; i++) {
        if (i >= blockCount) break;
        vec3 c = blockCenters[i];
        float up = uLensH / max(uLensH - c.y, 0.2);          // one still falling looks bigger, and further out
        if (distance(p, (c.xz - eye.xz) * up) < (length(blockHalfs[i].xz) + 0.1) * up) return true;
      }
      return false;
    }
    // A work's video on the floor (FLOOR_VIDEO): its colour seen along a ray coming down through the surface at from, and
    // through flat water, a tenth of the waves' bend kept so it still lives under water but its type never breaks up; it
    // keeps its own colours, a touch cooler by day, a touch lit at night like a screen; the web of light crosses it at a
    // quarter and the floats' and clouds' shadows at a third. It comes in tile by tile on the words' grid, at their
    // per-tile moments, each tile the sharp video under it, set in the floor's grout (floorC) until it has landed
    vec4 screenAt(vec3 from, vec3 incoming, vec2 bent, vec3 floorC){
      vec3 rf = refract(incoming, vec3(0.0, 1.0, 0.0), IOR);
      vec2 p = mix((from + rf * ((-DEPTH - from.y) / min(rf.y, -1e-4))).xz, bent, 0.1);
      // each slot's video where its box covers p (its corners round as the pool's), read before any tile turns away, for
      // clean mipmaps
      float d = 1.0, d2 = 1.0;
      vec3 v = vec3(0.0), v2 = vec3(0.0);
      if (vidMix > 0.0) {
        d = sdRB(p - (vidRect.xy + vidRect.zw) * 0.5, (vidRect.zw - vidRect.xy) * 0.5, vidR);
        vec2 uv = (p - vidRect.xy) / (vidRect.zw - vidRect.xy);
        if (d <= 0.003) v = texture2D(vidTex, vec2(uv.x, 1.0 - uv.y)).rgb;
      }
      if (vidMix2 > 0.0) {
        d2 = sdRB(p - (vidRect2.xy + vidRect2.zw) * 0.5, (vidRect2.zw - vidRect2.xy) * 0.5, vidR);
        vec2 uv = (p - vidRect2.xy) / (vidRect2.zw - vidRect2.xy);
        if (d2 <= 0.003) v2 = texture2D(vidTex2, vec2(uv.x, 1.0 - uv.y)).rgb;
      }
      if (min(d, d2) > 0.003) return vec4(0.0);
      float m = MOSAIC * textScale;
      vec2 cell = floor(p / m);
      vec2 hs = fract(sin(vec2(dot(cell, vec2(12.9898, 78.233)), dot(cell, vec2(39.3468, 11.135)))) * 43758.5453);
      float wt = fract(hs.y * 13.71 + hs.x * 3.19);            // the moment mosaicAt turns this tile
      bool two = wt < altMix2 * 1.02 - 0.01;                   // the slot this tile shows (mosaicAt's choice)
      if (!two && wt >= altMix * 1.02 - 0.01) return vec4(0.0);
      if (two) { d = d2; v = v2; }
      if (d > 0.003) return vec4(0.0);
      float landed = (two ? vidMix2 : vidMix) * ${S(1.02 + FV_LAND)} - 0.01 - wt;  // how far the turn has run since this tile came
      if (landed < 0.0) return vec4(0.0);
      vec3 fp = vec3(p.x, -DEPTH, p.y);
      float sh = floorShadow(p).x * cloudSun(cloudMask(p));
      // the web at a quarter and the shadows at a third over a dark picture, less over a light one: on CourierVerse's
      float lum = dot(v, vec3(0.3, 0.59, 0.11));
      v *= mix(1.0, web(floorLight(fp)), 0.25 * (1.0 - uNight) * (1.0 - 0.75 * lum)) * mix(1.0, sh, 0.33 * (1.0 - 0.6 * lum));
      v = v * mix(vec3(0.93, 0.98, 1.0), vec3(1.05, 1.08, 1.12), uNight) + vec3(0.0, 0.012, 0.025);
      vec2 f = fract(p / m), e = min(f, 1.0 - f);
      float tile = smoothstep(0.05, 0.16, min(e.x, e.y));
      v = mix(floorC, v, max(tile, clamp(landed / ${S(FV_LAND)}, 0.0, 1.0)));   // the grout fades as it lands
      return vec4(v, 1.0 - smoothstep(-0.003, 0.003, d));
    }
    void main(){
      // the water ends at its walls, under the coping's rounded edge: past that lies the deck,
      // drawn underneath; the corners are rounded (POOL_R). A wave moves that edge by a hair, so close to it the wave decides
      float edge = sdRB(vFlat.xz, poolHalf - ${S(LIP)}, max(poolR - ${S(LIP)}, 0.004));
      if (edge > 0.02) discard;
      vec3 incoming = normalize(vFlat - eye);
      vec2 lean = (floorHalf - poolHalf) / DEPTH;
      // Through the lens most of this water is out of focus, and a blur needs no fine picture under it: every point is worked
      // phones and computers too). Which of the two is told from still water, before anything costly
      if (uLensH > 0.0 && edge < -0.02) {
        vec3 r0 = refract(incoming, vec3(0.0, 1.0, 0.0), IOR);
        float t0 = min(-DEPTH / min(r0.y, -1e-4), min(wallT(vFlat.x, 0.0, r0.x, r0.y, poolHalf.x, lean.x), wallT(vFlat.z, 0.0, r0.z, r0.y, poolHalf.y, lean.y)));
        vec2 uv = lensUv();
        float d0 = abs(lensDisc(lensT(0.75 * r0.y * max(t0, 0.0)), lensFocus(uv)));
        if (uLensDraw > 1.5) { if (d0 > 2.2) { gl_FragColor = lensShow(texture2D(tLensFar, uv).rgb, uv); gl_FragColor.rgb += lensGrain(); return; } }
        else if (d0 < 0.01 && !lensNearBy(vFlat.xz - eye.xz)) { gl_FragColor = vec4(0.04, 0.48, 0.87, 0.0); return; }   // sharp: never read, the pool's own blue
      }
      // where the eye's line meets the waves: their height under the still point, then once more from where that lands
      const vec2 TO_SIM = vec2(0.5, -0.5) / POOL;
      vec3 down = (vFlat - eye) / eye.y;
      vec4 info = texture2D(water, vFlat.xz * TO_SIM + 0.5);
      info = texture2D(water, (eye + down * (eye.y - min(info.r * DISPLACE, CEILING))).xz * TO_SIM + 0.5);
      vec3 vPos = eye + down * (eye.y - min(info.r * DISPLACE, CEILING));
      if (edge > -0.02 && sdRB(vPos.xz, poolHalf - ${S(LIP)}, max(poolR - ${S(LIP)}, 0.004)) > 0.0) discard;
      vec2 chopS = chop(vec2(vPos.x, -vPos.z));
      info.ba += ${S(0.25 / CHOP_SCALE)} * chopS;      // the same chop, faintly, on the surface itself
      vec3 normal = normalize(vec3(info.b, sqrt(max(0.0, 1.0 - dot(info.ba, info.ba))), info.a));
      vec3 waveN = normal;
      // a normal may never turn its back on the camera
      normal = normalize(normal + (-incoming) * max(0.0, 0.25 - dot(normal, -incoming)) * 1.5);

      // under the surface the ray meets the floor (or the mark standing on it) or one of the four
      // walls. The far walls lean out a little as they go down (see resize), so that from above
      // every wall shows the same height; they are lit as if upright, the lean is only for that
      vec3 rd = refract(incoming, normal, IOR);
      float tF = (-DEPTH - vPos.y) / min(rd.y, -1e-4);
      float tX = wallT(vPos.x, vPos.y, rd.x, rd.y, poolHalf.x, lean.x);
      float tZ = wallT(vPos.z, vPos.y, rd.z, rd.y, poolHalf.y, lean.y);
      float t = max(min(tF, min(tX, tZ)), 0.0);
      bool onWall = t < tF;
      vec3 wn = tX < tZ ? vec3(-sign(rd.x), 0.0, 0.0) : vec3(0.0, 0.0, -sign(rd.z));
      // in a corner the wall is a quarter round, met before the square corner would be: where the ray's
      // end lands in a corner's square, step along the ray by the distance to the rounded wall instead
      vec3 hc = vPos + rd * t;
      vec2 hAt = poolHalf + lean * max(0.0, -hc.y);
      if (abs(hc.x) > hAt.x - max(poolR, ${S(LIP + 0.004)}) && abs(hc.z) > hAt.y - max(poolR, ${S(LIP + 0.004)})) {
        float tt = 0.0, sp = max(length(rd.xz), 1e-3);
        for (int i = 0; i < 24; i++) {
          vec3 q = vPos + rd * tt;
          float d = -sdRB(q.xz, poolHalf + lean * max(0.0, -q.y), max(poolR, ${S(LIP + 0.004)}));
          if (d < 2e-4) break;
          tt += d / sp;
        }
        if (tt < t) {
          t = tt; onWall = true;
          vec3 q = vPos + rd * t;
          vec2 o = outRB(q.xz, poolHalf + lean * max(0.0, -q.y), max(poolR, ${S(LIP + 0.004)}));
          wn = vec3(-o.x, 0.0, -o.y);
        }
      }
      vec3 hit = vPos + rd * t;
      vec3 below = onWall ? wallAt(hit, wn) : floorAt(hit);
      below = throughWater(below, t, -hit.y);
      if (vidMix + vidMix2 > 0.0 && !onWall) { vec4 sv = screenAt(vPos, incoming, hit.xz, below); below = mix(below, sv.rgb, sv.a); }
      // where a tile casts its project's loop, the floor dims to the tile's shadow and the picture
      // shows in it, bent by the same waves; the water tints it only lightly, so it stays legible
      if (!onWall) {
        vec4 pj = projectionAt(hit.xz);
        if (pj.a > 0.0) below = mix(below, below * 0.45 + pj.rgb * vec3(0.8, 0.94, 1.0) * 0.72 * (1.0 - 0.6 * cloudMask(hit.xz)), pj.a);
      }

      vec3 reflected = reflect(incoming, normal);
      float fres = clamp(0.02 + 0.98 * pow(1.0 - max(0.0, dot(-incoming, normal)), 5.0), 0.0, 1.0);
      // straight down on resting water the sky is a fiftieth of the colour, and always its top: read there, without the angles
      float steep = smoothstep(0.035, 0.16, length(waveN.xz));
      vec3 skyR = steep > 0.0 || fres > 0.024 ? skyAt(reflected) : skyTex(vec2(0.5, 0.994));
      vec3 color = mix(below, skyR, fres);
      // where ripples are steep the surface catches the sky: bright wavy lines that make the water
      // itself visible, not just what lies under it. Resting water stays clear
      color = mix(color, skyR * 1.05, steep * mix(0.28, 0.16, uNight));

      // Sun sparkles. The sun's mirror glare falls outside the frame, so what reaches the camera
      // is a scatter of points where a small facet of water happens to face it. Each small cell
      // of surface gets one facet with its own slowly turning tilt; it lights as a round point
      // when that tilt lines up with the sun, so the points twinkle and cluster where the waves
      // already lean the right way.
      vec2 q = vec2(vPos.x, -vPos.z), sb = info.ba + chopS * ${S(0.6 / CHOP_SCALE)};
      // only some cells hold a facet at all, so the points stay scattered (and the others cost nothing); each is a hot core
      // with a soft halo, which is how a glint looks to the eye. A facet tilts 0.06 at most: where the water's own mirror is
      float glint = 0.0, shape = 0.0;
      if (dot(reflect(incoming, normalize(vec3(sb.x, 1.0, sb.y))), sun) > 0.95) {
        vec2 cell = floor(q * 30.0);
        vec2 hsh = fract(sin(vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)))) * 43758.5453);
        if (fract(hsh.x * 7.31 + hsh.y * 3.17) >= 0.6) {
          float ang = hsh.x * 6.2831853 + uT * (0.5 + 1.2 * hsh.y);
          sb += vec2(cos(ang), sin(ang)) * (0.02 + 0.04 * hsh.y);
          glint = pow(max(0.0, dot(reflect(incoming, normalize(vec3(sb.x, 1.0, sb.y))), sun)), 700.0);
          float r = length(fract(q * 30.0) - 0.5 + (hsh - 0.5) * 0.4);
          // in the lens's small picture a point is as wide as a pixel at least, and as much dimmer, or it would fall between them
          float fine = uLensDraw < 1.5 ? min(180.0, 0.78 / pow(60.0 * uLensSee.y * uLensPx.y, 2.0)) : 180.0, wide = min(30.0, fine);
          shape = exp(-r * r * fine) * fine / 180.0 + 0.35 * exp(-r * r * wide) * wide / 30.0;
        }
      }
      color += sunColor * glint * shape * 3.2;

      // just under the coping: its rounded edge throws a thin shadow on the water along the two
      // sides the sun comes over (right and top), and a little shade all round where it meets it
      vec2 toLip = poolHalf - abs(vPos.xz) - ${S(LIP)};
      float lipR = vPos.x > 0.0 ? toLip.x : 1.0, lipT = vPos.z < 0.0 ? toLip.y : 1.0;
      color *= (1.0 - 0.18 * (1.0 - smoothstep(0.0, 0.05, lipR)) - 0.15 * (1.0 - smoothstep(0.0, 0.045, lipT)))
             * mix(0.9, 1.0, smoothstep(0.0, 0.03, min(toLip.x, toLip.y)));

      gl_FragColor = lensOut(shoulder(color), uLensH > 0.0 ? lensT(0.75 * hit.y) : 1.0);
      // a glint is far brighter than the screen can show; given back as its blur opens, it still shows, softly
      if (uLensDraw < 1.5) gl_FragColor.rgb += 3.0 * glint * shape * sunColor * smoothstep(0.15, 0.45, -gl_FragColor.a / uLensMost);
      else if (uLensH > 0.0) gl_FragColor.rgb += lensGrain();
    }`,
  })
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), waterMat)
  waterMesh.frustumCulled = false
  waterMesh.renderOrder = 10
  scene.add(waterMesh)
  const deckMat = new THREE.ShaderMaterial({
    uniforms: {
      poolHalf: waterMat.uniforms.poolHalf,
      kid: { value: new THREE.Vector4(999, 999, 0.001, 0.001) },
      poolR: POOL_R,
      cloudMap: cloudU.cloudMap,
      cloudRect: cloudU.cloudRect,
      cloudOn: cloudU.cloudOn,
      shift: glassU.uCloudShift,
      sunDir: { value: SUN.clone() },
      uNight: NIGHT,
      ...LENS_U,
      pageBand: { value: new THREE.Vector4(0, 0, 0, 0) },
    },
    vertexShader: `uniform vec2 poolHalf;
    varying vec3 vW;
    void main(){ vec2 p = position.xz * (position.y > 0.5 ? vec2(20.0) : poolHalf - ${S(LIP + 0.06)}); vW = vec3(p.x, 0.0, p.y); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
    fragmentShader: `precision highp float;
    uniform vec2 poolHalf, shift;
    uniform float poolR;
    uniform vec4 kid, cloudRect, pageBand;
    uniform vec3 sunDir;
    uniform sampler2D cloudMap;
    uniform float cloudOn;
    varying vec3 vW;
    ${NIGHT_GLSL}
    ${LENS_GLSL}
    const float TILE = ${S(DECK_TILE)};
    float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
    // a rounded rectangle: signed distance (negative inside) and the outward way at p
    float sdRB(vec2 p, vec2 h, float r){ vec2 q = abs(p) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
    vec2 outRB(vec2 p, vec2 h, float r){ vec2 q = abs(p) - h + r;
      vec2 g = (q.x > 0.0 && q.y > 0.0) ? normalize(q) : (q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0)); return g * sign(p); }
    // how far p lies outside a pool (square, so the coping turns its corners square; negative
    // inside), and the way into that pool from its nearest side
    float poolEdge(vec2 p, vec2 c, vec2 h, out vec2 into){
      vec2 q = p - c, d = abs(q) - h;
      if (d.x > d.y) { into = vec2(-sign(q.x), 0.0); return d.x; }
      into = vec2(0.0, -sign(q.y)); return d.y;
    }
    ${CLOUD_GLSL}
    void main(){
      vec2 p = vW.xz;
      vec2 g = (p + poolHalf) / TILE;               // tile coordinates, joints on the pool's lips
      vec2 cell = floor(g), f = fract(g);
      vec2 e = min(f, 1.0 - f) * TILE;              // how far to the nearest joint
      float px = max(fwidth(p.x), 1e-5);
      float joint = 1.0 - smoothstep(px * 0.6, px * 1.6, min(e.x, e.y));
      vec2 inA, inB;
      float dA = sdRB(p, poolHalf, max(poolR, ${S(LIP + 0.004)})), dB = poolEdge(p, kid.xy, kid.zw, inB);   // the big pool's corners are rounded
      inA = -outRB(p, poolHalf, max(poolR, ${S(LIP + 0.004)}));
      float d = min(dA, dB);
      // page and then two rows by the pool: 「直接当我进这个 case 页的时候……直接隐藏起来这个瓷砖格子，然后完全变成白色背景」,
      // the moment I enter a case page, hide the tiles and go fully white)
      float plain = pageBand.z;
      joint *= 1.0 - plain;
      vec3 stone = mix(vec3(${STONE.day.join(', ')}), DECK_N, uNight) * mix(0.988 + 0.024 * hash(cell), 1.0, plain);
      stone *= 1.0 - mix(0.07, 0.17, uNight) * joint;     // darker joints at night, so they still show on grey stone
      vec2 into = dA < dB ? inA : inB;
      // the bullnose: the coping's top rounds over and down to the water, reaching LIP out past the
      // wall. Its face turns from the sky to the pool, so the sides the sun comes from (left and
      // bottom, facing it) catch light along the curve and the far sides fall into shade
      float s = clamp((d + ${S(LIP)}) / ${S(LIP_ROUND)}, 0.0, 1.0);   // 0 at the very edge, 1 where the top is flat
      if (s < 1.0) {
        float c = 1.0 - s;
        vec3 n = normalize(vec3(into.x * c, sqrt(max(1.0 - c * c, 0.0)), into.y * c));
        float lit = max(dot(n, sunDir), 0.0) / sunDir.y;            // 1 on the flat top
        stone *= (0.56 + 0.44 * lit) * mix(0.88, 1.0, smoothstep(0.0, 0.4, s));
        // at night the part of the curve turned to the water catches the lit pool's blue, more the further it turns
        stone += uNight * NIGHT_E * 0.55 * c * c;
      }
      float cl = cloudAt(p + shift);
      stone *= 1.0 - 0.22 * cl;
      gl_FragColor = lensOut(stone, 1.0);   // the deck lies at the water's height
    }`,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    side: THREE.DoubleSide,
  })
  const deckGeo = new THREE.BufferGeometry()
  deckGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1, -1, 1, -1, 1, 1, -1, 1, 1, 1, -1, 1, 1]),
      3,
    ),
  )
  deckGeo.setIndex(
    [0, 1, 2, 3].flatMap((i) => {
      const j = (i + 1) % 4
      return [i, i + 4, j, j, i + 4, j + 4]
    }),
  )
  const deckMesh = new THREE.Mesh(deckGeo, deckMat)
  deckMesh.renderOrder = 5
  deckMesh.frustumCulled = false
  scene.add(deckMesh)
  const WAVE_SPEED = 1.17
  const MIRROR_STRETCH = WAVE_SPEED / 0.95
  const RIPPLE_LIFE = 4.5
  const ripples = []
  function addRipple(x, z, strength) {
    const last = ripples[ripples.length - 1]
    if (last && last.age < 0.06 && Math.hypot(x - last.x, z - last.z) < 0.06) {
      const w = Math.abs(strength) / (Math.abs(strength) + Math.abs(last.strength))
      last.x += (x - last.x) * w
      last.z += (z - last.z) * w
      last.strength += strength
      return
    }
    ripples.push({ x, z, age: 0, strength })
    if (ripples.length > 160) ripples.shift()
  }
  function thrustAt(x, z, out) {
    let fx = 0,
      fz = 0
    for (let i = 0; i < ripples.length; i++) {
      const r = ripples[i]
      const dx = x - r.x,
        dz = z - r.z
      const d = Math.sqrt(dx * dx + dz * dz)
      if (d < 1e-4) continue
      const u = (d - r.age * WAVE_SPEED) / MIRROR_STRETCH
      if (Math.abs(u) > 0.3) continue
      const env = (Math.exp(-(u * u) / 0.016) * Math.exp(-r.age * 0.7 * MIRROR_STRETCH)) / (1 + d * 0.9)
      const mag = Math.abs(r.strength) * env
      fx += (dx / d) * mag
      fz += (dz / d) * mag
    }
    out.set(fx, fz)
    return out
  }
  function heightAt(x, z) {
    let h = 0
    for (let i = 0; i < ripples.length; i++) {
      const r = ripples[i]
      const dx = x - r.x,
        dz = z - r.z
      const d = Math.sqrt(dx * dx + dz * dz)
      const u = (d - r.age * WAVE_SPEED) / MIRROR_STRETCH
      if (Math.abs(u) > 0.45) continue
      h +=
        ((r.strength * Math.exp(-(u * u) / 0.022) * Math.exp(-r.age * 0.75 * MIRROR_STRETCH)) /
          (1 + d * 1.4)) *
        Math.cos(u * 20)
    }
    return h
  }
  const REVEAL_DELAY = 0.55
  const REVEAL_STEP = 0.42
  const REVEAL_RISE = 0.7
  const REVEAL_LINES = 3
  const lineShown = waterMat.uniforms.lineRise.value
  const lineRippled = new Array(MAX_LINES).fill(false)
  let revealT = 0,
    revealing = !reduceMotion
  if (!revealing) lineShown.fill(1)
  const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3)
  const NAME_HOLD = 3.5,
    NAME_TURN = 0.5
  const TURN = { t: -2, logo: false }
  function updateName(dt) {
    if (reduceMotion || revealing || !FT.name) return
    TURN.t += dt
    const U = waterMat.uniforms.logoMix
    if (TURN.t >= NAME_HOLD + NAME_TURN) {
      TURN.t -= NAME_HOLD + NAME_TURN
      TURN.logo = !TURN.logo
    }
    const k = THREE.MathUtils.clamp((TURN.t - NAME_HOLD) / NAME_TURN, 0, 1)
    U.value = TURN.logo ? 1 - k : k
  }
  function updateReveal(dt) {
    if (!revealing) return
    revealT += dt
    let done = true
    FT.lines.forEach((ln, i) => {
      const k = THREE.MathUtils.clamp((revealT - (REVEAL_DELAY + i * REVEAL_STEP)) / REVEAL_RISE, 0, 1)
      if (k < 1) done = false
      lineShown[i] = easeOutCubic(k)
      if (k > 0 && !lineRippled[i]) {
        lineRippled[i] = true
        const hw = ln.hw * FT.scale,
          z = ln.z * FT.scale,
          n = Math.max(2, Math.round((2 * hw) / 0.6))
        for (let j = 0; j < n; j++) {
          const x = -hw + (j + 0.5) * ((2 * hw) / n)
          water.addDrop(x, z, 0.04 * DROP_K, -0.03)
          addRipple(x, z, -0.016)
        }
      }
    })
    if (done) {
      revealing = false
      lineShown.fill(1)
    }
  }
  const CL_EM = 0.25
  const CL_FONT = 64
  const cloudFontCss = (px) => `900 ${px}px "Funnel Display", "PingFang SC", sans-serif`
  const CL_BLUR = 0.08
  const CL_CROSS = [11.5, 15]
  const CL_BAND = CL_EM * 0.6
  const CL_MAX = 6
  const CL_START = REVEAL_DELAY + (REVEAL_LINES - 1) * REVEAL_STEP + REVEAL_RISE - 0.5
  if (document.fonts) document.fonts.load(cloudFontCss(CL_FONT)).catch(() => {})

  let GUEST_LINES = state.messages
  let deck = []
  function nextLine() {
    if (!deck.length) {
      deck = GUEST_LINES.slice()
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[deck[i], deck[j]] = [deck[j], deck[i]]
      }
    }
    for (let i = deck.length - 1; i >= 0; i--)
      if (!clouds.some((c) => c.text === deck[i])) return deck.splice(i, 1)[0]
    return deck.pop()
  }
  const lineMasks = new Map()
  function lineMask(text) {
    const kept = lineMasks.get(text)
    if (kept) return kept
    const m0 = document.createElement('canvas').getContext('2d')
    m0.font = cloudFontCss(CL_FONT)
    const px = Math.round(
      (CL_FONT * CL_FONT * 0.5) / Math.max(1, m0.measureText('x').actualBoundingBoxAscent),
    )
    const font = cloudFontCss(px),
      blur = CL_FONT * CL_BLUR
    m0.font = font
    const pad = Math.ceil(3 * blur + 0.1 * px)
    const w = Math.ceil(m0.measureText(text).width) + 2 * pad,
      h = Math.ceil(1.35 * px + 6 * blur)
    const cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    const g = cv.getContext('2d')
    g.fillStyle = '#000'
    g.fillRect(0, 0, w, h)
    g.font = font
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.shadowColor = '#fff'
    g.shadowBlur = 2 * blur
    g.shadowOffsetX = w
    g.fillStyle = '#fff'
    g.fillText(text, w / 2 - w, h / 2)
    const tex = new THREE.CanvasTexture(cv)
    tex.flipY = false
    tex.generateMipmaps = false
    tex.minFilter = tex.magFilter = THREE.LinearFilter
    const m = {
      tex,
      hw: ((w / 2) * CL_EM) / CL_FONT,
      hh: ((h / 2) * CL_EM) / CL_FONT,
      kept: false,
    }
    if (!document.fonts || document.fonts.check(font)) {
      m.kept = true
      lineMasks.set(text, m)
    }
    return m
  }
  const SLANT = new THREE.Vector2(Math.abs(SUN_IN_WATER.x), Math.abs(SUN_IN_WATER.z)).divideScalar(
    SUN_IN_WATER.y,
  )
  function cloudReach(out = new THREE.Vector2()) {
    const ph = waterMat.uniforms.poolHalf.value,
      fh = waterMat.uniforms.floorHalf.value
    const homeHalfX = HOME_Y * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect
    return out.set(
      Math.max(fh.x, ph.x + SLANT.x * DEPTH, homeHalfX + 0.1),
      Math.max(fh.y, ph.y + SLANT.y * DEPTH),
    )
  }
  const cloudRT = new THREE.WebGLRenderTarget(2048, 1024, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    depthBuffer: false,
  })
  waterMat.uniforms.cloudMap.value = cloudRT.texture
  const cloudCam = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1)
  const cloudScene = new THREE.Scene()
  const cloudQuad = new THREE.PlaneGeometry(1, 1)
  const CLOUD_VERT = `varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
  const CLOUD_FRAG = `precision highp float;
  uniform sampler2D map; varying vec2 vUv;
  void main(){ float m = texture2D(map, vUv).r; gl_FragColor = vec4(m, m, m, 1.0); }`
  const cloudMaterial = (tex) =>
    new THREE.ShaderMaterial({
      uniforms: { map: { value: tex } },
      vertexShader: CLOUD_VERT,
      fragmentShader: CLOUD_FRAG,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcColorFactor,
    })
  function layoutClouds() {
    const R = cloudReach(),
      rx = R.x + 0.45,
      rz = R.y + 0.45
    cloudCam.left = -rx
    cloudCam.right = rx
    cloudCam.bottom = -rz
    cloudCam.top = rz
    cloudCam.updateProjectionMatrix()
    if (IS_PHONE)
      cloudRT.setSize(
        Math.round(1024 * Math.min(1, rx / rz)),
        THREE.MathUtils.clamp(Math.round((1024 * rz) / rx), 128, 1024),
      )
    else cloudRT.setSize(2048, THREE.MathUtils.clamp(Math.round((2048 * rz) / rx), 256, 2048))
    waterMat.uniforms.cloudRect.value.set(0, 0, rx, rz)
  }
  const clouds = []
  let cloudTimer = 0,
    pending = null
  const reach = new THREE.Vector2()
  function heightFree(z, v, X) {
    for (const c of clouds) {
      if (Math.abs(c.z - z) > 2 * CL_BAND + 0.03) continue
      const tail = c.x + c.mask.hw
      if (tail > X - c.gap) return false
      if (v > c.v && X + 0.02 - v * ((tail + X) / c.v) < -X + 0.15) return false
    }
    return true
  }
  function launchCloud(X) {
    const { text, mask } = pending
    const v = (2 * X + 2 * mask.hw) / (CL_CROSS[0] + Math.random() * (CL_CROSS[1] - CL_CROSS[0]))
    const zMax = waterMat.uniforms.floorHalf.value.y - CL_BAND - 0.05
    for (let k = 0; k < 16; k++) {
      const z = (Math.random() * 2 - 1) * zMax
      if (!heightFree(z, v, X)) continue
      const mesh = new THREE.Mesh(cloudQuad, cloudMaterial(mask.tex))
      mesh.scale.set(mask.hw * 2, mask.hh * 2, 1)
      const c = {
        mesh,
        mask,
        text,
        x: X + mask.hw + 0.02,
        z,
        v,
        gap: 0.35 + Math.random() * 0.9,
      }
      mesh.position.set(c.x, c.z, 0)
      cloudScene.add(mesh)
      clouds.push(c)
      pending = null
      return true
    }
    return false
  }
  function dropCloud(i) {
    const c = clouds[i]
    cloudScene.remove(c.mesh)
    c.mesh.material.dispose()
    if (!c.mask.kept) c.mask.tex.dispose()
    clouds.splice(i, 1)
  }
  let cloudShow = 1
  const CL_HIDE_TAU = 0.25
  function updateGuestbook(dt) {
    const U = waterMat.uniforms
    const X = cloudReach(reach).x
    const away = !!VIEW.route
    cloudShow += ((away ? 0 : 1) - cloudShow) * (1 - Math.exp(-dt / CL_HIDE_TAU))
    if (away && cloudShow < 0.02) while (clouds.length) dropCloud(0)
    cloudTimer -= dt
    if (
      !away &&
      GUEST_LINES.length &&
      clouds.length < GUEST_LINES.length &&
      cloudTimer <= 0 &&
      !(revealing && revealT < CL_START)
    ) {
      cloudTimer = 0.3
      if (!pending) {
        const text = nextLine()
        pending = { text, mask: lineMask(text) }
      }
      const over = clouds.filter((c) => c.x - c.mask.hw < X && c.x + c.mask.hw > -X).length
      if (over < CL_MAX && launchCloud(X)) {
        cloudTimer = clouds.length < 3 ? 0.45 + Math.random() * 0.4 : 1.1 + Math.random() * 1.6
      }
    }
    const slow = reduceMotion ? 0 : 1
    for (let i = clouds.length - 1; i >= 0; i--) {
      const c = clouds[i]
      c.x -= c.v * slow * dt
      if (c.x + c.mask.hw < -U.cloudRect.value.z) {
        dropCloud(i)
        continue
      }
      c.mesh.position.set(c.x, c.z, 0)
    }
    U.cloudOn.value = clouds.length && !deckStill ? cloudShow : 0
    if (!clouds.length || deckStill) return
    renderer.setRenderTarget(cloudRT)
    renderer.setClearColor(0, 1)
    renderer.clear()
    renderer.render(cloudScene, cloudCam)
    renderer.setRenderTarget(null)
    renderer.setClearColor(921617, 1)
  }
  const SEPARATION_PASSES = 3
  const SEP_GAP = 0.018
  const axes = [
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
  ]
  function radiusOn(ud, nx, nz) {
    const c = Math.cos(ud.yaw),
      sn = Math.sin(ud.yaw)
    return (
      Math.abs(nx * c + nz * -sn) * (ud.halfW + SEP_GAP * 0.5) +
      Math.abs(nx * sn + nz * c) * (ud.halfD + SEP_GAP * 0.5)
    )
  }
  function separate(a, b) {
    const dx = b.home.x + b.ox - (a.home.x + a.ox)
    const dz = b.home.y + b.oz - (a.home.y + a.oz)
    const reach2 = a.halfW + a.halfD + b.halfW + b.halfD
    if (dx * dx + dz * dz > reach2 * reach2) return
    const ca = Math.cos(a.yaw),
      sa = Math.sin(a.yaw)
    const cb = Math.cos(b.yaw),
      sb = Math.sin(b.yaw)
    axes[0][0] = ca
    axes[0][1] = -sa
    axes[1][0] = sa
    axes[1][1] = ca
    axes[2][0] = cb
    axes[2][1] = -sb
    axes[3][0] = sb
    axes[3][1] = cb
    let bestOverlap = Infinity,
      bx = 0,
      bz = 0
    for (let k = 0; k < 4; k++) {
      const nx = axes[k][0],
        nz = axes[k][1]
      const dist = Math.abs(dx * nx + dz * nz)
      const overlap = radiusOn(a, nx, nz) + radiusOn(b, nx, nz) - dist
      if (overlap <= 0) return
      if (overlap < bestOverlap) {
        bestOverlap = overlap
        const sign = dx * nx + dz * nz < 0 ? -1 : 1
        bx = nx * sign
        bz = nz * sign
      }
    }
    const total = a.mass + b.mass
    const wa = b.mass / total,
      wb = a.mass / total
    a.ox -= bx * bestOverlap * wa
    a.oz -= bz * bestOverlap * wa
    b.ox += bx * bestOverlap * wb
    b.oz += bz * bestOverlap * wb
    const kick = bestOverlap * 2.4
    a.vx -= bx * kick * wa
    a.vz -= bz * kick * wa
    b.vx += bx * kick * wb
    b.vz += bz * kick * wb
  }
  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2(99, 99)
  const surfacePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  const hitPoint = new THREE.Vector3()
  let pointerInside = false,
    dragging = false,
    hovered = null,
    overUI = false,
    lastActivity = -10
  function pointerTo(e) {
    pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1)
    PTR.x = e.clientX
    PTR.y = e.clientY
    PTR.kind = e.pointerType
    pointerInside = true
    lastActivity = performance.now() / 1e3
  }
  function underFloat(x, z) {
    for (let i = 0; i < floaters.length; i++) {
      const ud = floaters[i].userData
      if (ud.state !== 'float') continue
      if (
        Math.abs(x - ud.home.x - ud.ox) < ud.halfW + 0.02 &&
        Math.abs(z - ud.home.y - ud.oz) < ud.halfD + 0.02
      )
        return true
    }
    return false
  }
  const inPool = (x, z) => Math.abs(x) <= POOL_HALF.x && Math.abs(z) <= POOL_HALF.y
  function surfaceUnder(ndc, out) {
    raycaster.setFromCamera(ndc, camera)
    if (!raycaster.ray.intersectPlane(surfacePlane, hitPoint)) return out.set(NaN, NaN)
    return out.set(hitPoint.x, hitPoint.z)
  }
  const STIR_RATE = 1.32
  const STIR_GAP = 0.04
  const STIR_MIRROR = 0.2
  const stirAt = new THREE.Vector2(NaN, NaN)
  const lastHit = new THREE.Vector2(NaN, NaN)
  let lastMoveAt = -1
  function breakStroke() {
    lastHit.set(NaN, NaN)
  }
  function sweepBlocks(x, z, dx, dz, dt) {
    const len = Math.hypot(dx, dz),
      cap = 0.06 * Math.max(1, dt * 120)
    if (len < 1e-4) return
    if (len > cap) {
      dx *= cap / len
      dz *= cap / len
    }
    for (let i = 0; i < floaters.length; i++) {
      const ud = floaters[i].userData
      if (ud.state !== 'float') continue
      const rx = ud.home.x + ud.ox - x,
        rz = ud.home.y + ud.oz - z
      const reach2 = Math.max(0, 1 - Math.hypot(rx, rz) / 0.55)
      if (reach2 <= 0) continue
      const mass = 1 + ud.halfW * ud.halfD * 7
      const k = (reach2 * reach2 * 3.4) / mass
      ud.vx += dx * k
      ud.vz += dz * k
      ud.vyaw += (dx * rz - dz * rx) * k * 2.2
    }
  }
  function stir(dt) {
    if (VIEW.mode === 'fly' || Number.isNaN(stirAt.x)) return
    if (Number.isNaN(lastHit.x)) {
      lastHit.copy(stirAt)
      return
    }
    const dx = stirAt.x - lastHit.x,
      dz = stirAt.y - lastHit.y
    const len = Math.hypot(dx, dz)
    if (len < 1e-5) return
    const n = Math.min(8, Math.ceil(len / STIR_GAP))
    const strength = (-STIR_RATE * (dragging ? 2.7 : 1) * dt) / n
    for (let k = 1; k <= n; k++) {
      const x = lastHit.x + dx * (k / n),
        z = lastHit.y + dz * (k / n)
      if (!inPool(x, z) || underFloat(x, z)) continue
      water.addDrop(x, z, 0.03 * DROP_K, strength)
      addRipple(x, z, strength * 2.2 * STIR_MIRROR)
    }
    if (!underFloat(stirAt.x, stirAt.y)) sweepBlocks(stirAt.x, stirAt.y, dx, dz, dt)
    lastHit.copy(stirAt)
  }
  const STRIP = { sx: 0.5, sz: 0.5 }
  const smooth = (a, b, x) => {
    const k = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)
  }
  const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
  const SCREEN = { w: innerWidth, h: innerHeight }
  function toScreenXY(x, y, z) {
    const c = camera.position,
      k = FOCAL / (c.y - y)
    return [SCREEN.w / 2 + (x - c.x) * k, SCREEN.h / 2 + (z - c.z) * k]
  }
  function ringAt(tile, s) {
    const ud = tile.userData,
      x = ud.home.x + ud.ox,
      z = ud.home.y + ud.oz
    for (const [ax, az] of [
      [0.25, 0],
      [-0.25, 0],
      [0, 0.25],
      [0, -0.25],
    ])
      water.addDrop(x + ax, z + az, 0.035 * DROP_K, -0.035 * s)
    addRipple(x, z, -0.12 * s)
  }
  const DOCK_ORDER = ['about', ...WORK_ORDER, 'playground']
  const DOCK_T = 0.34
  const ICON_AREA = 0.93 * ICON * ICON
  const ICON_REACH = 1.2
  const dockIcon = (half) => Math.min(ICON, (2 * half - 0.62) / (DOCK_ORDER.length - 1) / 1.25)
  function updateDock(dt) {
    const PX = POOL_HALF.x,
      PZ = POOL_HALF.y,
      side = VIEW.room ? VIEW.room.side : null
    const k = reduceMotion ? 1 : 1 - Math.exp(-dt / DOCK_T),
      n = DOCK_ORDER.length
    for (const b of appTiles) {
      const ud = b.userData
      let tx = ud.rest.x,
        tz = ud.rest.y,
        ts = FLOAT_K
      const i = DOCK_ORDER.indexOf(ud.app.id)
      if (side && i >= 0) {
        const look = ud.area
          ? Math.min(Math.sqrt(ICON_AREA / ud.area), (ICON_REACH * ICON) / (2 * Math.max(ud.hw0, ud.hd0)))
          : 1
        if (side === 'left' || side === 'right') {
          const span = 2 * PZ - 0.62,
            step = span / (n - 1)
          ts = (Math.max(0.105, Math.min(dockIcon(PZ), STRIP.sx - 0.16)) / ICON) * look
          tx =
            (side === 'left' ? -1 : 1) * (PX - Math.max(ud.hw0 * ts + 0.08, Math.min(STRIP.sx * 0.5, 0.45)))
          tz = -span / 2 + i * step
        } else {
          const span = 2 * PX - 0.8,
            step = span / (n - 1)
          ts = Math.max(0.29, Math.min(1, step / (ICON * 1.25), (STRIP.sz - 0.2) / ICON)) * look
          tz = (side === 'top' ? -1 : 1) * (PZ - Math.max(ud.hd0 * ts + 0.06, STRIP.sz * 0.5))
          tx = -span / 2 + i * step
        }
        ud.vx -= ud.ox * 7 * dt
        ud.vz -= ud.oz * 7 * dt
        ud.ox *= 1 - k
        ud.oz *= 1 - k
      } else if (side) {
        if (side === 'left' || side === 'right') tx = (side === 'left' ? 1 : -1) * PX * 0.55
        else tz = (side === 'top' ? 1 : -1) * PZ * 0.5
        ud.vx -= ud.ox * 4 * dt
        ud.vz -= ud.oz * 4 * dt
      }
      ud.gliding = Math.hypot(tx - ud.home.x, tz - ud.home.y) > 0.06
      // With six works the row needs to fan out vertically before it
      // compresses into the side rail. Keep the lateral easing unchanged.
      const sideRail = side === 'left' || side === 'right'
      const vertical = sideRail && !reduceMotion ? 1 - Math.exp(-dt / 0.275) : k
      ud.home.x += (tx - ud.home.x) * k
      ud.home.y += (tz - ud.home.y) * vertical
      ud.size += (ts - ud.size) * k
      ud.halfW = ud.hw0 * ud.size
      ud.halfD = ud.hd0 * ud.size
    }
  }
  const THEME_S = 1.2
  const theme = { from: NIGHT.value, to: NIGHT.value, k: 1, moving: false }
  function placeLamps() {
    const ph = waterMat.uniforms.poolHalf.value,
      fh = waterMat.uniforms.floorHalf.value
    const P = waterMat.uniforms.lampP.value,
      D = waterMat.uniforms.lampD.value
    const wide = ph.x >= ph.y,
      a = wide ? ph.x : ph.y,
      y = -0.36 * DEPTH
    for (let i = 0; i < 6; i++) {
      const side = i < 3 ? -1 : 1,
        u = ((i % 3) - 1) * 0.6 * a
      if (wide) {
        P[i].set(u, y, side * (ph.y + ((fh.y - ph.y) / DEPTH) * -y))
        D[i].set(0, 0, -side)
      } else {
        P[i].set(side * (ph.x + ((fh.x - ph.x) / DEPTH) * -y), y, u)
        D[i].set(-side, 0, 0)
      }
    }
  }
  function updateTheme(dt) {
    if (NIGHT.value > 0 || theme.to > 0) placeLamps()
    theme.moving = theme.k < 1 || NIGHT.value !== theme.to
    if (!theme.moving) return
    theme.k = Math.min(1, theme.k + dt / THEME_S)
    const e = theme.k < 0.5 ? 2 * theme.k * theme.k : 1 - 2 * (1 - theme.k) ** 2
    NIGHT.value = theme.from + (theme.to - theme.from) * e
    waterMat.uniforms.sunColor.value.copy(SUN_COLOR).lerp(MOON_COLOR, NIGHT.value)
  }
  waterMat.uniforms.sunColor.value.copy(SUN_COLOR).lerp(MOON_COLOR, NIGHT.value)
  const CAM_BASE = new THREE.Vector3()
  let HOME_Y = 5,
    READ_Y = 3,
    FOCAL = 1e3
  let FLOAT_K = 1
  const ROAM = { minX: -1.4, maxX: 1.4, minZ: -0.7, maxZ: 0.7 }
  const WALL_SOFT = 0.22
  const WALL_K = 38
  function updateRoam() {
    const h = ICON * 0.5 * (Math.cos(0.5) + Math.sin(0.5)) + 0.012
    ROAM.minX = -POOL_HALF.x + h
    ROAM.maxX = POOL_HALF.x - h
    ROAM.minZ = -POOL_HALF.y + h
    ROAM.maxZ = POOL_HALF.y - h
  }
  function keepInWater(ud, dt) {
    const px = ud.home.x + ud.ox,
      pz = ud.home.y + ud.oz
    const c = Math.cos(ud.yaw),
      sn = Math.abs(Math.sin(ud.yaw))
    const hx = ud.halfW * c + ud.halfD * sn + 0.012,
      hz = ud.halfD * c + ud.halfW * sn + 0.012
    ROAM.minX = -POOL_HALF.x + hx
    ROAM.maxX = POOL_HALF.x - hx
    ROAM.minZ = -POOL_HALF.y + hz
    ROAM.maxZ = POOL_HALF.y - hz
    const l = ROAM.minX + WALL_SOFT - px,
      r = px - (ROAM.maxX - WALL_SOFT)
    const t = ROAM.minZ + WALL_SOFT - pz,
      b = pz - (ROAM.maxZ - WALL_SOFT)
    if (l > 0 && ud.vx < 0) ud.vx = Math.min(0, ud.vx + l * WALL_K * dt)
    if (r > 0 && ud.vx > 0) ud.vx = Math.max(0, ud.vx - r * WALL_K * dt)
    if (t > 0 && ud.vz < 0) ud.vz = Math.min(0, ud.vz + t * WALL_K * dt)
    if (b > 0 && ud.vz > 0) ud.vz = Math.max(0, ud.vz - b * WALL_K * dt)
    const cx = THREE.MathUtils.clamp(px, ROAM.minX, ROAM.maxX)
    const cz = THREE.MathUtils.clamp(pz, ROAM.minZ, ROAM.maxZ)
    if (cx !== px) {
      ud.ox += cx - px
      ud.vx = 0
    }
    if (cz !== pz) {
      ud.oz += cz - pz
      ud.vz = 0
    }
  }
  function wallFoot(s, h) {
    const sinW = s / Math.hypot(s, h) / 1.333
    return s + (DEPTH * sinW) / Math.sqrt(1 - sinW * sinW)
  }
  function seenAt(z) {
    let lo = 0,
      hi = z
    for (let i = 0; i < 30; i++) {
      const m = (lo + hi) / 2
      if (wallFoot(m, HOME_Y) < z) lo = m
      else hi = m
    }
    return lo
  }
  function wallBand(half, h) {
    let lo = 0,
      hi = half
    for (let i = 0; i < 40; i++) {
      const m = (lo + hi) / 2
      if (wallFoot(m, h) < half) lo = m
      else hi = m
    }
    return half - lo
  }
  function resize() {
    if (renderer.getPixelRatio() !== targetPR()) renderer.setPixelRatio(targetPR())
    const w = (SCREEN.w = Math.max(1, innerWidth)),
      h = (SCREEN.h = Math.max(1, innerHeight))
    renderer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)
    const A = camera.aspect
    if (A >= 1) POOL_HALF.set(POOL_LONG, Math.max(0.75, (POOL_LONG + RIM) / A - RIM))
    else POOL_HALF.set(Math.max(0.75, (POOL_LONG + RIM) * A - RIM), POOL_LONG)
    HOME_Y = Math.max((POOL_HALF.y + RIM) / tanHalfFov, (POOL_HALF.x + RIM) / (tanHalfFov * A))
    CAM_BASE.set(0, HOME_Y, 0)
    FOCAL = h / 2 / tanHalfFov
    document.documentElement.style.setProperty(
      '--rim',
      Math.min(76, h / 2 - (POOL_HALF.y * FOCAL) / HOME_Y).toFixed(1) + 'px',
    )
    READ_Y = HOME_Y
    READ_PX = FOCAL / HOME_Y
    FLOAT_K =
      camera.aspect < 1
        ? 1
        : Math.min(
            1,
            Math.min(96, Math.max(Math.min(64, h * 0.118), 0.095 * Math.min(w, h))) / (ICON * READ_PX),
          )
    if (!VIEW.route) for (const b of appTiles) b.userData.size = FLOAT_K
    POOL_R.value = POOL_R_PX / READ_PX
    const ph = waterMat.uniforms.poolHalf.value
    const band = Math.min(wallBand(ph.x, HOME_Y), wallBand(ph.y, HOME_Y))
    const footMax = POOL - 0.05
    waterMat.uniforms.floorHalf.value.set(
      Math.min(wallFoot(ph.x - band, HOME_Y), footMax),
      Math.min(wallFoot(ph.y - band, HOME_Y), footMax),
    )
    updateRoam()
    layoutFloats()
    layoutClouds()
    layoutRooms()
    placeObjects()
  }
  const thrust = new THREE.Vector2()
  const blockCenters = waterMat.uniforms.blockCenters.value
  const blockHalfs = waterMat.uniforms.blockHalfs.value
  const SIM_RATE = 108
  let SIM_SUB = IS_PHONE ? 1 : 1 / 2
  const SIM_MAX_STEPS = 8
  let simDue = 0
  const HOVER_TAU = 0.055
  let idleTimer = 3.5,
    seed = 12345
  let poolRest = false,
    deckStill = false,
    frameNo = 0
  const drawnAt = { x: NaN, z: NaN, w: 0, h: 0, pr: 0, still: false }
  function restCheck() {
    poolRest = deckStill = false
    if (VIEW.mode !== 'room') return
    const hz = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.position.y,
      hx = hz * camera.aspect
    const cx = camera.position.x,
      cz = camera.position.z
    if (Math.abs(cx) < hx + POOL_HALF.x + 0.05 && Math.abs(cz) < hz + POOL_HALF.y + 0.05) return
    poolRest = true
    if (IS_PHONE) {
      deckStill = true
      return
    }
    const R = waterMat.uniforms.cloudRect.value,
      e = 0.15
    const x0 = Math.max(cx - hx, R.x - R.z) - e,
      x1 = Math.min(cx + hx, R.x + R.z) + e
    const z0 = Math.max(cz - hz, R.y - R.w) - e,
      z1 = Math.min(cz + hz, R.y + R.w) + e
    if (x0 < x1 && z0 < z1) {
      for (const c of clouds)
        if (c.x + c.mask.hw > x0 && c.x - c.mask.hw < x1 && c.z + CL_BAND > z0 && c.z - CL_BAND < z1) return
    }
    deckStill = true
  }
  const CAUSTIC_EVERY = IS_PHONE ? 2 : 1
  let causticDue = 1
  const causticNow = (dt) => {
    causticDue += Math.min(dt * 70, 1)
    if (
      causticDue < 0.99 ||
      frameNo %
        (CAUSTIC_EVERY +
          (NIGHT.value === 1 ? 1 : 0) +
          (VIEW.mode === 'room' ? 1 : 0) +
          (LENS.calm ? 1 : 0) +
          (weak() ? 1 : 0))
    )
      return false
    causticDue = 0
    return true
  }

  deckMat.uniforms.pageBand.value.z = 1
  const roomMap = {
    home: { side: null, cam: { x: 0, z: 0 }, axis: [0, 0] },
    about: { side: 'top', cam: { x: 0, z: 0 }, axis: [1, 0] },
    playground: { side: 'bottom', cam: { x: 0, z: 0 }, axis: [1, 0] },
    side: { side: 'left', cam: { x: 0, z: 0 }, axis: [0, 1] },
  }
  function placeOf(id) {
    return Object.hasOwn(roomMap, id) ? id : 'side'
  }
  const VIEW = { mode: 'home', route: null, room: null, x: 0, z: 0 }
  const camFor = (r) => r.cam
  const PTR = { kind: 'mouse' }
  const weak = () => dprStep >= WEAK_STEP
  const {
    poolLens,
    updateLens,
    lensWords,
    LENS,
    dispose: freeLens,
  } = createLens({
    state,
    renderer,
    scene,
    camera,
    SCREEN,
    LENS_U,
    LENS_GLSL,
    appTiles,
    POOL_HALF,
    LIP_ROUND,
    cloudU,
    STONE,
    NIGHT,
    IS_PHONE,
    weak,
    FT,
    TEXT_D,
    seenAt,
    VIEW,
    ALT,
    readPixels: () => READ_PX,
    focused: () => hovered,
    theme,
    frameCount: () => frameNo,
  })
  let layers = [],
    running = false
  function layoutRooms() {
    const { w, h } = SCREEN
    const ratio = THREE.MathUtils.clamp((w - 860) / 420, 0, 1)
    const narrow = w < 860
    const gap = Math.max((narrow ? 18 : 36 + ratio * 36) / READ_PX, RIM + 24 / READ_PX)
    const halfW = w / (2 * READ_PX)
    const height = h / READ_PX
    STRIP.sx = narrow
      ? 36 / READ_PX
      : Math.min((0.08 + ratio * 0.07) * 2 * halfW, dockIcon(POOL_HALF.y) * 1.25 + 44 / READ_PX)
    STRIP.sz = 0.15 * height
    roomMap.side.cam.x = -POOL_HALF.x - halfW + (narrow ? 16 / READ_PX - gap : STRIP.sx)
    roomMap.about.cam.z = -POOL_HALF.y - 0.35 * height
    roomMap.playground.cam.z = -roomMap.about.cam.z
    wrapper.style.setProperty('--rail', (narrow ? 0 : STRIP.sx * READ_PX) + 'px')
    wrapper.style.setProperty('--pool-inset', RIM * READ_PX + 'px')
    wrapper.style.setProperty('--edge', STRIP.sz * READ_PX + 'px')
  }
  function placeObjects() {
    const tall = portraitMode()
    if (tall) {
      // Two rows leave the same visual clearance on short tablets as tall phones.
      const ph = POOL_HALF,
        depth = Math.min(0.4 * FLOAT_K, ph.y * 0.32)
      for (let i = 0; i < works.length; i++) {
        const ud = appTiles[i].userData
        ud.rest.y = Math.min(ph.y - depth * 0.6 - 0.12 - (i < 3 ? depth + 0.18 : 0), ud.rest.y)
      }
    }
    if (!running || !VIEW.room) {
      for (const b of appTiles) {
        const u = b.userData
        u.home.copy(u.rest)
        u.ox = u.oz = u.vx = u.vz = u.yaw = u.vyaw = 0
        u.halfW = u.hw0 * u.size
        u.halfD = u.hd0 * u.size
      }
    } else if (VIEW.mode !== 'fly') {
      const point = (VIEW.room || roomMap.home).cam
      VIEW.x = point.x
      VIEW.z = point.z
      for (const b of appTiles) {
        b.userData.ox = 0
        b.userData.oz = 0
      }
    }
  }
  function flight(id) {
    const dest = roomMap[placeOf(id)]
    const old = VIEW.room
    const dist =
      (Math.hypot(dest.cam.x - VIEW.x, dest.cam.z - VIEW.z) * READ_PX) / Math.max(SCREEN.w, SCREEN.h)
    VIEW.room = id === 'home' ? null : dest
    VIEW.route = VIEW.room ? id : null
    VIEW.sourceX = VIEW.x
    VIEW.sourceZ = VIEW.z
    VIEW.duration = THREE.MathUtils.clamp(0.9 + dist * 0.45, 1, 1.8)
    VIEW.t = 0
    VIEW.mode = dist > 0.00001 && !reduceMotion ? 'fly' : VIEW.room ? 'room' : 'home'
    wrapper.classList.toggle(
      'hop',
      VIEW.mode === 'fly' && (old === roomMap.playground || dest === roomMap.playground),
    )
    const target = appTiles.find((b) => b.userData.app.id === id)
    if (target && !reduceMotion) ringAt(target, 0.8)
    breakStroke()
    stirAt.set(NaN, NaN)
    hovered = null
  }
  function positionScene(dt) {
    const flying = VIEW.mode === 'fly'
    const dest = VIEW.room || roomMap.home
    if (flying) {
      VIEW.t = Math.min(1, VIEW.t + dt / VIEW.duration)
      const e = reduceMotion ? 1 : easeInOutCubic(VIEW.t)
      VIEW.x = THREE.MathUtils.lerp(VIEW.sourceX, dest.cam.x, e)
      VIEW.z = THREE.MathUtils.lerp(VIEW.sourceZ, dest.cam.z, e)
      if (e === 1) {
        VIEW.mode = VIEW.room ? 'room' : 'home'
        wrapper.classList.remove('hop')
      }
    } else {
      VIEW.x = dest.cam.x
      VIEW.z = dest.cam.z
    }
    camera.position.set(VIEW.x, HOME_Y, VIEW.z)
    camera.lookAt(VIEW.x, 0, VIEW.z)
    camera.updateMatrixWorld(true)
    waterMat.uniforms.eye.value.copy(camera.position)
    const moving = VIEW.mode === 'fly'
    wrapper.classList.toggle('flying', moving)
    state.flying = moving
    for (const layer of layers) {
      const target = roomMap[placeOf(layer.dataset.place)].cam
      const dx = (target.x - VIEW.x) * READ_PX,
        dy = (target.z - VIEW.z) * READ_PX
      const off = Math.max(Math.abs(dx), Math.abs(dy))
      layer.style.transform =
        off < 0.05 ? 'none' : 'translate3d(' + dx.toFixed(2) + 'px,' + dy.toFixed(2) + 'px,0)'
      layer.style.visibility = 'visible'
      const landed = !initial && !moving && VIEW.route === layer.dataset.place
      layer.toggleAttribute('data-arrived', landed)
    }
  }
  function project() {
    for (const b of appTiles) {
      const u = b.userData
      const p = state.spots[items.indexOf(u.app.id)]
      const k = FOCAL / (HOME_Y - u.hy)
      const [x, y] = toScreenXY(b.position.x, u.hy, b.position.z)
      p.x = x
      p.y = y
      p.size = Math.max(0.01, 2 * u.halfD * k)
      p.width = Math.max(0.01, 2 * u.halfW * k)
      p.shown = u.state === 'float'
    }
  }
  const atPoint = new THREE.Vector2()
  const cursor = new THREE.Vector2(NaN, NaN)
  function world(x, y) {
    surfaceUnder(pointer.set((x / SCREEN.w) * 2 - 1, 1 - (y / SCREEN.h) * 2), atPoint)
    return atPoint
  }
  function ripple(x, y, power) {
    if (state.reduced) return
    const at = world(x, y)
    if (!inPool(at.x, at.y)) return
    water.addDrop(at.x, at.y, 0.03 * DROP_K, -0.068 * power)
    addRipple(at.x, at.y, -0.15 * power)
  }
  function point(x, y, down, kind) {
    PTR.kind = kind
    if (kind === 'leave' || kind === 'touch') cursor.set(NaN, NaN)
    else cursor.set(x, y)
    dragging = down
    if (kind === 'leave' || reduceMotion) {
      breakStroke()
      stirAt.set(NaN, NaN)
      return
    }
    const at = world(x, y)
    const now = performance.now()
    if (now - lastMoveAt > 100) breakStroke()
    lastMoveAt = now
    if (inPool(at.x, at.y)) stirAt.copy(at)
    else {
      breakStroke()
      stirAt.set(NaN, NaN)
    }
  }
  function drag(i, x, y) {
    const at = world(x, y),
      ud = appTiles.find((g) => g.userData.app.id === items[i]).userData
    const dx = at.x - ud.home.x - ud.ox,
      dz = at.y - ud.home.y - ud.oz
    // Disturb the trailing edge of the mesh even when it covers the pointer.
    if (!reduceMotion && Math.hypot(dx, dz) > 0.012) {
      const shift = Math.min(1, Math.hypot(dx, dz) * 12)
      const angle = Math.atan2(dz, dx)
      const x0 = at.x - ud.halfW * Math.cos(angle),
        z0 = at.y - ud.halfD * Math.sin(angle)
      water.addDrop(x0, z0, 0.026 * DROP_K, -0.034 * shift)
      addRipple(x0, z0, -0.036 * shift)
    }
    ud.vx = dx * 4
    ud.vz = dz * 4
    ud.ox = at.x - ud.home.x
    ud.oz = at.y - ud.home.y
    ud.vyaw += ud.vx * 0.13
    keepInWater(ud, 0)
  }
  function sway(dt, t, rawDt) {
    restCheck()
    frameNo++
    updateTheme(dt)
    stir(dt)
    if (!reduceMotion && !poolRest) {
      idleTimer -= dt
      if (idleTimer <= 0) {
        seed = (seed * 1103515245 + 12345) & 2147483647
        idleTimer = 1.1 + ((seed % 1e3) / 1e3) * 1.7
        const ax = (((seed >> 7) % 1e3) / 1e3) * 2 * POOL - POOL
        const az = (((seed >> 13) % 1e3) / 1e3) * 2 * POOL - POOL
        water.addDrop(ax, az, 0.026 * DROP_K, -0.032)
        addRipple(ax, az, -0.022)
      }
      simDue += (dt * SIM_RATE) / SIM_SUB
      const n = Math.min(SIM_MAX_STEPS, Math.floor(simDue))
      simDue = Math.min(simDue - n, 1)
      for (let i = 0; i < n; i++) water.step(SIM_SUB)
      water.updateNormals()
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      ripples[i].age += dt
      if (ripples[i].age > RIPPLE_LIFE) ripples.splice(i, 1)
    }
    updateFall(dt)
    updateDock(dt)
    for (let i = 0; i < floaters.length; i++) {
      const b = floaters[i],
        ud = b.userData
      if (ud.state !== 'float') continue
      if (reduceMotion) {
        ud.hy = ud.ox = ud.oz = ud.vx = ud.vz = ud.slopeX = ud.slopeZ = ud.yaw = ud.vyaw = ud.level = 0
        continue
      }
      const hx = ud.home.x + ud.ox,
        hz = ud.home.y + ud.oz
      const hC = heightAt(hx, hz)
      const hL = heightAt(hx - ud.halfW, hz),
        hR = heightAt(hx + ud.halfW, hz)
      const hF = heightAt(hx, hz - ud.halfD),
        hB = heightAt(hx, hz + ud.halfD)
      const slopeX = (hR - hL) / (2 * ud.halfW)
      const slopeZ = (hB - hF) / (2 * ud.halfD)
      const mass = 1 + ud.halfW * ud.halfD * 7
      thrustAt(hx, hz, thrust)
      ud.vx += ((thrust.x * WAVE_THRUST - slopeX * DRIFT_PUSH) / mass) * dt
      ud.vz += ((thrust.y * WAVE_THRUST - slopeZ * DRIFT_PUSH) / mass) * dt
      ud.vyaw += (slopeX * ud.oz - slopeZ * ud.ox) * 11 * dt
      if (ud.settle > 0) {
        ud.settle -= dt
        ud.vyaw -= (ud.yaw * 6 + ud.vyaw * 2) * dt
      }
      const decay = Math.pow(DRIFT_DAMP, dt * 60)
      ud.vx *= decay
      ud.vz *= decay
      ud.vyaw *= decay
      ud.ox += ud.vx * dt
      ud.oz += ud.vz * dt
      keepInWater(ud, dt)
      ud.yaw = THREE.MathUtils.clamp(ud.yaw + ud.vyaw * dt, -0.5, 0.5)
      ud.level = Math.max(hC, 0) * 1.15
      ud.hy = FLOAT_Y + ud.level + Math.sin(t * 0.7 + ud.phase) * 0.004
      ud.slopeX = slopeX
      ud.slopeZ = slopeZ
      ud.mass = mass
    }
    for (let pass = 0; pass < SEPARATION_PASSES; pass++) {
      for (let i = 0; i < floaters.length; i++) {
        const a = floaters[i].userData
        if (a.state !== 'float' || a.gliding) continue
        for (let j = i + 1; j < floaters.length; j++) {
          const c = floaters[j].userData
          if (c.state === 'float' && !c.gliding) separate(a, c)
        }
      }
    }
    let slot = 0
    for (let i = 0; i < floaters.length; i++) {
      const b = floaters[i],
        ud = b.userData
      if (!b.visible) continue
      const hx = ud.home.x + ud.ox,
        hz = ud.home.y + ud.oz,
        floating = ud.state === 'float',
        y = floating ? ud.hy : ud.y
      b.position.set(hx, y, hz)
      // The bob and tilt share the actual surface normal. A small idle swell
      // keeps the thickness readable even between strokes.
      const energy = reduceMotion || !floating ? 0 : VIEW.room ? 0.3 : 1
      const bob = energy * Math.sin(1.24 * t + ud.phase) * 0.007
      b.position.y += bob
      const tiltX = Math.min(0.22, TILT_DROP / Math.max(ud.halfD, 0.05))
      const tiltZ = Math.min(0.22, TILT_DROP / Math.max(ud.halfW, 0.05))
      const lean = !reduceMotion && !VIEW.room && b === hovered && Number.isFinite(cursor.x)
      const dx = lean ? (cursor.x - SCREEN.w / 2) / READ_PX - hx : 0
      const dz = lean ? (cursor.y - SCREEN.h / 2) / READ_PX - hz : 0
      const catchUp = reduceMotion ? 1 : 1 - Math.exp(-dt * 11)
      ud.roll = THREE.MathUtils.lerp(
        ud.roll || 0,
        -0.115 * THREE.MathUtils.clamp(dx / ud.halfW, -1, 1),
        catchUp,
      )
      ud.pitch = THREE.MathUtils.lerp(
        ud.pitch || 0,
        0.105 * THREE.MathUtils.clamp(dz / ud.halfD, -1, 1),
        catchUp,
      )
      b.rotation.set(
        THREE.MathUtils.clamp(
          ud.pitch - ud.slopeZ * 0.8 + energy * 0.04 * Math.sin(1.43 * t + ud.phase),
          -tiltX,
          tiltX,
        ),
        ud.yaw + energy * 0.017 * Math.sin(0.86 * t + ud.phase),
        THREE.MathUtils.clamp(
          ud.roll - ud.slopeX * 0.8 + energy * 0.04 * Math.cos(1.15 * t + ud.phase),
          -tiltZ,
          tiltZ,
        ),
        'YXZ',
      )
      b.scale.setScalar(ud.size * (1 + 0.05 * ud.hover))
      for (const m of ud.mats) m.uniforms.uLevel.value = floating ? ud.level || 0 : 0
      if (slot < MAX_BLOCKS) {
        blockCenters[slot].set(hx, y, hz)
        blockHalfs[slot].set(ud.halfW, ud.thick * 0.5 * ud.size, ud.halfD)
        const reach = Math.max(ud.halfW, ud.halfD, 0.001) + 0.3,
          down = (y + DEPTH) / SUN_IN_WATER.y
        waterMat.uniforms.blockFloor.value[slot].set(
          hx - SUN_IN_WATER.x * down,
          hz - SUN_IN_WATER.z * down,
          reach * reach,
        )
        waterMat.uniforms.blockTurn.value[slot].set(Math.cos(ud.yaw), Math.sin(ud.yaw))
        waterMat.uniforms.blockShape.value[slot].set(ud.corner * ud.size, ud.stop)
        if (ud.mask) waterMat.uniforms.blockMask.value[slot].copy(ud.mask)
        else waterMat.uniforms.blockMask.value[slot].set(0, 0, 0, 0)
        slot++
      }
    }
    waterMat.uniforms.blockCount.value = slot
    for (; slot < MAX_BLOCKS; slot++) blockCenters[slot].set(999, 999, 999)
    updateReveal(dt)
    updateName(dt)
    updateWorkWords(dt)
    updateGuestbook(dt)
    if (!reduceMotion) causticsMat.uniforms.uT.value = waterMat.uniforms.uT.value = t * 0.33
    if (!poolRest) drawCaustics(causticNow(rawDt))
    waterMat.uniforms.water.value = water.texture
    const hk = 1 - Math.exp(-dt / HOVER_TAU)
    for (const b of floaters) {
      const ud = b.userData
      if (!ud.pick) continue
      ud.hover += ((b === hovered ? 1 : 0) - ud.hover) * hk
      for (const m of ud.mats) m.uniforms.uHover.value = ud.hover
    }
  }
  const gov = {
    frames: 0,
    time: 0,
    slow: 0,
    under80: 0,
    calm: 0,
    skip: 0,
    before: 0,
    judging: false,
    upAt: -1,
    noUp: false,
    offUntil: 0,
    rests: 0,
  }
  function setStep(k) {
    dprStep = k
    gov.skip = 1
    if (renderer.getPixelRatio() !== targetPR()) renderer.setPixelRatio(targetPR())
  }
  const costOf = (k) => Math.min(devicePixelRatio, DPR_STEPS[k]) - (k >= WEAK_STEP ? 0.01 : 0)
  function stepFrom(k, by) {
    let n = k
    do n += by
    while (n > BASE_STEP && n < DPR_STEPS.length - 1 && costOf(n) === costOf(k))
    return THREE.MathUtils.clamp(n, BASE_STEP, DPR_STEPS.length - 1)
  }
  function governor(rawDt, t) {
    if (rawDt > 0.25) {
      gov.frames = 0
      gov.time = 0
      return
    }
    gov.frames++
    gov.time += rawDt
    if (gov.time < 0.5) return
    const fps = gov.frames / gov.time
    gov.frames = 0
    gov.time = 0
    if (t < gov.offUntil || t < 3 || VIEW.mode === 'fly' || poolRest) return
    if (SIM_SUB < 1 && (gov.under80 = fps < 80 ? gov.under80 + 1 : 0) >= 6) {
      SIM_SUB = 1
      simDue = 0
    }
    if (gov.skip > 0) {
      gov.skip--
      return
    }
    if (gov.judging) {
      gov.judging = false
      if (fps < gov.before * 1.1) {
        setStep(gov.from)
        gov.offUntil = t + 20 * 2 ** gov.rests++
        return
      }
    }
    if (gov.upAt >= 0 && t - gov.upAt < 3 && fps < 50) {
      setStep(gov.from)
      gov.upAt = -1
      gov.noUp = true
      return
    }
    if (fps < 50 && dprStep < DPR_STEPS.length - 1) {
      gov.calm = 0
      if (++gov.slow >= 2) {
        gov.slow = 0
        gov.before = fps
        gov.judging = true
        gov.from = dprStep
        setStep(stepFrom(dprStep, 1))
      }
    } else {
      gov.slow = 0
      if (fps >= 57 && stepFrom(dprStep, -1) < dprStep && costOf(dprStep) < costOf(BASE_STEP) && !gov.noUp) {
        gov.calm += 0.5
        if (gov.calm >= 10) {
          gov.calm = 0
          gov.upAt = t
          gov.from = dprStep
          setStep(stepFrom(dprStep, -1))
        }
      } else gov.calm = 0
    }
  }

  let last = 0,
    elapsed = 0,
    previousLayout = null,
    seenPage = 'home',
    initial = state.page !== 'home'
  localize()
  resize()
  positionScene(0)
  function render(now) {
    const rawDt = last ? (now - last) * 0.001 : 0
    const dt = Math.min(0.05, rawDt)
    last = now
    elapsed += dt
    reduceMotion = state.reduced
    if (reduceMotion) {
      revealing = false
      lineShown.fill(1)
      waterMat.uniforms.logoMix.value = 0
      for (const g of appTiles) {
        g.userData.state = 'float'
        g.visible = true
      }
    }
    if (state.lang !== language) {
      localize()
      layoutFloats()
      placeObjects()
    }
    if (state.layout !== previousLayout) {
      if (previousLayout && (SCREEN.w !== innerWidth || SCREEN.h !== innerHeight)) resize()
      else layoutRooms()
      previousLayout = state.layout
    }
    if (state.messages !== GUEST_LINES) {
      GUEST_LINES = state.messages
      pending = null
      deck = GUEST_LINES.slice()
      cloudTimer = 0
      if (clouds.length >= CL_MAX) dropCloud(0)
    }
    if (theme.to !== Number(state.night)) {
      theme.from = NIGHT.value
      theme.to = Number(state.night)
      theme.k = reduceMotion ? 1 : 0
    }
    if (state.page === 'home' || elapsed > 0.9 || reduceMotion) initial = false
    if (!initial && state.page !== seenPage) {
      flight(state.page)
      seenPage = state.page
    }
    layers = state.layers
    state.flying = initial || VIEW.mode === 'fly'
    hovered = state.flying ? null : appTiles.find((g) => g.userData.app.id === items[state.hot]) || null
    positionScene(dt)
    if (initial) state.flying = true
    sway(dt, reduceMotion ? 0 : elapsed, rawDt)
    updateLens(dt)
    project()
    if (!poolRest || theme.moving || !running || reduceMotion || !drawnAt.still) poolLens.draw()
    drawnAt.still = poolRest
    if (!running) {
      running = true
      wrapper.classList.add('pool-ready')
    }
    if (!reduceMotion) governor(rawDt, elapsed)
  }
  function pause() {
    last = 0
    for (const f of Object.values(FV)) f.video?.pause()
  }
  function destroy() {
    disposed = true
    mapWorker?.terminate()
    pause()
    wrapper.classList.remove('pool-ready', 'hop', 'flying')
    const resources = new Set([
      water.a,
      water.b,
      water.dropMat,
      water.stepMat,
      water.normalMat,
      water.quad.geometry,
      cloudRT,
      cloudQuad,
      daySky,
      nightSky,
      maskTex,
      FT.tex,
      ALT.blank,
      causticsRT,
      causticsTmp,
      landRT,
      landMat,
      causticsMat,
      causticsBlurMat,
      causticsGeo,
      clayTileGeo,
    ])
    for (const s of [scene, cloudScene, causticsScene, causticsBlurScene]) {
      s.traverse((obj) => {
        if (!obj.isMesh) return
        resources.add(obj.geometry)
        resources.add(obj.material)
        resources.add(obj.material.uniforms?.tArt?.value)
      })
    }
    for (const m of [...Object.values(ALT.maps), ...Object.values(FV), ...lineMasks.values()]) {
      resources.add(m.tex)
      resources.add(m.movie)
      if (m.video) {
        m.video.removeAttribute('src')
        m.video.load()
      }
    }
    for (const item of resources) item?.dispose()
    freeLens()
    renderer.dispose()
  }
  return { render, ripple, drag, point, destroy, pause }
}
