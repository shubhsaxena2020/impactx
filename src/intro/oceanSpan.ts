// @ts-nocheck
/**
 * Ocean Span, ported from the team's single-file scene (src/intro/vendor/ocean-span.reference.html).
 * The water/sky/bridge/grade code is the original; camera, scroll progress, models and lifecycle are added.
 * One WebGL context hosts everything: sea, bridge, logo, UP map, agent orb, volunteers.
 */
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { KEY, PIN_STORIES, pinReveal, smooth, clamp01 } from './timeline'

export interface OceanSpanOptions {
  lowPower?: boolean
  reducedMotion?: boolean
  onReady?: () => void
  onError?: (e: unknown) => void
}
export interface ScreenPoint {
  x: number
  y: number
  visible: boolean
  depth: number
}
export interface OceanSpanHandle {
  setProgress(t: number): void
  project(anchor: string): ScreenPoint | null
  dispose(): void
  stats(): { fps: number; drawCalls: number; triangles: number }
}

export function createOceanSpan(
  canvas: HTMLCanvasElement,
  opts: OceanSpanOptions = {},
): OceanSpanHandle {
  const lowPower = !!opts.lowPower
  const reduced = !!opts.reducedMotion

  const CFG = {
    sun: new THREE.Vector3(-0.55, 0.176, -0.85).normalize(),
    deckTop: 6.0, // world y of the road surface
    deckWidth: 22,
    halfLength: 1100, // bridge runs -1100..+1100 on X
    towerX: [-300, 300],
    towerTop: 152,
    cableZ: 9.2,
    waterSize: 3400,
    waterSegs: lowPower ? 200 : 420,
    fogDensity: 0.0013,
    fogColor: new THREE.Color(0.235, 0.19, 0.172),
  }

  // Gerstner wave bank. Longer waves only here — fine chop is added per-fragment.
  const WAVES = [
    { dir: [1.0, 0.32], len: 190, amp: 1.55, q: 0.55 },
    { dir: [0.72, 1.0], len: 104, amp: 0.85, q: 0.5 },
    { dir: [-0.45, 0.88], len: 58, amp: 0.42, q: 0.5 },
    { dir: [0.25, -1.0], len: 31, amp: 0.22, q: 0.45 },
    { dir: [0.92, 0.4], len: 17, amp: 0.11, q: 0.4 },
  ].map((w) => {
    const l = Math.hypot(w.dir[0], w.dir[1])
    return { ...w, dx: w.dir[0] / l, dz: w.dir[1] / l }
  })

  const HALF_PI = Math.PI / 2

  let renderer
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !lowPower,
      powerPreference: 'high-performance',
      stencil: false,
    })
  } catch (e) {
    opts.onError?.(e)
    throw e
  }
  const DPR = Math.min(window.devicePixelRatio || 1, 1.5)
  renderer.setPixelRatio(DPR)
  renderer.setSize(window.innerWidth, window.innerHeight, false)
  renderer.shadowMap.enabled = !lowPower
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.toneMapping = THREE.NoToneMapping
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace

  const scene = new THREE.Scene()
  scene.fog = new THREE.FogExp2(CFG.fogColor.getHex(), CFG.fogDensity)
  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.5, 30000)
  camera.position.set(95, 28, 210)

  /* ═══════════════════════════════════════════════════════════════════
   2. SHARED GLSL
   ═══════════════════════════════════════════════════════════════════ */

  const GLSL_NOISE = /* glsl */ `
  float hash21(vec2 p){
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float vnoise(vec2 p){
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm(vec2 p){
    float s = 0.0, a = 0.52;
    for (int i = 0; i < 5; i++){ s += a * vnoise(p); p = p * 2.03 + 11.7; a *= 0.5; }
    return s;
  }
`

  /* ═══════════════════════════════════════════════════════════════════
   3. SKY DOME
   ═══════════════════════════════════════════════════════════════════ */

  const skyUniforms = {
    uSunDir: { value: CFG.sun.clone() },
    uTime: { value: 0 },
    uSunColor: { value: new THREE.Color(1.0, 0.72, 0.44) },
    uTurbidity: { value: 1.0 },
  }

  const skyMaterial = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main(){
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
    fragmentShader: /* glsl */ `
    varying vec3 vDir;
    uniform vec3  uSunDir;
    uniform vec3  uSunColor;
    uniform float uTime;
    uniform float uTurbidity;

    ${GLSL_NOISE}

    vec3 skyBase(vec3 d, out float horizonMask){
      float h = clamp(d.y, -0.25, 1.0);
      float down = clamp(1.0 - h, 0.0, 1.0);
      vec3 zenith  = vec3(0.045, 0.070, 0.240);
      vec3 midsky  = vec3(0.200, 0.235, 0.470);
      vec3 horizon = vec3(0.920, 0.440, 0.360);
      float t2 = pow(down, 2.6);
      float t1 = pow(down, 13.0);
      vec3 col = mix(zenith, midsky, t2);
      col = mix(col, horizon, t1);
      // haze band below the horizon line
      col = mix(col, vec3(0.235, 0.190, 0.175), smoothstep(0.0, -0.16, d.y));
      horizonMask = smoothstep(0.42, 0.0, abs(d.y));
      return col;
    }

    void main(){
      vec3 d = normalize(vDir);
      float horizonMask;
      vec3 col = skyBase(d, horizonMask);

      float cosA = max(dot(d, uSunDir), 0.0);

      // wide atmospheric scatter around the sun
      col += vec3(1.00, 0.52, 0.26) * pow(cosA, 5.0)  * 0.10;
      col += vec3(1.00, 0.70, 0.42) * pow(cosA, 42.0) * 0.34;
      // the disc itself
      col += uSunColor * pow(cosA, 2600.0) * 11.0;

      // ---- cloud deck (projected onto a high plane) ----
      float hy = max(d.y, 0.045);
      vec2 cuv = d.xz / hy * 0.55;
      float drift = uTime * 0.0035;
      float base   = fbm(cuv * 0.50 + vec2(drift, drift * 0.35));
      float detail = fbm(cuv * 1.9  - vec2(drift * 1.6, drift * 0.5));
      float mask   = smoothstep(0.62, 0.92, base * 0.86 + detail * 0.26);
      mask *= smoothstep(0.02, 0.20, d.y);
      mask *= mix(1.0, 0.30, smoothstep(0.45, 0.0, horizonMask));

      vec3 cloudLit  = vec3(0.85, 0.56, 0.42);
      vec3 cloudDark = vec3(0.075, 0.070, 0.098);
      vec3 cloudCol  = mix(cloudDark, cloudLit, pow(cosA, 1.6) * 0.9 + 0.16);
      col = mix(col, cloudCol, mask * 0.90);

      // a long low streak of stratus on the water line, sells the scale
      float streak = smoothstep(0.86, 1.0, fbm(vec2(d.x * 2.4 / max(d.y, 0.02) * 0.05, 3.1)))
                   * smoothstep(0.0, 0.08, d.y) * smoothstep(0.14, 0.01, d.y);
      col = mix(col, vec3(0.42, 0.32, 0.29), streak * 0.55);

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
  })

  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(6000, 64, 40), skyMaterial)
  skyMesh.frustumCulled = false
  skyMesh.renderOrder = -1
  scene.add(skyMesh)

  /* ── environment map for PBR reflections ─────────────────────────── */
  {
    const envScene = new THREE.Scene()
    const envSky = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), skyMaterial)
    envScene.add(envSky)
    const pmrem = new THREE.PMREMGenerator(renderer)
    pmrem.compileEquirectangularShader()
    scene.environment = pmrem.fromScene(envScene, 0, 0.5, 60).texture
    scene.environmentIntensity = 0.85
    pmrem.dispose()
  }

  /* ═══════════════════════════════════════════════════════════════════
   4. LIGHTS
   ═══════════════════════════════════════════════════════════════════ */

  const sun = new THREE.DirectionalLight(0xffb277, 3.5)
  sun.position.copy(CFG.sun).multiplyScalar(1200)
  sun.castShadow = true
  sun.shadow.mapSize.set(lowPower ? 1024 : 2048, lowPower ? 1024 : 2048)
  sun.shadow.camera.near = 100
  sun.shadow.camera.far = 3200
  sun.shadow.camera.left = -420
  sun.shadow.camera.right = 420
  sun.shadow.camera.top = 260
  sun.shadow.camera.bottom = -120
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.6
  scene.add(sun)
  scene.add(sun.target)

  const fill = new THREE.HemisphereLight(0x88aacc, 0x1c2b30, 0.45)
  scene.add(fill)

  /* ═══════════════════════════════════════════════════════════════════
   5. OCEAN
   ═══════════════════════════════════════════════════════════════════ */

  const waveUniform = WAVES.map((w) => {
    const k = (2 * Math.PI) / w.len
    return new THREE.Vector4(w.dx, w.dz, w.amp, k)
  })
  const waveOmega = WAVES.map((w) => {
    const k = (2 * Math.PI) / w.len
    return new THREE.Vector2(Math.sqrt(9.8 * k), w.q)
  })

  const reflectRT = new THREE.WebGLRenderTarget(lowPower ? 512 : 1024, lowPower ? 256 : 512, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    type: THREE.HalfFloatType,
    colorSpace: THREE.NoColorSpace,
    depthBuffer: true,
  })
  reflectRT.texture.wrapS = reflectRT.texture.wrapT = THREE.ClampToEdgeWrapping

  /* ── procedural tileable wave normal map (pure JS, no assets) ────── */
  function makeWaterNormalTexture(S = 256) {
    const height = new Float32Array(S * S)
    const sinA = new Float32Array(S),
      cosA = new Float32Array(S)
    const sinB = new Float32Array(S),
      cosB = new Float32Array(S)

    for (let g = 0; g < 26; g++) {
      let kx = Math.round((Math.random() * 2 - 1) * 13)
      let ky = Math.round((Math.random() * 2 - 1) * 13)
      if (kx === 0 && ky === 0) kx = 1
      const amp = 1 / Math.pow(Math.hypot(kx, ky), 1.3)
      const phase = Math.random() * Math.PI * 2

      for (let x = 0; x < S; x++) {
        const a = (x / S) * kx * Math.PI * 2
        sinA[x] = Math.sin(a)
        cosA[x] = Math.cos(a)
      }
      for (let y = 0; y < S; y++) {
        const b = (y / S) * ky * Math.PI * 2 + phase
        sinB[y] = Math.sin(b)
        cosB[y] = Math.cos(b)
      }
      for (let y = 0; y < S; y++) {
        const sb = sinB[y],
          cb = cosB[y],
          row = y * S
        for (let x = 0; x < S; x++) {
          height[row + x] += amp * (sinA[x] * cb + cosA[x] * sb) // sin(a+b), no trig in the loop
        }
      }
    }

    const cv = document.createElement('canvas')
    cv.width = cv.height = S
    const ctx = cv.getContext('2d')
    const img = ctx.createImageData(S, S)
    const at = (x, y) => height[((y + S) % S) * S + ((x + S) % S)]
    const STRENGTH = 30

    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const dx = (at(x + 1, y) - at(x - 1, y)) * 0.5 * STRENGTH
        const dy = (at(x, y + 1) - at(x, y - 1)) * 0.5 * STRENGTH
        let nx = -dx,
          ny = -dy,
          nz = 1
        const len = Math.hypot(nx, ny, nz)
        nx /= len
        ny /= len
        nz /= len
        const i = (y * S + x) * 4
        img.data[i] = (nx * 0.5 + 0.5) * 255
        img.data[i + 1] = (ny * 0.5 + 0.5) * 255
        img.data[i + 2] = (nz * 0.5 + 0.5) * 255
        img.data[i + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)

    const tex = new THREE.CanvasTexture(cv)
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.colorSpace = THREE.NoColorSpace
    tex.minFilter = THREE.LinearMipmapLinearFilter
    tex.magFilter = THREE.LinearFilter
    tex.generateMipmaps = true
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy()
    return tex
  }
  const waterNormalTex = makeWaterNormalTexture(256)

  const waterUniforms = {
    uTime: { value: 0 },
    uWaves: { value: waveUniform },
    uOmega: { value: waveOmega },
    uSunDir: { value: CFG.sun.clone() },
    uSunColor: { value: new THREE.Color(1.0, 0.7, 0.46) },
    tReflect: { value: reflectRT.texture },
    tNormal: { value: waterNormalTex },
    uTexMatrix: { value: new THREE.Matrix4() },
    uFogColor: { value: CFG.fogColor.clone() },
    uFogDensity: { value: CFG.fogDensity },
    uDeepColor: { value: new THREE.Color(0.006, 0.03, 0.043) },
    uShallowColor: { value: new THREE.Color(0.03, 0.098, 0.112) },
    uBridge: { value: new THREE.Vector4(CFG.halfLength, CFG.deckWidth * 0.5, CFG.deckTop, 0) },
  }

  const waterMaterial = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    vertexShader: /* glsl */ `
    #define NW 5
    uniform float uTime;
    uniform vec4  uWaves[NW];
    uniform vec2  uOmega[NW];
    uniform mat4  uTexMatrix;

    varying vec3  vWorld;
    varying vec3  vNormalW;
    varying float vHeight;
    varying vec4  vReflectUv;

    float waveHeight(vec2 p, float t){
      float h = 0.0;
      for (int i = 0; i < NW; i++){
        vec4 w = uWaves[i];
        float phase = w.w * dot(w.xy, p) - uOmega[i].x * t;
        h += w.z * sin(phase);
      }
      return h;
    }

    void main(){
      vec2 p = position.xy;                  // local plane space, mesh carries the -90deg rotation
      float t = uTime;

      float h  = waveHeight(p, t);
      float e  = 1.5;
      float hx = waveHeight(p + vec2(e, 0.0), t);
      float hz = waveHeight(p + vec2(0.0, e), t);

      // horizontal choppiness (visual silhouette only)
      float dx = 0.0, dz = 0.0;
      for (int i = 0; i < NW; i++){
        vec4 w = uWaves[i];
        float phase = w.w * dot(w.xy, p) - uOmega[i].x * t;
        float q = uOmega[i].y / (w.w * max(w.z, 0.001) * float(NW));
        dx += q * w.x * cos(phase);
        dz += q * w.y * cos(phase);
      }

      vec4 world = modelMatrix * vec4(position.x + dx, position.y + dz, h, 1.0);

      vec3 nLocal = normalize(vec3(-(hx - h) / e, -(hz - h) / e, 1.0));
      vNormalW = normalize(mat3(modelMatrix) * nLocal);
      vWorld   = world.xyz;
      vHeight  = h;
      vReflectUv = uTexMatrix * world;

      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `,
    fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform vec3  uSunDir;
    uniform vec3  uSunColor;
    uniform sampler2D tReflect;
    uniform sampler2D tNormal;
    uniform vec3  uFogColor;
    uniform float uFogDensity;
    uniform vec3  uDeepColor;
    uniform vec3  uShallowColor;
    uniform vec4  uBridge;      // halfLength, halfWidth, deckTop

    varying vec3  vWorld;
    varying vec3  vNormalW;
    varying float vHeight;
    varying vec4  vReflectUv;

    ${GLSL_NOISE}

    // one octave of the wave normal map: rotated, scaled, drifting
    vec2 sampleSlope(vec2 p, float scale, vec2 drift, float rot){
      float c = cos(rot), s = sin(rot);
      vec2 q = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
      vec3 n = texture2D(tNormal, q * scale + drift).xyz * 2.0 - 1.0;
      return n.xy / max(n.z, 0.28);
    }

    void main(){
      vec3  V    = normalize(cameraPosition - vWorld);
      float dist = length(cameraPosition - vWorld);

      float detailFade = 1.0 / (1.0 + dist * 0.0035);
      float fineFade   = 1.0 / (1.0 + dist * 0.0130);

      // ---- layered wave normals ----
      vec2 slope = vec2(0.0);
      slope += sampleSlope(vWorld.xz, 0.0040, vec2( uTime * 0.0055,  uTime * 0.0021), 0.00) * 0.90;
      slope += sampleSlope(vWorld.xz, 0.0105, vec2(-uTime * 0.0120,  uTime * 0.0075), 1.15) * 0.62 * detailFade;
      slope += sampleSlope(vWorld.xz, 0.0280, vec2( uTime * 0.0250, -uTime * 0.0160), 2.40) * 0.36 * detailFade;
      slope += sampleSlope(vWorld.xz, 0.0700, vec2(-uTime * 0.0480, -uTime * 0.0310), 0.62) * 0.18 * fineFade;
      slope.x *= 1.14;        // stretch the chop across the wind

      vec3 N = normalize(vNormalW);
      vec3 Nw = normalize(vec3(N.x - slope.x * 0.40, N.y, N.z - slope.y * 0.40));

      // ---- planar reflection: distorted, and vertically smeared as it recedes ----
      vec2 ruv = vReflectUv.xy / max(vReflectUv.w, 0.0001);
      vec2 distort = vec2(Nw.x, Nw.z) * (0.030 / (1.0 + dist * 0.007));
      float smear = 0.0006 + 0.0022 / (1.0 + dist * 0.015);
      vec3 refl = texture2D(tReflect, clamp(ruv + distort * 1.0, vec2(0.001), vec2(0.999))).rgb * 0.5
                + texture2D(tReflect, clamp(ruv + distort * 1.7 + vec2(0.0,  smear), vec2(0.001), vec2(0.999))).rgb * 0.25
                + texture2D(tReflect, clamp(ruv + distort * 0.3 - vec2(0.0,  smear), vec2(0.001), vec2(0.999))).rgb * 0.25;

      // ---- water body ----
      float crest = smoothstep(-1.5, 2.5, vHeight);
      vec3 body = mix(uDeepColor, uShallowColor, crest * 0.55);
      float back = pow(max(dot(V, -uSunDir), 0.0), 3.0);
      body += vec3(0.030, 0.140, 0.115) * back * smoothstep(0.1, 1.7, vHeight);

      float ndv  = clamp(dot(Nw, V), 0.0, 1.0);
      float fres = clamp(0.035 + 0.965 * pow(1.0 - ndv, 5.0), 0.0, 1.0);
      vec3 col = mix(body, refl * 0.98, fres);

      // ---- sun glitter ----
      // Facet size has to grow with distance or the highlight turns into
      // per-pixel needle noise (the "crumpled foil" look). The gate keeps the
      // tight highlight from forming an even sheet of sheen.
      vec3 H = normalize(uSunDir + V);
      float ndh = max(dot(Nw, H), 0.0);
      float rough = mix(2600.0, 320.0, clamp(dist / 1400.0, 0.0, 1.0));
      float facetGate = smoothstep(0.18, 0.72, fbm(vWorld.xz * 0.021 + vec2(uTime * 0.02, 0.0)));
      float glint = pow(ndh, rough) * mix(9.0, 3.0, clamp(dist / 900.0, 0.0, 1.0)) * (0.45 + 0.85 * facetGate)
                  + pow(ndh, 220.0) * 0.55
                  + pow(ndh, 26.0) * 0.05;
      col += uSunColor * glint;

      // ---- foam ----
      float fn = fbm(vWorld.xz * 0.85 + vec2(uTime * 0.05, -uTime * 0.03));
      float crestFoam = smoothstep(1.60, 2.55, vHeight) * smoothstep(0.45, 0.85, fn);

      float bx = abs(vWorld.x) - uBridge.x;
      float bz = abs(vWorld.z) - uBridge.y;
      float outside = max(bx, bz);
      float hull = smoothstep(11.0, 0.0, outside) * smoothstep(0.0, 3.0, outside)
                 * smoothstep(0.32, 0.80, fbm(vWorld.xz * 1.6 - uTime * 0.12));
      float foam = clamp(crestFoam * 0.55 + hull * 0.9, 0.0, 1.0);
      col = mix(col, vec3(0.52, 0.57, 0.60), foam);

      // contact darkening directly under the deck
      col *= mix(1.0, 0.76, smoothstep(7.0, 0.0, outside) * 0.9);

      // ---- distance fog, matched to the sky haze ----
      float f = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
      col = mix(col, uFogColor, clamp(f, 0.0, 1.0));

      gl_FragColor = vec4(col, 1.0);
    }
  `,
  })

  const waterGeo = new THREE.PlaneGeometry(
    CFG.waterSize,
    CFG.waterSize,
    CFG.waterSegs,
    CFG.waterSegs,
  )
  const water = new THREE.Mesh(waterGeo, waterMaterial)
  water.rotation.x = -HALF_PI // rotation lives on the mesh; the shader works in local space
  water.frustumCulled = false
  water.name = 'ocean'
  scene.add(water)

  /* ── planar reflection camera ────────────────────────────────────── */
  const mirrorCam = new THREE.PerspectiveCamera()
  const texMatrix = new THREE.Matrix4()
  const _dir = new THREE.Vector3()
  const _up = new THREE.Vector3()
  const _look = new THREE.Vector3()

  function updateReflection() {
    const p = camera.position
    mirrorCam.position.set(p.x, -p.y, p.z)

    camera.getWorldDirection(_dir)
    _up.set(0, 1, 0).applyQuaternion(camera.quaternion)
    _up.y *= -1
    mirrorCam.up.copy(_up.normalize())
    _look.set(p.x + _dir.x, -(p.y + _dir.y), p.z + _dir.z)
    mirrorCam.lookAt(_look)

    mirrorCam.fov = camera.fov
    mirrorCam.aspect = camera.aspect
    mirrorCam.near = camera.near
    mirrorCam.far = camera.far
    mirrorCam.updateProjectionMatrix()
    mirrorCam.updateMatrixWorld(true)

    texMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
    texMatrix.multiply(mirrorCam.projectionMatrix)
    texMatrix.multiply(mirrorCam.matrixWorldInverse)

    waterUniforms.uTexMatrix.value.copy(texMatrix)

    water.visible = false
    const prev = renderer.getRenderTarget()
    renderer.setRenderTarget(reflectRT)
    renderer.clear()
    renderer.render(scene, mirrorCam)
    renderer.setRenderTarget(prev)
    water.visible = true
  }

  /* ═══════════════════════════════════════════════════════════════════
   6. MATERIALS
   ═══════════════════════════════════════════════════════════════════ */

  function asphaltTexture() {
    const S = 512
    const cv = document.createElement('canvas')
    cv.width = S
    cv.height = S * 2
    const g = cv.getContext('2d')
    g.fillStyle = '#2a2b2e'
    g.fillRect(0, 0, cv.width, cv.height)

    // aggregate speckle
    const img = g.getImageData(0, 0, cv.width, cv.height)
    const d = img.data
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 46
      d[i] = Math.max(0, Math.min(255, d[i] + n))
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n))
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * 0.9))
    }
    g.putImageData(img, 0, 0)

    // faint longitudinal wear
    for (let i = 0; i < 26; i++) {
      g.globalAlpha = 0.05 + Math.random() * 0.06
      g.fillStyle = Math.random() > 0.5 ? '#3a3b3f' : '#232427'
      g.fillRect(Math.random() * cv.width, 0, 2 + Math.random() * 9, cv.height)
    }
    g.globalAlpha = 1

    // markings: centre dashes + lane lines + edge lines
    const paint = '#d9d6c8'
    g.fillStyle = paint
    // centre dash
    g.fillRect(cv.width * 0.5 - 4, cv.height * 0.04, 8, cv.height * 0.44)
    // lane divisions
    g.globalAlpha = 0.75
    g.fillRect(cv.width * 0.25 - 3, 0, 6, cv.height)
    g.fillRect(cv.width * 0.75 - 3, 0, 6, cv.height)
    g.globalAlpha = 1
    // outer edge lines
    g.fillRect(cv.width * 0.035, 0, 7, cv.height)
    g.fillRect(cv.width * 0.965 - 7, 0, 7, cv.height)

    const tex = new THREE.CanvasTexture(cv)
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy()
    tex.colorSpace = THREE.SRGBColorSpace
    tex.repeat.set(1, 56)
    tex.rotation = 0
    return tex
  }

  const MAT = {
    deck: new THREE.MeshStandardMaterial({
      color: 0x9a9c9f,
      roughness: 0.78,
      metalness: 0.12,
      envMapIntensity: 0.7,
    }),
    road: new THREE.MeshStandardMaterial({
      map: asphaltTexture(),
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.35,
    }),
    steel: new THREE.MeshStandardMaterial({
      color: 0xb4432f,
      roughness: 0.52,
      metalness: 0.55,
      envMapIntensity: 0.9,
    }),
    steelDark: new THREE.MeshStandardMaterial({
      color: 0x40474d,
      roughness: 0.45,
      metalness: 0.72,
      envMapIntensity: 1.0,
    }),
    cable: new THREE.MeshStandardMaterial({
      color: 0x6d757c,
      roughness: 0.42,
      metalness: 0.85,
      envMapIntensity: 1.1,
    }),
    concrete: new THREE.MeshStandardMaterial({
      color: 0xb9b6ad,
      roughness: 0.88,
      metalness: 0.04,
      envMapIntensity: 0.55,
    }),
    lamp: new THREE.MeshBasicMaterial({ color: 0xffd9a0 }),
  }

  /* ═══════════════════════════════════════════════════════════════════
   7. THE BRIDGE
   ═══════════════════════════════════════════════════════════════════ */

  const bridge = new THREE.Group()
  scene.add(bridge)

  const L = CFG.halfLength
  const W = CFG.deckWidth

  /* ── 7a. deck: extruded cross-section ────────────────────────────── */
  {
    const s = new THREE.Shape()
    const hw = W / 2 // 13
    const rw = hw - 1.6 // road half width
    s.moveTo(-hw, -3.0)
    s.lineTo(-hw, 0.95)
    s.lineTo(-rw, 0.95)
    s.lineTo(-rw, 0.0)
    s.lineTo(rw, 0.0)
    s.lineTo(rw, 0.95)
    s.lineTo(hw, 0.95)
    s.lineTo(hw, -3.0)
    s.lineTo(-hw, -3.0)

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: L * 2,
      bevelEnabled: false,
      steps: 1,
      curveSegments: 1,
    })
    geo.translate(0, 0, -L)
    geo.rotateY(HALF_PI)
    geo.computeVertexNormals()

    const deck = new THREE.Mesh(geo, MAT.deck)
    deck.position.y = CFG.deckTop
    deck.castShadow = true
    deck.receiveShadow = true
    bridge.add(deck)
  }

  /* ── 7b. road surface ────────────────────────────────────────────── */
  {
    const roadW = W - 3.2
    const g = new THREE.PlaneGeometry(roadW, L * 2, 1, 1)
    g.rotateX(-HALF_PI)
    g.rotateY(HALF_PI)
    const road = new THREE.Mesh(g, MAT.road)
    road.position.y = CFG.deckTop + 0.015
    road.receiveShadow = true
    bridge.add(road)
  }

  /* ── 7c. under-deck girders & cross bracing ──────────────────────── */
  {
    const girders = []
    for (const gz of [-8.5, -3.2, 3.2, 8.5]) {
      const g = new THREE.BoxGeometry(L * 2, 1.5, 1.1)
      g.translate(0, CFG.deckTop - 3.7, gz)
      girders.push(g)
    }
    const gGeo = mergeGeometries(girders)
    const gm = new THREE.Mesh(gGeo, MAT.steelDark)
    gm.castShadow = true
    bridge.add(gm)

    const braceCount = Math.floor((L * 2) / 16)
    const braceGeo = new THREE.BoxGeometry(1.0, 1.05, 17.2)
    const braces = new THREE.InstancedMesh(braceGeo, MAT.steelDark, braceCount)
    const m = new THREE.Matrix4()
    for (let i = 0; i < braceCount; i++) {
      m.makeTranslation(-L + 8 + i * 16, CFG.deckTop - 4.1, 0)
      braces.setMatrixAt(i, m)
    }
    braces.instanceMatrix.needsUpdate = true
    braces.castShadow = true
    bridge.add(braces)
  }

  /* ── 7d. railings ────────────────────────────────────────────────── */
  {
    const railY = CFG.deckTop + 0.95
    const postGeo = new THREE.BoxGeometry(0.16, 1.5, 0.16)
    postGeo.translate(0, 0.75, 0)
    const perSide = Math.floor((L * 2) / 3.2)
    const posts = new THREE.InstancedMesh(postGeo, MAT.steelDark, perSide * 2)
    const m = new THREE.Matrix4()
    let n = 0
    for (const sgn of [-1, 1]) {
      for (let i = 0; i < perSide; i++) {
        m.makeTranslation(-L + 2 + i * 3.2, railY, sgn * (W / 2 - 0.35))
        posts.setMatrixAt(n++, m)
      }
    }
    posts.instanceMatrix.needsUpdate = true
    bridge.add(posts)

    for (const sgn of [-1, 1]) {
      for (const yy of [1.42, 0.95, 0.48]) {
        const r = new THREE.Mesh(new THREE.BoxGeometry(L * 2, 0.11, 0.11), MAT.steelDark)
        r.position.set(0, railY + yy, sgn * (W / 2 - 0.35))
        bridge.add(r)
      }
    }
  }

  /* ── 7e. street lamps ────────────────────────────────────────────── */
  {
    const parts = []
    const post = new THREE.CylinderGeometry(0.16, 0.26, 10, 10)
    post.translate(0, 5, 0)
    parts.push(post)
    const arm = new THREE.BoxGeometry(3.4, 0.24, 0.24)
    arm.translate(1.7, 10.05, 0)
    parts.push(arm)
    const head = new THREE.BoxGeometry(1.5, 0.26, 0.85)
    head.translate(3.1, 9.9, 0)
    parts.push(head)

    const lampGeo = mergeGeometries(parts)
    const spacing = 46
    const perSide = Math.floor((L * 2) / spacing) - 1
    const lamps = new THREE.InstancedMesh(lampGeo, MAT.steelDark, perSide * 2)
    const lens = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.25, 0.09, 0.66),
      MAT.lamp,
      perSide * 2,
    )
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const v = new THREE.Vector3()
    const sc = new THREE.Vector3(1, 1, 1)
    let n = 0
    for (const sgn of [-1, 1]) {
      for (let i = 0; i < perSide; i++) {
        const lx = -L + spacing * (i + 1)
        const lz = sgn * (W / 2 - 0.6)
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), sgn > 0 ? Math.PI : 0)
        v.set(lx, CFG.deckTop + 0.95, lz)
        m.compose(v, q, sc)
        lamps.setMatrixAt(n, m)
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), sgn > 0 ? Math.PI : 0)
        v.set(lx - sgn * 3.1, CFG.deckTop + 10.72, lz)
        m.compose(v, q, sc)
        lens.setMatrixAt(n, m)
        n++
      }
    }
    lamps.instanceMatrix.needsUpdate = true
    lens.instanceMatrix.needsUpdate = true
    bridge.add(lamps, lens)
  }

  /* ── 7f. towers ──────────────────────────────────────────────────── */
  function buildTower(x0) {
    const g = new THREE.Group()
    const baseY = -14
    const topY = CFG.towerTop
    const h = topY - baseY
    const lean = (2.2 * Math.PI) / 180

    for (const sgn of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.9, h, 4, 1), MAT.steel)
      leg.rotation.y = Math.PI / 4
      leg.scale.z = 1.15
      leg.position.set(0, baseY + h / 2, sgn * (W / 2 + 1.4))
      leg.rotation.z = 0
      leg.rotation.x = sgn * -lean
      leg.castShadow = true
      leg.receiveShadow = true
      // nudge the top inward to match the lean
      leg.position.z += Math.sin(lean) * h * 0.5 * -sgn
      g.add(leg)
    }

    // portal beams
    const beams = [
      [18, 3.0],
      [46, 2.4],
      [74, 2.2],
      [94, 3.4],
    ]
    for (const [y, thick] of beams) {
      const w = W + 2.8 - (y / topY) * 2.0
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.6, thick, w), MAT.steel)
      b.position.set(0, y, 0)
      b.castShadow = true
      g.add(b)
    }

    // saddle caps
    for (const sgn of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.0, 5.0), MAT.steelDark)
      cap.position.set(0, topY + 0.4, sgn * CFG.cableZ)
      cap.castShadow = true
      g.add(cap)
    }

    g.position.x = x0
    return g
  }
  for (const x of CFG.towerX) bridge.add(buildTower(x))

  /* ── 7g. main cables + hangers ───────────────────────────────────── */
  function cableY(x) {
    const tx = Math.abs(CFG.towerX[1])
    const ax = Math.abs(x)
    const saddle = CFG.towerTop + 1.2
    if (ax <= tx) {
      // main span parabola, low point just over the deck
      const low = CFG.deckTop + 3.6
      const t = ax / tx
      return low + (saddle - low) * t * t
    }
    // side span: steep drop past the tower, anchored at deck level near the ends
    const over = ax - tx
    const endX = L
    const t = over / (endX - tx)
    return saddle - (saddle - (CFG.deckTop + 0.6)) * (2 * t - t * t)
  }

  {
    const pts = []
    const steps = 220
    for (let i = 0; i <= steps; i++) {
      const x = -L + 2 * L * (i / steps)
      pts.push(new THREE.Vector3(x, cableY(x), 0))
    }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.05)

    for (const sgn of [-1, 1]) {
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 240, 0.62, 8, false), MAT.cable)
      tube.position.z = sgn * CFG.cableZ
      tube.castShadow = true
      bridge.add(tube)
    }

    // hangers
    const spacing = 9.0
    const xs = []
    for (let x = -L + 12; x <= L - 12; x += spacing) xs.push(x)
    const hangerGeo = new THREE.CylinderGeometry(0.1, 0.1, 1, 5)
    hangerGeo.translate(0, 0.5, 0)
    const hangers = new THREE.InstancedMesh(hangerGeo, MAT.cable, xs.length * 2)
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const v = new THREE.Vector3()
    const sc = new THREE.Vector3()
    let n = 0
    for (const sgn of [-1, 1]) {
      for (const x of xs) {
        const top = cableY(x)
        const bottom = CFG.deckTop + 0.95
        const len = top - bottom
        if (len < 0.4) {
          n++
          continue
        }
        v.set(x, bottom, sgn * CFG.cableZ)
        sc.set(1, len, 1)
        m.compose(v, q, sc)
        hangers.setMatrixAt(n++, m)
      }
    }
    hangers.instanceMatrix.needsUpdate = true
    bridge.add(hangers)
  }

  /* ═══════════════════════════════════════════════════════════════════
   8. POST PROCESSING
   ═══════════════════════════════════════════════════════════════════ */

  const composer = new EffectComposer(renderer)
  composer.setPixelRatio(DPR)
  composer.setSize(window.innerWidth, window.innerHeight)
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    lowPower ? 0.22 : 0.34,
    0.72,
    1.3,
  )
  composer.addPass(bloom)
  const GradeShader = {
    uniforms: {
      tDiffuse: { value: null },
      uTime: { value: 0 },
      uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      uExposure: { value: 0.92 },
      uVignette: { value: 0.85 },
      uGrain: { value: 0.028 },
    },
    vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
    fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2  uRes;
    uniform float uExposure;
    uniform float uVignette;
    uniform float uGrain;

    vec3 aces(vec3 x){
      x *= uExposure;
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    void main(){
      vec2 uv = vUv;
      vec2 c = uv - 0.5;
      float r = length(c);
      vec2 off = c * r * 0.0016;

      vec3 col;
      col.r = texture2D(tDiffuse, uv + off).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - off).b;

      col = aces(col);
      col = pow(col, vec3(1.0 / 2.2));      // linear -> sRGB

      // cool the shadows, warm the highlights
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(col, col * vec3(0.92, 0.98, 1.10), smoothstep(0.55, 0.0, lum) * 0.5);
      col = mix(col, col * vec3(1.05, 1.00, 0.94), smoothstep(0.55, 1.0, lum) * 0.5);

      float vig = smoothstep(1.22, 0.30, r);
      col *= mix(1.0, vig, uVignette);

      float g = fract(sin(dot(uv * uRes + uTime * 137.0, vec2(12.9898, 78.233))) * 43758.5453);
      col += (g - 0.5) * uGrain;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
  }
  const gradePass = new ShaderPass(GradeShader)
  composer.addPass(gradePass)

  function waveHeightAt(x, z, t) {
    let h = 0
    for (const w of WAVES) {
      const k = (2 * Math.PI) / w.len
      const omega = Math.sqrt(9.8 * k)
      h += w.amp * Math.sin(k * (w.dx * x + w.dz * z) - omega * t)
    }
    return h
  }

  /* ═══ SevaSetu stage objects (same scene, same context) ═══ */
  const anchors = {}
  const stage = new THREE.Group()
  scene.add(stage)
  const fillLight = new THREE.DirectionalLight(0xc9d2ff, 1.7)
  fillLight.position.set(0.3, 0.55, 1).multiplyScalar(300)
  scene.add(fillLight)
  const pinLight = new THREE.PointLight(0xb426ff, 0, 220)
  scene.add(pinLight)

  let logo = null,
    mapG = null,
    orb = null,
    vols = null
  const pins = [] // { name, obj, i }
  const agentHolders = []
  const orbitPivots = []
  const runners = []
  const loader = new GLTFLoader()
  const load = (url) =>
    new Promise((res, rej) => loader.load(url, (g) => res(g.scene), undefined, rej))
  const LOGO_POS = new THREE.Vector3(48, 70, 0)
  const MAP_POS = new THREE.Vector3(-235, 50, 70)
  const ORB_POS = new THREE.Vector3(-560, 56, 70)
  const VOL_POS = new THREE.Vector3(-150, CFG.deckTop + 0.02, 0)

  Promise.all([
    load('/models/setu.glb'),
    load('/models/up-map.glb'),
    load('/models/orb.glb'),
    load('/models/volunteer.glb'),
  ])
    .then(([s, m, o, v]) => {
      logo = s
      logo.scale.setScalar(17)
      logo.position.copy(LOGO_POS)
      logo.rotation.y = -0.18
      stage.add(logo)
      anchors.logo = logo
      mapG = m
      mapG.scale.setScalar(10)
      mapG.position.copy(MAP_POS)
      mapG.rotation.set(0.95, 0, 0)
      stage.add(mapG)
      // holographic landing pad on the water under the tilted map
      const pad = new THREE.Group()
      pad.position.set(MAP_POS.x, 3.2, MAP_POS.z)
      stage.add(pad)
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(48, 49, 96),
        new THREE.MeshBasicMaterial({
          color: 0x4c86f6,
          transparent: true,
          opacity: 0.6,
          side: THREE.DoubleSide,
        }),
      )
      ring.rotation.x = -Math.PI / 2
      const ring2 = new THREE.Mesh(
        new THREE.RingGeometry(34, 34.5, 96),
        new THREE.MeshBasicMaterial({
          color: 0xb426ff,
          transparent: true,
          opacity: 0.5,
          side: THREE.DoubleSide,
        }),
      )
      ring2.rotation.x = -Math.PI / 2
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(48, 96),
        new THREE.MeshBasicMaterial({
          color: 0x1b2f8f,
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      )
      disc.rotation.x = -Math.PI / 2
      disc.position.y = -0.05
      pad.add(ring, ring2, disc)
      mapG.traverse((c) => {
        if (c.name.startsWith('pin_')) {
          const name = c.name.slice(4)
          const idx = PIN_STORIES.findIndex((p) => p.pin === name)
          pins.push({ name, obj: c, i: idx })
          c.scale.setScalar(0.001)
          const head = new THREE.Object3D()
          head.position.set(0, 0.5, 0)
          c.add(head)
          anchors['pin_' + name] = head
        }
      })
      orb = o
      orb.scale.setScalar(19)
      orb.position.copy(ORB_POS)
      stage.add(orb)
      orb.traverse((c) => {
        if (c.name.startsWith('orbit_')) orbitPivots.push(c)
        if (c.name.startsWith('agent_') && c.name !== 'agent_orb') {
          agentHolders.push(c)
          anchors[c.name] = c
        }
      })
      anchors.orb = orb
      vols = new THREE.Group()
      vols.position.copy(VOL_POS)
      bridge.add(vols)
      vols.position.y = CFG.deckTop + 0.02
      const names = ['volunteer_book', 'volunteer_box', 'volunteer_flag']
      for (let i = 0; i < 10; i++) {
        const proto = v.getObjectByName(names[i % 3])
        const f = proto.clone(true)
        f.position.set(0, 0, 0)
        const lane = (i % 4) - 1.5
        const holder = new THREE.Group()
        holder.add(f)
        holder.scale.setScalar(2.6)
        holder.userData = { lane: lane * 4.4, phase: i * 0.9, speed: 0.9 + (i % 3) * 0.12, f }
        vols.add(holder)
        runners.push(holder)
      }
      anchors.volunteers = vols
      opts.onReady?.()
    })
    .catch((e) => {
      console.warn('SevaSetu models failed to load', e)
      opts.onReady?.()
    })

  /* ═══ camera path driven by scroll ═══ */
  const V = (x, y, z) => new THREE.Vector3(x, y, z)
  const KF = [
    { t: KEY.hero, pos: V(150, 30, 215), look: V(-12, 62, 25), fov: 42, ctr: V(48, 66, 0) },
    { t: KEY.up, pos: V(-150, 58, 235), look: V(-259, 46, 86), fov: 42, ctr: V(-235, 50, 70) },
    { t: KEY.agents, pos: V(-492, 66, 190), look: V(-606, 54, 70), fov: 42, ctr: V(-560, 56, 70) },
    { t: KEY.how, pos: V(-690, 16, 95), look: V(-850, 34, -60), fov: 46, ctr: V(-850, 34, -60) },
    { t: KEY.final, pos: V(-176, 74, 66), look: V(-208, 6, -4), fov: 44, ctr: V(-150, 6, 0) },
  ]
  const posCurve = new THREE.CatmullRomCurve3(
    KF.map((k) => k.pos),
    false,
    'centripetal',
  )
  const lookCurve = new THREE.CatmullRomCurve3(
    KF.map((k) => k.look),
    false,
    'centripetal',
  )
  // map scroll t to curve u so that each keyframe lands exactly on its section
  function curveU(t) {
    for (let i = 0; i < KF.length - 1; i++) {
      if (t <= KF[i + 1].t) {
        const f = (t - KF[i].t) / (KF[i + 1].t - KF[i].t)
        const e = smooth(0.2, 0.8, f)
        return (i + e) / (KF.length - 1)
      }
    }
    return 1
  }
  let targetProgress = 0,
    progress = 0
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 }
  const tmpC = new THREE.Vector3(),
    tmpP = new THREE.Vector3(),
    tmpL = new THREE.Vector3(),
    right = new THREE.Vector3()
  function applyCamera() {
    const u = curveU(clamp01(progress))
    posCurve.getPoint(u, tmpP)
    lookCurve.getPoint(u, tmpL)
    const fi = Math.min(KF.length - 2, Math.floor(u * (KF.length - 1)))
    const ff = u * (KF.length - 1) - fi
    const fov = KF[fi].fov + (KF[fi + 1].fov - KF[fi].fov) * ff
    // hero keeps a little more distance on narrow screens so the logo still fits
    if (camera.aspect < 0.8) {
      const k = clamp01((0.8 - camera.aspect) / 0.35)
      const c0 = KF[fi].ctr,
        c1 = KF[fi + 1].ctr
      if (c0 && c1) {
        tmpC.lerpVectors(c0, c1, ff)
        tmpL.lerp(tmpC, k)
        tmpL.y += 36 * k
      }
    }
    const narrow = camera.aspect < 0.8 ? 1 + (0.8 - camera.aspect) * 1.1 : 1
    if (narrow > 1) tmpP.sub(tmpL).multiplyScalar(narrow).add(tmpL)
    camera.fov = fov
    camera.position.copy(tmpP)
    camera.lookAt(tmpL)
    // mouse parallax
    right.set(1, 0, 0).applyQuaternion(camera.quaternion)
    camera.position.addScaledVector(right, mouse.sx * 5).addScaledVector(camera.up, mouse.sy * 2.5)
    camera.lookAt(tmpL)
    camera.updateProjectionMatrix()
  }
  window.addEventListener('pointermove', onPointer, { passive: true })
  function onPointer(e) {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1
    mouse.y = (e.clientY / window.innerHeight) * 2 - 1
  }

  /* ═══ per-frame stage animation ═══ */
  const q = new THREE.Quaternion(),
    pq = new THREE.Quaternion()
  function animateStage(time) {
    if (logo) {
      const reach = 0.5 + 0.5 * Math.sin(time * 0.6)
      const hl = logo.getObjectByName('hand_left'),
        hr = logo.getObjectByName('hand_right'),
        sp = logo.getObjectByName('spark')
      if (hl) hl.position.x = -0.22 + reach * 0.22
      if (hr) hr.position.x = 0.22 - reach * 0.22
      if (sp) sp.scale.setScalar(1 + 0.25 * Math.sin(time * 3.1) + reach * 0.15)
      logo.position.y = LOGO_POS.y + Math.sin(time * 0.7) * 1.4
      logo.rotation.y = -0.18 + Math.sin(time * 0.35) * 0.12 + mouse.sx * 0.1
    }
    if (mapG) {
      mapG.position.y = MAP_POS.y + Math.sin(time * 0.5) * 0.8
      mapG.rotation.z = Math.sin(time * 0.18) * 0.05
      for (const p of pins) {
        const r = p.i >= 0 ? pinReveal(progress, p.i) : smooth(0.15, 0.3, progress) * 0.85
        const pulse = 1 + 0.12 * Math.sin(time * 2.4 + p.obj.position.x * 3)
        p.obj.scale.setScalar(Math.max(0.001, r * pulse))
      }
    }
    if (orb) {
      orb.rotation.y = time * 0.12
      orb.getObjectByName('orb_core')?.rotation.set(time * 0.4, time * 0.55, 0)
      orbitPivots.forEach((pv, i) => {
        pv.rotation.y = (i / 5) * Math.PI * 2 + time * (0.28 + i * 0.03)
      })
      orb.updateWorldMatrix(true, true)
      for (const h of agentHolders) {
        h.parent.getWorldQuaternion(pq)
        h.quaternion.copy(pq).invert().multiply(camera.quaternion)
      }
    }
    if (vols) {
      const span = 52
      runners.forEach((r) => {
        const d = r.userData
        const x =
          ((((time * d.speed * 3.2 + d.phase * 9) % (span * 2)) + span * 2) % (span * 2)) - span
        r.position.set(-x, 0, d.lane * 0.55)
        r.rotation.y = -Math.PI / 2 + (d.lane > 0 ? 0 : Math.PI) * 0
        const w = time * 5.5 * d.speed + d.phase
        const f = d.f
        const lL = f.getObjectByName('leg_L'),
          lR = f.getObjectByName('leg_R')
        if (lL) lL.rotation.x = Math.sin(w) * 0.55
        if (lR) lR.rotation.x = -Math.sin(w) * 0.55
        f.position.y = Math.abs(Math.sin(w)) * 0.07
      })
    }
    // soft light that follows the map pins section
    pinLight.position.set(MAP_POS.x, MAP_POS.y + 40, MAP_POS.z + 20)
    pinLight.intensity = 2200 * smooth(0.12, 0.27, progress) * (1 - smooth(0.4, 0.5, progress))
  }

  /* ═══ loop ═══ */
  let _last = performance.now()
  const clock = {
    getDelta() {
      const n = performance.now()
      const d = (n - _last) / 1000
      _last = n
      return d
    },
  }
  let elapsed = 0,
    frames = 0,
    fpsT = 0,
    fps = 0,
    raf = 0,
    disposed = false,
    running = true
  function renderFrame(dt) {
    elapsed += dt
    mouse.sx += (mouse.x - mouse.sx) * Math.min(1, dt * 3)
    mouse.sy += (mouse.y - mouse.sy) * Math.min(1, dt * 3)
    progress += (targetProgress - progress) * Math.min(1, reduced ? 1 : dt * 4.5)
    waterUniforms.uTime.value = elapsed
    skyUniforms.uTime.value = elapsed
    gradePass.uniforms.uTime.value = elapsed
    const hC = waveHeightAt(0, 0, elapsed),
      hL = waveHeightAt(-160, 0, elapsed),
      hR = waveHeightAt(160, 0, elapsed)
    const hF = waveHeightAt(0, 40, elapsed),
      hA = waveHeightAt(0, -40, elapsed)
    bridge.position.y = hC * 0.55
    bridge.rotation.z = (hR - hL) * 0.00055
    bridge.rotation.x = (hF - hA) * 0.00085
    applyCamera()
    animateStage(elapsed)
    updateReflection()
    composer.render()
  }
  function frame() {
    raf = requestAnimationFrame(frame)
    if (!running) {
      clock.getDelta()
      return
    }
    const dt = Math.min(clock.getDelta(), 0.05)
    renderFrame(dt)
    frames++
    fpsT += dt
    if (fpsT > 0.5) {
      fps = frames / fpsT
      frames = 0
      fpsT = 0
    }
  }
  function onVis() {
    running = !document.hidden && !reduced
    if (running) clock.getDelta()
  }
  document.addEventListener('visibilitychange', onVis)
  function onResize() {
    const w = window.innerWidth,
      h = window.innerHeight
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h, false)
    composer.setSize(w, h)
    bloom.setSize(w, h)
    gradePass.uniforms.uRes.value.set(w, h)
    if (reduced) renderFrame(0)
  }
  window.addEventListener('resize', onResize)
  elapsed = 4
  if (reduced) {
    running = false
    progress = 0
    renderFrame(0)
  }
  frame()

  const proj = new THREE.Vector3()
  return {
    setProgress(t) {
      targetProgress = clamp01(t)
      if (reduced) {
        progress = targetProgress
        renderFrame(0)
      }
    },
    project(name) {
      const o = anchors[name]
      if (!o) return null
      o.getWorldPosition(proj)
      proj.project(camera)
      return {
        x: (proj.x * 0.5 + 0.5) * window.innerWidth,
        y: (-proj.y * 0.5 + 0.5) * window.innerHeight,
        visible: proj.z < 1 && proj.z > -1,
        depth: proj.z,
      }
    },
    stats() {
      return {
        fps,
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
      }
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', onVis)
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose()
        if (o.material)
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose())
      })
      reflectRT.dispose()
      composer.dispose?.()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
