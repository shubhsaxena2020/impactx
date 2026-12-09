/** Team Ocean Span v2, bundled and owned by the page. Metres, one WebGL context.
 * Reference geometry, dusk sky, water, red towers and traffic are preserved.
 */
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createVolunteers } from './volunteers'
import { clamp01, smooth } from './timeline'
import { storyCameraAt, bridgeChapter, bridgeCameraAt } from './bridgeMotion'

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
  setBridgeProgress(t: number, active: boolean): void
  setReducedMotion(reduced: boolean): void
  inspect(): {
    bridge: {
      progress: number
      spread: number
      chapter: number
      parts: { name: string; position: number[] }[]
    }
    volunteers: number[][]
    visibleVolunteers: number
    waterSegments: number
    traffic: number
    view: number
    camera: number[]
  }
  project(anchor: string): ScreenPoint | null
  dispose(): void
  stats(): { fps: number; drawCalls: number; triangles: number }
}

export function createOceanSpan(
  canvas: HTMLCanvasElement,
  opts: OceanSpanOptions = {},
): OceanSpanHandle {
  const lowPower = !!opts.lowPower
  let reduced = !!opts.reducedMotion
  const CFG = {
    sun: new THREE.Vector3(-0.8, 0.122, -0.58).normalize(),

    deckTop: 74, // road surface: 70 m clearance + deck structure
    deckWidth: 45,
    halfLength: 1781.5, // 770 + 2023 + 770 = 3563 m
    towerX: [-1011.5, 1011.5],
    towerTop: 318,
    cableZ: 19, // 38 m between cable planes at the towers
    boxGap: 9, // the twin boxes are 9 m apart
    pierTop: 30, // concrete piers standing proud of the sea

    waterSize: 9000,
    waterSegs: lowPower ? 180 : 720,
    fogDensity: 0.00028,
    fogColor: new THREE.Color(0.52, 0.375, 0.285),
  }

  // Gerstner wave bank. Longer waves only here — fine chop is added per-fragment.
  const WAVES = [
    { dir: [1.0, 0.32], len: 240, amp: 2.1, q: 0.55 },
    { dir: [0.72, 1.0], len: 130, amp: 1.1, q: 0.5 },
    { dir: [-0.45, 0.88], len: 72, amp: 0.48, q: 0.5 },
    { dir: [0.25, -1.0], len: 44, amp: 0.22, q: 0.45 },
    { dir: [0.92, 0.4], len: 29, amp: 0.1, q: 0.4 },
  ].map((w) => {
    const l = Math.hypot(w.dir[0], w.dir[1])
    return { ...w, dx: w.dir[0] / l, dz: w.dir[1] / l }
  })

  const HALF_PI = Math.PI / 2

  /* ═══════════════════════════════════════════════════════════════════
   1. RENDERER / SCENE / CAMERA
   ═══════════════════════════════════════════════════════════════════ */

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !lowPower,
    powerPreference: 'high-performance',
    stencil: false,
  })
  const DPR = Math.min(window.devicePixelRatio || 1, lowPower ? 1 : 1.25)
  renderer.setPixelRatio(DPR)
  renderer.setSize(innerWidth, innerHeight, false)
  renderer.info.autoReset = false
  renderer.shadowMap.enabled = !lowPower
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.toneMapping = THREE.NoToneMapping
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  const scene = new THREE.Scene()
  scene.fog = new THREE.FogExp2(CFG.fogColor.getHex(), CFG.fogDensity)
  const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 1, 60000)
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
      vec3 zenith  = vec3(0.030, 0.082, 0.205);
      vec3 midsky  = vec3(0.155, 0.265, 0.440);
      vec3 horizon = vec3(0.880, 0.500, 0.290);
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
      col += vec3(1.00, 0.70, 0.42) * pow(cosA, 42.0) * 0.20;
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

      // no land shapes at all on the water line — open ocean, only haze

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
  })

  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(6000, 64, 40), skyMaterial)
  skyMesh.frustumCulled = false
  skyMesh.renderOrder = -1
  scene.add(skyMesh)

  /* ── environment map for PBR reflections ─────────────────────────── */
  let skyEnvironment: THREE.WebGLRenderTarget
  {
    const envScene = new THREE.Scene()
    const envSky = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), skyMaterial)
    envScene.add(envSky)
    const pmrem = new THREE.PMREMGenerator(renderer)
    pmrem.compileEquirectangularShader()
    skyEnvironment = pmrem.fromScene(envScene, 0, 0.5, 60)
    scene.environment = skyEnvironment.texture
    envSky.geometry.dispose()
    scene.environmentIntensity = 0.85
    pmrem.dispose()
  }

  /* ═══════════════════════════════════════════════════════════════════
   4. LIGHTS
   ═══════════════════════════════════════════════════════════════════ */

  const sun = new THREE.DirectionalLight(0xffb277, 3.5)
  sun.position.copy(CFG.sun).multiplyScalar(3000)
  sun.castShadow = !lowPower
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.camera.near = 400
  sun.shadow.camera.far = 7000
  sun.shadow.camera.left = -1250
  sun.shadow.camera.right = 1250
  sun.shadow.camera.top = 700
  sun.shadow.camera.bottom = -260
  sun.shadow.bias = -0.0012
  sun.shadow.normalBias = 2.5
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
    const ctx = cv.getContext('2d')!
    const img = ctx.createImageData(S, S)
    const at = (x: number, y: number) => height[((y + S) % S) * S + ((x + S) % S)]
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
    uDeepColor: { value: new THREE.Color(0.005, 0.024, 0.034) },
    uShallowColor: { value: new THREE.Color(0.022, 0.066, 0.078) },
    uPiers: { value: [new THREE.Vector2(CFG.towerX[0], 0), new THREE.Vector2(CFG.towerX[1], 0)] },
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
    uniform vec2  uPiers[2];    // pier positions in the xz plane

    varying vec3  vWorld;
    varying vec3  vNormalW;
    varying float vHeight;
    varying vec4  vReflectUv;

    ${GLSL_NOISE}

    // one octave of the wave normal map: rotated, scaled, drifting
    vec2 sampleSlope(vec2 p, float scale, vec2 drift, float rot){
      float c = cos(rot), s = sin(rot);
      vec2 q = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
      vec2 uv = q * scale + drift;
      // domain warp in UV space — this is what actually breaks the tile lattice
      uv += 0.075 * vec2(sin(uv.y * 5.7 + drift.x * 11.0),
                         cos(uv.x * 4.9 - drift.y * 9.0));
      vec3 n = texture2D(tNormal, uv).xyz * 2.0 - 1.0;
      return n.xy / max(n.z, 0.32);
    }

    void main(){
      vec3  V    = normalize(cameraPosition - vWorld);
      float dist = length(cameraPosition - vWorld);

      float detailFade = 1.0 / (1.0 + dist * 0.0035);
      float fineFade   = 1.0 / (1.0 + dist * 0.0130);

      // ---- layered wave normals ----
      vec2 slope = vec2(0.0);
      // Energy is deliberately weighted toward the small scales: a dominant
      // low-frequency octave reads as soft "blobs" instead of chop.
      slope += sampleSlope(vWorld.xz, 0.0024, vec2( uTime * 0.0042,  uTime * 0.0016), 0.00) * 0.14;
      slope += sampleSlope(vWorld.xz, 0.0063, vec2(-uTime * 0.0090,  uTime * 0.0058), 1.15) * 0.46 * detailFade;
      slope += sampleSlope(vWorld.xz, 0.0165, vec2( uTime * 0.0190, -uTime * 0.0120), 2.40) * 0.48 * detailFade;
      slope += sampleSlope(vWorld.xz, 0.0420, vec2(-uTime * 0.0360, -uTime * 0.0230), 0.62) * 0.38 * fineFade;
      slope += sampleSlope(vWorld.xz, 0.1050, vec2( uTime * 0.0700,  uTime * 0.0410), 1.90) * 0.22 * fineFade;
      slope.x *= 1.14;        // stretch the chop across the wind

      vec3 N = normalize(vNormalW);
      slope = clamp(slope, -1.6, 1.6);              // no runaway facets
      vec3 Nw = normalize(vec3(N.x - slope.x * 0.22, N.y, N.z - slope.y * 0.22));

      // ---- planar reflection: distorted, and vertically smeared as it recedes ----
      vec2 ruv = vReflectUv.xy / max(vReflectUv.w, 0.0001);
      vec2 distort = vec2(Nw.x, Nw.z) * (0.014 / (1.0 + dist * 0.007));
      float smear = 0.0006 + 0.0022 / (1.0 + dist * 0.015);
      vec3 refl = texture2D(tReflect, clamp(ruv + distort * 1.0, vec2(0.001), vec2(0.999))).rgb * 0.5
                + texture2D(tReflect, clamp(ruv + distort * 1.7 + vec2(0.0,  smear), vec2(0.001), vec2(0.999))).rgb * 0.25
                + texture2D(tReflect, clamp(ruv + distort * 0.3 - vec2(0.0,  smear), vec2(0.001), vec2(0.999))).rgb * 0.25;

      // ---- water body ----
      float crest = smoothstep(-1.5, 2.5, vHeight);
      vec3 body = mix(uDeepColor, uShallowColor, crest * 0.28);
      float back = pow(max(dot(V, -uSunDir), 0.0), 3.0);
      body += vec3(0.025, 0.065, 0.060) * back * smoothstep(0.1, 1.7, vHeight);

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
      float glint = pow(ndh, rough) * mix(5.5, 2.2, clamp(dist / 900.0, 0.0, 1.0)) * (0.45 + 0.85 * facetGate)
                  + pow(ndh, 220.0) * 0.38
                  + pow(ndh, 26.0) * 0.045;
      col += uSunColor * glint;

      // ---- foam ----
      vec2 warp = vec2(fbm(vWorld.xz * 0.013), fbm(vWorld.zx * 0.019 + 7.0));
      float fn = fbm(vWorld.xz * 0.047 + warp * 2.7 + vec2(uTime * 0.023, -uTime * 0.017));
      float aa = max(fwidth(vHeight) * 1.8, 0.38);
      float crestFoam = smoothstep(1.9 - aa, 3.0 + aa, vHeight) * smoothstep(0.3, 0.88, fn);

      // churn and foam where the two piers meet the sea
      float pierFoam = 0.0;
      float pierShade = 0.0;
      for (int i = 0; i < 2; i++) {
        float d = length(vWorld.xz - uPiers[i]);
        pierFoam += smoothstep(58.0, 30.0, d) * smoothstep(12.0, 32.0, d)
                  * (0.45 + 0.55 * fbm(vWorld.xz * 0.09 + uTime * 0.15));
        pierShade += smoothstep(150.0, 24.0, d);
      }
      float foam = clamp(crestFoam * 0.16 + pierFoam * 0.24, 0.0, 1.0);
      col = mix(col, col * 1.14 + vec3(0.035, 0.045, 0.047), foam);
      col *= mix(1.0, 0.80, clamp(pierShade, 0.0, 1.0) * 0.7);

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
   7. THE BRIDGE — 1915 Çanakkale proportions, built as addressable
      assemblies so the scroll sequence can take it apart.
   ═══════════════════════════════════════════════════════════════════ */

  const bridge = new THREE.Group()
  scene.add(bridge)

  const L = CFG.halfLength // 1781.5
  const HW = CFG.deckWidth / 2 // 22.5
  const TX = CFG.towerX[1] // 1011.5
  const SADDLE = CFG.towerTop + 2 // cable seat height

  const PARTS: THREE.Group[] = []
  function makePart(name: string, explode: [number, number, number]) {
    const g = new THREE.Group()
    g.name = name
    g.userData.explode = new THREE.Vector3(explode[0], explode[1], explode[2])
    g.userData.base = new THREE.Vector3()
    bridge.add(g)
    PARTS.push(g)
    return g
  }

  /* ── painted tower livery: the red / white banding ───────────────── */
  function towerBandTexture() {
    const cv = document.createElement('canvas')
    cv.width = 8
    cv.height = 1024
    const g = cv.getContext('2d')!
    const bands = 9
    for (let i = 0; i < bands; i++) {
      g.fillStyle = i % 2 === 0 ? '#b83226' : '#e8e4d9'
      g.fillRect(0, (i / bands) * 1024, 8, 1024 / bands + 1)
    }
    const t = new THREE.CanvasTexture(cv)
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = renderer.capabilities.getMaxAnisotropy()
    return t
  }

  /* ── road: six lanes, median, shoulders ──────────────────────────── */
  function asphaltTexture() {
    const W2 = 512,
      H2 = 1024 // u = across 42 m, v = 40 m of length
    const cv = document.createElement('canvas')
    cv.width = W2
    cv.height = H2
    const g = cv.getContext('2d')!
    g.fillStyle = '#2b2c30'
    g.fillRect(0, 0, W2, H2)

    const img = g.getImageData(0, 0, W2, H2)
    const d = img.data
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 40
      d[i] += n
      d[i + 1] += n
      d[i + 2] += n * 0.92
    }
    g.putImageData(img, 0, 0)

    const px = W2 / 42 // pixels per metre across
    const m2x = (m: number) => (m + 21) * px

    // shoulders get a slightly lighter, smoother surface
    g.fillStyle = '#34353a'
    g.fillRect(0, 0, m2x(-11.2), H2)
    g.fillRect(m2x(11.2), 0, W2 - m2x(11.2), H2)

    const paint = (m: number, w: number, dashed: boolean) => {
      g.fillStyle = 'rgba(232,229,214,0.92)'
      if (!dashed) {
        g.fillRect(m2x(m) - w / 2, 0, w, H2)
        return
      }
      const dash = H2 * 0.15,
        gap = H2 * 0.22
      for (let y = 0; y < H2; y += dash + gap) g.fillRect(m2x(m) - w / 2, y, w, dash)
    }

    paint(-0.9, 4, false) // median edge lines
    paint(0.9, 4, false)
    for (const m of [-4.4, -7.9, 4.4, 7.9]) paint(m, 3, true) // lane divisions
    paint(-11.4, 5, false) // outer edge lines
    paint(11.4, 5, false)

    const tex = new THREE.CanvasTexture(cv)
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy()
    tex.repeat.set(1, Math.round((L * 2) / 40))
    return tex
  }

  /* ── materials ───────────────────────────────────────────────────── */
  const MAT = {
    deckSteel: new THREE.MeshStandardMaterial({
      color: 0x9fa4a8,
      roughness: 0.62,
      metalness: 0.55,
      envMapIntensity: 0.9,
    }),
    road: new THREE.MeshStandardMaterial({
      map: asphaltTexture(),
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.3,
    }),
    tower: new THREE.MeshStandardMaterial({
      map: towerBandTexture(),
      roughness: 0.55,
      metalness: 0.25,
      envMapIntensity: 0.85,
    }),
    towerRed: new THREE.MeshStandardMaterial({
      color: 0xb83226,
      roughness: 0.55,
      metalness: 0.3,
      envMapIntensity: 0.8,
    }),
    cable: new THREE.MeshStandardMaterial({
      color: 0x7d848a,
      roughness: 0.42,
      metalness: 0.85,
      envMapIntensity: 1.1,
    }),
    concrete: new THREE.MeshStandardMaterial({
      color: 0xb5b2a8,
      roughness: 0.92,
      metalness: 0.03,
      envMapIntensity: 0.5,
    }),
    barrier: new THREE.MeshStandardMaterial({
      color: 0xc8c5bb,
      roughness: 0.88,
      metalness: 0.05,
      envMapIntensity: 0.5,
    }),
    rail: new THREE.MeshStandardMaterial({
      color: 0x555b60,
      roughness: 0.45,
      metalness: 0.8,
      envMapIntensity: 1.0,
    }),
    lamp: new THREE.MeshBasicMaterial({ color: 0xffdca8 }),
    carBody: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.55,
      envMapIntensity: 1.2,
    }),
    carDark: new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.55, metalness: 0.4 }),
    headlight: new THREE.MeshBasicMaterial({ color: 0xfff3d6 }),
    taillight: new THREE.MeshBasicMaterial({ color: 0xff2b18 }),
  }

  /* ── 7a. deck slab + parapets ────────────────────────────────────── */
  const partDeck = makePart('deck', [0, 0, 0])
  {
    const s = new THREE.Shape()
    s.moveTo(-HW, -1.3)
    s.lineTo(-HW, 1.5)
    s.lineTo(-HW + 1.3, 1.5)
    s.lineTo(-HW + 1.3, 0)
    s.lineTo(HW - 1.3, 0)
    s.lineTo(HW - 1.3, 1.5)
    s.lineTo(HW, 1.5)
    s.lineTo(HW, -1.3)
    s.lineTo(-HW, -1.3)

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: L * 2,
      bevelEnabled: false,
      steps: 1,
      curveSegments: 1,
    })
    geo.translate(0, 0, -L)
    geo.rotateY(HALF_PI)
    geo.computeVertexNormals()

    const deck = new THREE.Mesh(geo, MAT.deckSteel)
    deck.position.y = CFG.deckTop
    deck.castShadow = true
    deck.receiveShadow = true
    partDeck.add(deck)
  }

  /* ── 7b. road surface + median barrier ───────────────────────────── */
  const partRoad = makePart('road', [0, 70, 0])
  {
    const g = new THREE.PlaneGeometry(42, L * 2, 1, 1)
    g.rotateX(-HALF_PI)
    g.rotateY(HALF_PI)
    const road = new THREE.Mesh(g, MAT.road)
    road.position.y = CFG.deckTop + 0.02
    road.receiveShadow = true
    partRoad.add(road)

    const median = new THREE.Mesh(new THREE.BoxGeometry(L * 2, 0.95, 1.1), MAT.barrier)
    median.position.set(0, CFG.deckTop + 0.5, 0)
    median.castShadow = true
    partRoad.add(median)
  }

  /* ── 7c. twin box girder + cross bracing ─────────────────────────── */
  const partGirders = makePart('girders', [0, -52, 0])
  {
    const boxes = []
    const boxZ = CFG.boxGap / 2 + 5.5 // 4.5 + 5.5 = 10
    for (const sgn of [-1, 1]) {
      const b = new THREE.BoxGeometry(L * 2, 6.2, 11)
      b.translate(0, CFG.deckTop - 4.4, sgn * boxZ)
      boxes.push(b)
    }
    const gm = new THREE.Mesh(mergeGeometries(boxes), MAT.deckSteel)
    gm.castShadow = true
    gm.receiveShadow = true
    partGirders.add(gm)

    const braceCount = Math.floor((L * 2) / 26)
    const braces = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.6, 2.6, 9.2),
      MAT.deckSteel,
      braceCount,
    )
    const m = new THREE.Matrix4()
    for (let i = 0; i < braceCount; i++) {
      m.makeTranslation(-L + 13 + i * 26, CFG.deckTop - 5.2, 0)
      braces.setMatrixAt(i, m)
    }
    braces.instanceMatrix.needsUpdate = true
    braces.castShadow = true
    partGirders.add(braces)
  }

  /* ── 7d. parapet railings ────────────────────────────────────────── */
  const partRailL = makePart('railL', [0, 140, -60])
  const partRailR = makePart('railR', [0, 140, 60])
  {
    const railY = CFG.deckTop + 1.5
    for (const [sgn, part] of [
      [-1, partRailL],
      [1, partRailR],
    ] as [number, THREE.Group][]) {
      const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 1.5, 0.22), MAT.rail, 220)
      const m = new THREE.Matrix4()
      const step = (L * 2) / 220
      for (let i = 0; i < 220; i++) {
        m.makeTranslation(-L + i * step, railY + 0.75, sgn * (HW - 1.9))
        posts.setMatrixAt(i, m)
      }
      posts.instanceMatrix.needsUpdate = true
      part.add(posts)

      for (const yy of [1.45, 1.0, 0.55]) {
        const r = new THREE.Mesh(new THREE.BoxGeometry(L * 2, 0.16, 0.16), MAT.rail)
        r.position.set(0, railY + yy, sgn * (HW - 1.9))
        part.add(r)
      }
    }
  }

  /* ── 7e. lamp columns ────────────────────────────────────────────── */
  const partLamps = makePart('lamps', [0, 196, 0])
  {
    const parts = []
    const post = new THREE.CylinderGeometry(0.22, 0.36, 13, 8)
    post.translate(0, 6.5, 0)
    parts.push(post)
    const arm = new THREE.BoxGeometry(4.2, 0.3, 0.3)
    arm.translate(2.1, 13, 0)
    parts.push(arm)
    const head = new THREE.BoxGeometry(1.9, 0.3, 1.0)
    head.translate(3.9, 12.8, 0)
    parts.push(head)

    const lampGeo = mergeGeometries(parts)
    const spacing = 54
    const perSide = Math.floor((L * 2) / spacing)
    const lamps = new THREE.InstancedMesh(lampGeo, MAT.rail, perSide * 2)
    const lens = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.6, 0.12, 0.8),
      MAT.lamp,
      perSide * 2,
    )
    const m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      v = new THREE.Vector3(),
      sc = new THREE.Vector3(1, 1, 1)
    let n = 0
    for (const sgn of [-1, 1]) {
      for (let i = 0; i < perSide; i++) {
        const lx = -L + spacing * (i + 0.5)
        const lz = sgn * (HW - 1.1)
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), sgn > 0 ? Math.PI : 0)
        v.set(lx, CFG.deckTop + 1.5, lz)
        m.compose(v, q, sc)
        lamps.setMatrixAt(n, m)
        v.set(lx - sgn * 3.9, CFG.deckTop + 14.3, lz)
        m.compose(v, q, sc)
        lens.setMatrixAt(n, m)
        n++
      }
    }
    lamps.instanceMatrix.needsUpdate = true
    lens.instanceMatrix.needsUpdate = true
    partLamps.add(lamps, lens)
  }

  /* ── 7f. pylons: two tapered legs, cross beams, cable saddles ────── */
  function buildTower() {
    const g = new THREE.Group()
    const baseY = CFG.pierTop
    const h = CFG.towerTop - baseY

    for (const sgn of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 5.2, h, 4, 1), MAT.tower)
      leg.rotation.y = Math.PI / 4
      leg.scale.z = 1.45
      leg.position.set(0, baseY + h / 2, sgn * CFG.cableZ)
      leg.castShadow = true
      leg.receiveShadow = true
      g.add(leg)
    }

    for (const [y, thick] of [
      [120, 4.2],
      [232, 3.6],
      [306, 5.0],
    ]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(6.4, thick, CFG.cableZ * 2 + 8), MAT.towerRed)
      b.position.set(0, y, 0)
      b.castShadow = true
      g.add(b)
    }

    for (const sgn of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(9, 4.5, 8), MAT.rail)
      cap.position.set(0, CFG.towerTop + 1, sgn * CFG.cableZ)
      cap.castShadow = true
      g.add(cap)
    }
    return g
  }

  const partTowerL = makePart('towerL', [-190, 0, 0])
  const partTowerR = makePart('towerR', [190, 0, 0])
  partTowerL.position.x = CFG.towerX[0]
  partTowerR.position.x = CFG.towerX[1]
  partTowerL.add(buildTower())
  partTowerR.add(buildTower())

  /* ── 7g. concrete piers standing in the sea ──────────────────────── */
  const partPierL = makePart('pierL', [0, 0, 0])
  const partPierR = makePart('pierR', [0, 0, 0])
  {
    for (const [x, part] of [
      [CFG.towerX[0], partPierL],
      [CFG.towerX[1], partPierR],
    ] as [number, THREE.Group][]) {
      const g = new THREE.Group()
      // wide caisson at the waterline
      const base = new THREE.Mesh(new THREE.BoxGeometry(52, 64, 40), MAT.concrete)
      base.position.y = -30
      base.castShadow = true
      base.receiveShadow = true
      g.add(base)
      // tapering shaft up to the tower base
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(11, 17, CFG.pierTop + 12, 4, 1),
        MAT.concrete,
      )
      shaft.rotation.y = Math.PI / 4
      shaft.scale.z = 0.72
      shaft.position.y = (CFG.pierTop + 12) / 2 - 4
      shaft.castShadow = true
      shaft.receiveShadow = true
      g.add(shaft)
      g.position.x = x
      part.add(g)
    }
  }

  /* ── 7h. cable anchorages at the deck ends ───────────────────────── */
  const partAnchorL = makePart('anchorL', [0, 0, 0])
  const partAnchorR = makePart('anchorR', [0, 0, 0])
  {
    for (const [x, part] of [
      [-L, partAnchorL],
      [L, partAnchorR],
    ] as [number, THREE.Group][]) {
      const g = new THREE.Group()
      const blk = new THREE.Mesh(new THREE.BoxGeometry(90, 96, 58), MAT.concrete)
      blk.position.y = 14
      blk.castShadow = true
      blk.receiveShadow = true
      g.add(blk)
      g.position.x = x
      part.add(g)
    }
  }

  /* ── 7i. main cables + hangers ───────────────────────────────────── */
  function cableY(x: number) {
    const ax = Math.abs(x)
    const low = CFG.deckTop + 12
    const anchorY = CFG.deckTop - 16
    if (ax <= TX) {
      const t = ax / TX
      return low + (SADDLE - low) * t * t
    }
    const t = Math.min(1, (ax - TX) / (L - TX))
    return SADDLE - (SADDLE - anchorY) * (2 * t - t * t)
  }

  const partCableL = makePart('cableL', [0, 310, -150])
  const partCableR = makePart('cableR', [0, 310, 150])
  const partHangers = makePart('hangers', [0, 250, 0])
  {
    const pts = []
    const steps = 300
    for (let i = 0; i <= steps; i++) {
      const x = -L + 2 * L * (i / steps)
      pts.push(new THREE.Vector3(x, cableY(x), 0))
    }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.02)
    const cableGeo = new THREE.TubeGeometry(curve, 420, 0.95, 8, false)

    for (const [sgn, part] of [
      [-1, partCableL],
      [1, partCableR],
    ] as [number, THREE.Group][]) {
      const tube = new THREE.Mesh(cableGeo, MAT.cable)
      tube.position.z = sgn * CFG.cableZ
      tube.castShadow = true
      part.add(tube)
    }

    const spacing = 20
    const xs = []
    for (let x = -L + 26; x <= L - 26; x += spacing) xs.push(x)
    const hangerGeo = new THREE.CylinderGeometry(0.16, 0.16, 1, 5)
    hangerGeo.translate(0, 0.5, 0)
    // collect first — leftover identity matrices would leave ghost rods at the origin
    const list = []
    for (const sgn of [-1, 1]) {
      for (const x of xs) {
        const bottom = CFG.deckTop + 1.4
        const len = cableY(x) - bottom
        if (len >= 1) list.push({ x, z: sgn * CFG.cableZ, bottom, len })
      }
    }
    const hangers = new THREE.InstancedMesh(hangerGeo, MAT.cable, list.length)
    const m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      v = new THREE.Vector3(),
      sc = new THREE.Vector3()
    list.forEach((h, i) => {
      v.set(h.x, h.bottom, h.z)
      sc.set(1, h.len, 1)
      m.compose(v, q, sc)
      hangers.setMatrixAt(i, m)
    })
    hangers.instanceMatrix.needsUpdate = true
    partHangers.add(hangers)
  }

  /* ═══════════════════════════════════════════════════════════════════
   7j. TRAFFIC — instanced cars streaming both ways
   ═══════════════════════════════════════════════════════════════════ */

  const LANES = [2.45, 5.95, 9.45] // lane centres, mirrored
  const CAR_SPAN = L * 2 - 60

  function carGeometries() {
    // body + cabin, built facing +X
    const body = new THREE.BoxGeometry(4.7, 0.95, 1.95)
    body.translate(0, 0.62, 0)
    const nose = new THREE.BoxGeometry(1.4, 0.55, 1.8)
    nose.translate(2.0, 0.45, 0)
    const cabin = new THREE.BoxGeometry(2.5, 0.72, 1.78)
    cabin.translate(-0.25, 1.42, 0)
    const bodyGeo = mergeGeometries([body, nose, cabin])

    const wheels = []
    for (const wx of [1.55, -1.5]) {
      for (const wz of [0.92, -0.92]) {
        const w = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 10)
        w.rotateX(HALF_PI)
        w.translate(wx, 0.36, wz)
        wheels.push(w)
      }
    }
    const wheelGeo = mergeGeometries(wheels)

    const heads = []
    for (const hz of [0.68, -0.68]) {
      const h = new THREE.BoxGeometry(0.12, 0.26, 0.5)
      h.translate(2.72, 0.62, hz)
      heads.push(h)
    }
    const headGeo = mergeGeometries(heads)

    const tails = []
    for (const tz of [0.68, -0.68]) {
      const t = new THREE.BoxGeometry(0.1, 0.22, 0.46)
      t.translate(-2.38, 0.72, tz)
      tails.push(t)
    }
    const tailGeo = mergeGeometries(tails)

    return { bodyGeo, wheelGeo, headGeo, tailGeo }
  }

  const CARS: { i: number; x: number; z: number; dir: number; speed: number; len: number }[] = []
  const carParts = {} as Record<'body' | 'wheels' | 'heads' | 'tails', THREE.InstancedMesh>

  {
    const { bodyGeo, wheelGeo, headGeo, tailGeo } = carGeometries()
    const perLane = lowPower ? 24 : 62
    const total = perLane * LANES.length * 2

    const body = new THREE.InstancedMesh(bodyGeo, MAT.carBody, total)
    const wheels = new THREE.InstancedMesh(wheelGeo, MAT.carDark, total)
    const heads = new THREE.InstancedMesh(headGeo, MAT.headlight, total)
    const tails = new THREE.InstancedMesh(tailGeo, MAT.taillight, total)

    body.castShadow = true
    body.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    wheels.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    heads.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    tails.instanceMatrix.setUsage(THREE.DynamicDrawUsage)

    const palette = [0xdadde0, 0x2b2f36, 0xb8bcc0, 0x7d1f27, 0x1f3550, 0x4a4f56, 0xe8e6e1, 0x27423a]
    const col = new THREE.Color()

    let i = 0
    for (const sgn of [1, -1]) {
      // +1 eastbound, -1 westbound
      for (const lane of LANES) {
        const baseSpeed = 24 + lane * 0.9 // outer lanes slightly faster
        for (let k = 0; k < perLane; k++) {
          const x = -CAR_SPAN / 2 + (k / perLane) * CAR_SPAN + (Math.random() - 0.5) * 22
          CARS.push({ i, x, z: sgn * lane, dir: sgn, speed: baseSpeed, len: 4.7 })
          body.setColorAt(i, col.setHex(palette[(Math.random() * palette.length) | 0]))
          i++
        }
      }
    }
    body.instanceColor!.needsUpdate = true

    partRoad.add(body, wheels, heads, tails)
    carParts.body = body
    carParts.wheels = wheels
    carParts.heads = heads
    carParts.tails = tails
  }

  /* soft round glow sprite (no external asset) for the distant light points */
  function glowSprite() {
    const S = 64
    const cv = document.createElement('canvas')
    cv.width = cv.height = S
    const g = cv.getContext('2d')!
    const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2)
    grd.addColorStop(0.0, 'rgba(255,255,255,1)')
    grd.addColorStop(0.25, 'rgba(255,255,255,0.75)')
    grd.addColorStop(0.6, 'rgba(255,255,255,0.18)')
    grd.addColorStop(1.0, 'rgba(255,255,255,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, S, S)
    const t = new THREE.CanvasTexture(cv)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }

  /* At 500 m a 4.7 m car is ~8 px, so the traffic is carried by its lights.
   Two extra points per car, additive, sized in world units. */
  const N_CARS = CARS.length
  const headPos = new Float32Array(N_CARS * 2 * 3)
  const tailPos = new Float32Array(N_CARS * 2 * 3)
  const headGeo = new THREE.BufferGeometry()
  const tailGeo = new THREE.BufferGeometry()
  headGeo.setAttribute('position', new THREE.BufferAttribute(headPos, 3))
  tailGeo.setAttribute('position', new THREE.BufferAttribute(tailPos, 3))

  const headPoints = new THREE.Points(
    headGeo,
    new THREE.PointsMaterial({
      size: 3.6,
      map: glowSprite(),
      color: 0xffeecb,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
      opacity: 0.95,
    }),
  )
  const tailPoints = new THREE.Points(
    tailGeo,
    new THREE.PointsMaterial({
      size: 3.2,
      map: glowSprite(),
      color: 0xff3419,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
      opacity: 0.9,
    }),
  )
  headPoints.frustumCulled = false
  tailPoints.frustumCulled = false
  partRoad.add(headPoints, tailPoints)

  const _cm = new THREE.Matrix4()
  const _cq = new THREE.Quaternion()
  const _cv = new THREE.Vector3()
  const _cs = new THREE.Vector3(1, 1, 1)
  const _carUp = new THREE.Vector3(0, 1, 0)

  function updateTraffic(dt: number) {
    const y = CFG.deckTop + 0.04
    for (const car of CARS) {
      car.x += car.dir * car.speed * dt
      if (car.x > CAR_SPAN / 2) car.x = -CAR_SPAN / 2
      if (car.x < -CAR_SPAN / 2) car.x = CAR_SPAN / 2

      _cq.setFromAxisAngle(_carUp, car.dir > 0 ? 0 : Math.PI)
      _cv.set(car.x, y, car.z)
      _cm.compose(_cv, _cq, _cs)
      carParts.body.setMatrixAt(car.i, _cm)
      carParts.wheels.setMatrixAt(car.i, _cm)
      carParts.heads.setMatrixAt(car.i, _cm)
      carParts.tails.setMatrixAt(car.i, _cm)

      // distant light points: two per car, offset to the lamps
      const hx = car.x + car.dir * 2.45,
        tx = car.x - car.dir * 2.45
      const b = car.i * 6
      headPos[b] = hx
      headPos[b + 1] = y + 0.72
      headPos[b + 2] = car.z + 0.68
      headPos[b + 3] = hx
      headPos[b + 4] = y + 0.72
      headPos[b + 5] = car.z - 0.68
      tailPos[b] = tx
      tailPos[b + 1] = y + 0.78
      tailPos[b + 2] = car.z + 0.68
      tailPos[b + 3] = tx
      tailPos[b + 4] = y + 0.78
      tailPos[b + 5] = car.z - 0.68
    }
    carParts.body.instanceMatrix.needsUpdate = true
    carParts.wheels.instanceMatrix.needsUpdate = true
    carParts.heads.instanceMatrix.needsUpdate = true
    carParts.tails.instanceMatrix.needsUpdate = true
    headGeo.attributes.position.needsUpdate = true
    tailGeo.attributes.position.needsUpdate = true
  }
  updateTraffic(0)

  /* InstancedMesh culls against the geometry's bounding sphere, which sits at the
   origin — every instanced part would vanish as soon as the origin left frame. */
  bridge.traverse((o) => {
    if (o instanceof THREE.InstancedMesh) o.frustumCulled = false
  })

  /* rest pose for every assembly, captured once */
  for (const part of PARTS) part.userData.base.copy(part.position)

  /* labels anchored to the assemblies */
  const composer = new EffectComposer(renderer)
  composer.setPixelRatio(DPR)
  composer.setSize(window.innerWidth, window.innerHeight)
  composer.addPass(new RenderPass(scene, camera))

  const bloom = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.2, // strength
    0.6, // radius
    1.55, // threshold
  )
  composer.addPass(bloom)

  const GradeShader = {
    uniforms: {
      tDiffuse: { value: null },
      uTime: { value: 0 },
      uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      uExposure: { value: 0.8 },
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
      vec2 off = c * r * 0.00055;

      vec3 col;
      col.r = texture2D(tDiffuse, uv + off).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - off).b;

      col = aces(col);
      col = pow(col, vec3(1.0 / 2.2));      // linear -> sRGB

      // editorial contrast curve: deepen the shadows, hold the highlights
      col = mix(vec3(0.5), col, 1.16);
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.18);   // soft S
      col = clamp(col, 0.0, 1.0);

      // cool the shadows, warm the highlights
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(lum), col, 1.10);                       // saturation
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

  /* ═══════════════════════════════════════════════════════════════════
   9. LOOP
   ═══════════════════════════════════════════════════════════════════ */

  // A pedestrian lane separates service volunteers from six lanes of traffic.
  const lane = new THREE.Mesh(
    new THREE.BoxGeometry(L * 2, 0.22, 9),
    new THREE.MeshStandardMaterial({ color: 0x466566, roughness: 0.9 }),
  )
  lane.position.set(0, CFG.deckTop + 0.18, 16.5)
  partRoad.add(lane)
  const walkers = createVolunteers()
  walkers.group.position.set(0, CFG.deckTop + 0.32, 16.5)
  partRoad.add(walkers.group)
  const pedestrianLight = new THREE.DirectionalLight(0xc8dced, 2.2)
  pedestrianLight.position.set(-90, 150, 110)
  scene.add(pedestrianLight)

  // Part-local anchor coordinates follow the assemblies, including during reverse scroll.
  const anchors: Record<string, { part: THREE.Object3D; local: THREE.Vector3 }> = {
    pylons: { part: partTowerR, local: new THREE.Vector3(0, 250, 26) },
    cables: { part: partCableR, local: new THREE.Vector3(520, cableY(520), CFG.cableZ) },
    hangers: { part: partHangers, local: new THREE.Vector3(420, 170, CFG.cableZ) },
    road: { part: partRoad, local: new THREE.Vector3(40, CFG.deckTop, 0) },
    girders: { part: partGirders, local: new THREE.Vector3(720, CFG.deckTop - 4.4, 10) },
    piers: { part: partPierR, local: new THREE.Vector3(1011.5, 14, 20) },
    lamps: { part: partLamps, local: new THREE.Vector3(-260, CFG.deckTop + 14, 21) },
    rail: { part: partRailR, local: new THREE.Vector3(180, CFG.deckTop + 2, HW - 2) },
  }
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  // Each framing corresponds to a real section centre, supplied by ScrollTrigger.
  const views = [
    { pos: V(1450, 420, 1450), look: V(-850, 135, 0), fov: 60 }, // hero: sun beside the headline, right pylon in frame
    { pos: V(700, 300, 400), look: V(200, 60, -80), fov: 48 }, // problem: deck run
    { pos: V(700, 300, 400), look: V(200, 60, -80), fov: 48 }, // assembled bridge at pin entrance
    { pos: V(300, 1250, 1500), look: V(0, 60, 0), fov: 48 }, // UP: aerial
    { pos: V(260, 34, 250), look: V(760, 78, 0), fov: 56 }, // agents: under deck
    { pos: V(940, 108, 62), look: V(420, 78, 0), fov: 46 }, // how: road level
    { pos: V(1250, 125, 350), look: V(1011, 100, 0), fov: 48 }, // trust: pier + pylon
    { pos: V(860, 165, 150), look: V(700, 81, 0), fov: 48 }, // certificates: lamps
    { pos: V(1350, 290, 540), look: V(970, 180, 0), fov: 48 }, // organisations: anchor
    { pos: V(260, 50, 360), look: V(800, 95, 0), fov: 56 }, // architecture: structure
    { pos: V(700, 300, 400), look: V(200, 60, -80), fov: 48 }, // FAQ
    { pos: V(-112, 99, 97), look: V(-144, 103, 16.5), fov: 49 }, // walk: people, not distant dots
  ]
  // The bridge stays put; each story chapter gets its own camera framing of the parts it names.
  const storyViews = [
    { pos: V(1700, 330, 620), look: V(800, 220, 0), fov: 50 }, // pylons + main cables
    { pos: V(820, 150, 330), look: V(220, 110, 0), fov: 52 }, // suspenders + road surface
    { pos: V(1250, 44, 440), look: V(880, 40, 0), fov: 54 }, // box girder + piers, low beside the right pier
    { pos: V(520, 118, 210), look: V(-120, 86, 0), fov: 50 }, // lamp columns + road rail
    { pos: V(1100, 520, 2200), look: V(0, 180, 0), fov: 50 }, // the whole crossing
  ]
  const storyPos = new THREE.Vector3(),
    storyLook = new THREE.Vector3()
  // Pointer parallax: the scene leans gently toward the cursor or finger.
  let pointerX = 0,
    pointerY = 0,
    leanX = 0,
    leanY = 0
  function onPointer(event: PointerEvent) {
    pointerX = (event.clientX / innerWidth) * 2 - 1
    pointerY = (event.clientY / innerHeight) * 2 - 1
  }
  const right = new THREE.Vector3(),
    upward = new THREE.Vector3(0, 1, 0),
    viewDir = new THREE.Vector3()
  const phoneWalk = { pos: V(-140, 118, 310), look: V(-145, 155, 16.5) }
  let progress = 0,
    bridgeProgress = 0,
    storyActive = false
  let elapsed = 4,
    frames = 0,
    fpsTime = 0,
    fps = 0,
    raf = 0
  let previous = performance.now(),
    disposed = false
  const tempPos = new THREE.Vector3(),
    tempLook = new THREE.Vector3(),
    projected = new THREE.Vector3()
  function applyCamera() {
    const index = clamp01(progress) * (views.length - 1)
    const i = Math.min(views.length - 2, Math.floor(index))
    const blend = smooth(0, 1, index - i)
    tempPos.lerpVectors(views[i].pos, views[i + 1].pos, blend)
    tempLook.lerpVectors(views[i].look, views[i + 1].look, blend)
    camera.fov = THREE.MathUtils.lerp(views[i].fov, views[i + 1].fov, blend)
    if (camera.aspect < 0.8) {
      const walking = index > 10.7
      tempPos.sub(tempLook).multiplyScalar(1.35).add(tempLook)
      let walkBlend = 0
      if (walking) {
        walkBlend = smooth(10.7, 11, index)
        tempPos.lerp(phoneWalk.pos, walkBlend)
        tempLook.lerp(phoneWalk.look, walkBlend)
      }
      camera.fov = THREE.MathUtils.lerp(58, 64, walkBlend)
    }
    if (storyActive) {
      const amount = bridgeCameraAt(bridgeProgress)
      const { from, to, blend } = storyCameraAt(bridgeProgress)
      const a = storyViews[from],
        b = storyViews[to]
      storyPos.lerpVectors(a.pos, b.pos, blend)
      storyLook.lerpVectors(a.look, b.look, blend)
      let fov = THREE.MathUtils.lerp(a.fov, b.fov, blend)
      if (camera.aspect < 0.8) {
        // Phones see a narrow slice: step back along the same line of sight.
        storyPos.sub(storyLook).multiplyScalar(1.8).add(storyLook)
        fov += 8
      }
      tempPos.lerp(storyPos, amount)
      tempLook.lerp(storyLook, amount)
      camera.fov = THREE.MathUtils.lerp(camera.fov, fov, amount)
    }
    if (!reduced) {
      leanX += (pointerX - leanX) * 0.06
      leanY += (pointerY - leanY) * 0.06
      const reach = tempPos.distanceTo(tempLook) * 0.045
      viewDir.subVectors(tempLook, tempPos).normalize()
      right.crossVectors(viewDir, upward).normalize()
      tempPos.addScaledVector(right, leanX * reach).addScaledVector(upward, -leanY * reach * 0.5)
    }
    camera.position.copy(tempPos)
    camera.lookAt(tempLook)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    // The later bridge views move into blue hour while retaining the natural dusk sky.
    const fog = CFG.fogDensity * (1 - (storyActive ? bridgeCameraAt(bridgeProgress) * 0.6 : 0))
    ;(scene.fog as THREE.FogExp2).density = fog
    waterUniforms.uFogDensity.value = fog
    const night = smooth(5, 9, index) * (1 - smooth(10, 11, index))
    gradePass.uniforms.uExposure.value = 0.8 - night * 0.16
    sun.intensity = 3.5 - night * 1.1
  }
  function project(name: string): ScreenPoint | null {
    const anchor = anchors[name]
    if (!anchor) return null
    projected.copy(anchor.local)
    if (camera.aspect < 0.8 && !['pylons', 'piers'].includes(name)) {
      projected.x = name === 'cables' ? 700 : 850
      if (name === 'cables') projected.y = cableY(projected.x)
    }
    anchor.part.localToWorld(projected)
    projected.project(camera)
    return {
      x: (projected.x * 0.5 + 0.5) * innerWidth,
      y: (-projected.y * 0.5 + 0.5) * innerHeight,
      visible:
        projected.z > -1 &&
        projected.z < 1 &&
        Math.abs(projected.x) < 1 &&
        Math.abs(projected.y) < 1,
      depth: projected.z,
    }
  }

  function renderFrame(dt: number) {
    renderer.info.reset()
    elapsed += dt
    // The structure never moves: every part stays at its built position.
    for (const part of PARTS) part.position.copy(part.userData.base)
    const settled = storyActive && bridgeCameraAt(bridgeProgress) > 0.6
    // A suspension bridge is fixed to its piers; only the water moves.
    waterUniforms.uTime.value = elapsed
    skyUniforms.uTime.value = elapsed
    gradePass.uniforms.uTime.value = elapsed
    updateTraffic(dt)
    walkers.update(elapsed, camera.aspect < 0.8 ? 1 + smooth(10.5, 11, progress * 11) * 1.2 : 1)
    applyCamera()
    scene.updateMatrixWorld(true)
    const chapter = bridgeChapter(bridgeProgress)
    for (const label of document.querySelectorAll<HTMLElement>('[data-bridge-anchor]')) {
      const point = project(label.dataset.bridgeAnchor!)
      const selected = Number(label.dataset.pair) === chapter
      const visible = settled && selected && point?.visible
      label.style.opacity = visible ? '1' : '0'
      if (point && visible) {
        label.style.transform = `translate3d(${point.x.toFixed(1)}px,${(point.y - (label.parentElement?.getBoundingClientRect().top ?? 0)).toFixed(1)}px,0)`
        const tag = label.querySelector('span')!
        const line = label.querySelector('line')!
        const narrow = camera.aspect < 0.8
        const tagWidth = tag.offsetWidth
        const tagHeight = tag.offsetHeight
        const narrativeTop =
          document.querySelector('.ix-bridge-narrative')?.getBoundingClientRect().top ?? innerHeight
        // Dots stay on their 3D parts. Leaders place phone captions in two clear lanes.
        const x = narrow
          ? (label.dataset.side === '0' ? 20 : innerWidth - tagWidth - 20) - point.x
          : Math.min(26, innerWidth - point.x - tagWidth - 20)
        const y = narrow
          ? Math.min(-tagHeight - 12, narrativeTop - tagHeight - 14 - point.y)
          : -tagHeight / 2
        tag.style.transform = `translate(${x}px, ${y}px)`
        line.setAttribute('x2', String(x + (narrow ? tagWidth / 2 : x < 0 ? tagWidth : 0)))
        line.setAttribute('y2', String(y + (narrow ? tagHeight : tagHeight / 2)))
      }
    }
    updateReflection()
    composer.render()
  }
  function frame(now: number) {
    if (disposed) return
    const delta = Math.max(0, (now - previous) / 1000)
    previous = now
    if (!document.hidden && !reduced) {
      renderFrame(Math.min(delta, 0.05))
      frames++
      fpsTime += delta
      if (fpsTime > 1) {
        fps = frames / fpsTime
        frames = 0
        fpsTime = 0
      }
    }
    if (!document.hidden && !reduced) raf = requestAnimationFrame(frame)
  }
  function restart() {
    cancelAnimationFrame(raf)
    previous = performance.now()
    if (!document.hidden && !reduced) raf = requestAnimationFrame(frame)
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight
    renderer.setSize(innerWidth, innerHeight, false)
    composer.setSize(innerWidth, innerHeight)
    gradePass.uniforms.uRes.value.set(innerWidth, innerHeight)
    if (reduced) renderFrame(0)
  }
  function contextLost(event: Event) {
    event.preventDefault()
    cancelAnimationFrame(raf)
    opts.onError?.(new Error('WebGL context lost'))
  }
  window.addEventListener('resize', resize)
  window.addEventListener('pointermove', onPointer, { passive: true })
  document.addEventListener('visibilitychange', restart)
  canvas.addEventListener('webglcontextlost', contextLost)
  renderFrame(0)
  restart()
  opts.onReady?.()
  return {
    setProgress(t) {
      progress = clamp01(t)
      if (reduced) renderFrame(0)
    },
    setBridgeProgress(t, active) {
      bridgeProgress = clamp01(t)
      storyActive = active
      if (reduced) renderFrame(0)
    },
    setReducedMotion(value) {
      reduced = value
      renderFrame(0)
      restart()
    },
    project,
    inspect() {
      let visibleVolunteers = 0
      for (const [x, y, z] of walkers.positions()) {
        projected
          .set(x, y + 3, z)
          .applyMatrix4(walkers.group.matrixWorld)
          .project(camera)
        if (
          projected.z > -1 &&
          projected.z < 1 &&
          Math.abs(projected.x) < 0.95 &&
          Math.abs(projected.y) < 0.95
        )
          visibleVolunteers++
      }
      return {
        bridge: {
          progress: bridgeProgress,
          spread: 0,
          chapter: bridgeChapter(bridgeProgress),
          parts: PARTS.map((p) => ({ name: p.name, position: p.position.toArray() })),
        },
        volunteers: walkers.positions(),
        visibleVolunteers,
        waterSegments: CFG.waterSegs,
        traffic: CARS.length,
        view: progress * (views.length - 1),
        camera: camera.position.toArray(),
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
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', restart)
      canvas.removeEventListener('webglcontextlost', contextLost)
      const geometries = new Set<THREE.BufferGeometry>(),
        materials = new Set<THREE.Material>(),
        textures = new Set<THREE.Texture>()
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
          geometries.add(object.geometry)
          for (const material of Array.isArray(object.material)
            ? object.material
            : [object.material]) {
            materials.add(material)
            for (const value of Object.values(material))
              if (value instanceof THREE.Texture) textures.add(value)
          }
        }
      })
      geometries.forEach((g) => g.dispose())
      materials.forEach((m) => m.dispose())
      textures.forEach((t) => t.dispose())
      waterNormalTex.dispose()
      skyEnvironment.dispose()
      reflectRT.dispose()
      composer.dispose()
      bloom.dispose()
      gradePass.dispose()
      renderer.dispose()
      if (!canvas.isConnected) renderer.forceContextLoss()
    },
  }
}
