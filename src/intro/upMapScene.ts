import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import geometry from '../../scripts/models/data/up-districts.json'
import { seedDistrict } from './upMap'
import { projects } from '../community/seed'

/**
 * Interactive 3D Uttar Pradesh: one extruded slab per district (same boundary data and look as the
 * old procedural up-map.glb: dark navy slab, glowing border, pins on project districts), but with
 * per-district meshes so a district can lift, highlight and be picked.
 * All per-frame work reuses preallocated scratch objects.
 */

const PALETTE = {
  base: '#1c3677',
  baseProject: '#3566d6',
  hover: '#7cc4ff',
  selected: '#8b5cf6',
  plate: '#0a1431',
  border: '#9cc0ff',
  pin: '#bfe6ff',
  pinSelected: '#ffffff',
}
const TOP = 0.24 // slab height
const HOVER_LIFT = 0.07
const SEL_LIFT = 0.2
const PIN_H = 0.62

export interface UpMapSceneOptions {
  host: HTMLElement
  reduced: boolean
  hoverLabel: HTMLElement
  selLabel: HTMLElement
  onHover: (seedName: string) => void
  onPick: (seedName: string) => void
}

export interface UpMapScene {
  setSelected: (seedName: string) => void
  inspect: () => {
    selected: string
    hovered: string
    pins: number
    districts: number
    ready: boolean
    selectedLift: number
  }
  screenOf: (seedName: string) => { x: number; y: number } | null
  dispose: () => void
}

interface District {
  seed: string
  name: string
  mesh: THREE.Mesh
  material: THREE.MeshStandardMaterial
  baseColor: THREE.Color
  lineGeo: THREE.BufferGeometry
  centroid: THREE.Vector3
  count: number
  hoverT: number
  selT: number
  enterT: number
  enterDelay: number
  pin: number // index into pin instances, -1 when none
}

type Ring = number[][]

const backOut = (t: number) => {
  const c = 1.9
  const u = t - 1
  return 1 + (c + 1) * u * u * u + c * u * u
}

function ringCentroid(ring: Ring): [number, number, number] {
  let a = 0
  let cx = 0
  let cy = 0
  for (let i = 0; i < ring.length; i++) {
    const [x0, y0] = ring[i]
    const [x1, y1] = ring[(i + 1) % ring.length]
    const f = x0 * y1 - x1 * y0
    a += f
    cx += (x0 + x1) * f
    cy += (y0 + y1) * f
  }
  a /= 2
  return Math.abs(a) < 1e-9 ? [ring[0][0], ring[0][1], 0] : [cx / (6 * a), cy / (6 * a), Math.abs(a)]
}

export async function buildUpMapScene(opts: UpMapSceneOptions): Promise<UpMapScene> {
  const { host, reduced, hoverLabel, selLabel } = opts
  const wrap = host.querySelector<HTMLElement>('.ix-map3d-canvas')!
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'default',
  })
  renderer.setClearColor(0x000000, 0)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.domElement.className = 'ix-map3d-gl'
  wrap.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100)
  scene.add(new THREE.HemisphereLight('#cfe4ff', '#1a1450', 1.5))
  const key = new THREE.DirectionalLight('#ffffff', 2.4)
  key.position.set(-4, 9, 6)
  scene.add(key)
  const rim = new THREE.DirectionalLight('#7f5cff', 1.1)
  rim.position.set(6, 3, -5)
  scene.add(rim)

  const pivot = new THREE.Group()
  const slab = new THREE.Group()
  slab.rotation.x = -Math.PI / 2 // map y -> world -z (north away), extrusion -> up
  pivot.add(slab)
  scene.add(pivot)

  /* ---- bounds ---- */
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const d of geometry.districts)
    for (const poly of d.rings)
      for (const [x, y] of poly[0]) {
        minX = Math.min(minX, x)
        maxX = Math.max(maxX, x)
        minY = Math.min(minY, y)
        maxY = Math.max(maxY, y)
      }
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  slab.position.set(-cx, 0, cy)
  const spanX = maxX - minX
  const spanY = maxY - minY

  /* ---- districts ---- */
  const counts = new Map<string, number>()
  const pinData = geometry.pins as Record<string, { x: number; y: number }>
  // Same rule as the project list: only districts with a map point count as having projects.
  for (const p of projects)
    if (pinData[p.district]) counts.set(p.district, (counts.get(p.district) ?? 0) + 1)
  const pinNames = Object.keys(pinData).filter((n) => counts.has(n))

  const geos: THREE.BufferGeometry[] = []
  const plateGeos: THREE.BufferGeometry[] = []
  const borderPts: number[] = []
  const districts: District[] = []
  const bySeed = new Map<string, District>()
  const meshes: THREE.Mesh[] = []
  const rnd = (i: number) => {
    const x = Math.sin(i * 91.7) * 43758.5
    return x - Math.floor(x)
  }

  geometry.districts.forEach((d, di) => {
    const parts: THREE.BufferGeometry[] = []
    const line: number[] = []
    let best = -1
    let bx = 0
    let by = 0
    for (const poly of d.rings as Ring[][]) {
      const shape = new THREE.Shape(poly[0].map(([x, y]) => new THREE.Vector2(x, y)))
      for (const h of poly.slice(1)) shape.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))))
      const g = new THREE.ExtrudeGeometry(shape, { depth: TOP, bevelEnabled: false, curveSegments: 1 })
      g.deleteAttribute('uv')
      parts.push(g)
      const p = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false, curveSegments: 1 })
      p.deleteAttribute('uv')
      p.translate(0, 0, -0.06)
      plateGeos.push(p)
      const [ccx, ccy, area] = ringCentroid(poly[0])
      if (area > best) {
        best = area
        bx = ccx
        by = ccy
      }
      for (const ring of poly)
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i]
          const b = ring[(i + 1) % ring.length]
          line.push(a[0], a[1], TOP + 0.004, b[0], b[1], TOP + 0.004)
        }
    }
    const merged = parts.length === 1 ? parts[0] : mergeGeometries(parts)!
    if (parts.length > 1) parts.forEach((g) => g.dispose())
    geos.push(merged)
    borderPts.push(...line)
    const lineGeo = new THREE.BufferGeometry()
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(line, 3))
    const seed = seedDistrict(d.name)
    const count = counts.get(seed) ?? 0
    const shade = new THREE.Color(count ? PALETTE.baseProject : PALETTE.base)
    shade.offsetHSL((rnd(di) - 0.5) * 0.02, 0, (rnd(di + 9) - 0.5) * 0.05)
    const material = new THREE.MeshStandardMaterial({
      color: shade,
      roughness: 0.55,
      metalness: 0.15,
    })
    const mesh = new THREE.Mesh(merged, material)
    mesh.userData.seed = seed
    mesh.matrixAutoUpdate = true
    slab.add(mesh)
    meshes.push(mesh)
    const dist = Math.hypot(bx - cx, by - cy)
    const entry: District = {
      seed,
      name: d.name,
      mesh,
      material,
      baseColor: shade,
      lineGeo,
      centroid: new THREE.Vector3(bx, by, TOP),
      count,
      hoverT: 0,
      selT: 0,
      enterT: reduced ? 1 : 0,
      enterDelay: dist * 0.1,
      pin: -1,
    }
    districts.push(entry)
    bySeed.set(seed, entry)
  })

  const plate = new THREE.Mesh(
    mergeGeometries(plateGeos)!,
    new THREE.MeshStandardMaterial({ color: PALETTE.plate, roughness: 0.9, metalness: 0 }),
  )
  plateGeos.forEach((g) => g.dispose())
  slab.add(plate)

  const borderGeo = new THREE.BufferGeometry()
  borderGeo.setAttribute('position', new THREE.Float32BufferAttribute(borderPts, 3))
  const borderMat = new THREE.LineBasicMaterial({ color: PALETTE.border, transparent: true, opacity: 0.3 })
  const borders = new THREE.LineSegments(borderGeo, borderMat)
  slab.add(borders)

  // Outline that follows the hovered / selected district as it lifts.
  const hoverLineMat = new THREE.LineBasicMaterial({ color: '#d6ecff' })
  const selLineMat = new THREE.LineBasicMaterial({ color: '#ffffff' })
  const hoverLine = new THREE.LineSegments(new THREE.BufferGeometry(), hoverLineMat)
  const selLine = new THREE.LineSegments(new THREE.BufferGeometry(), selLineMat)
  hoverLine.visible = selLine.visible = false
  slab.add(hoverLine, selLine)

  /* ---- pins (instanced stems + heads) ---- */
  const pinCount = pinNames.length
  const stemGeo = new THREE.CylinderGeometry(0.02, 0.02, 1, 8)
  stemGeo.rotateX(Math.PI / 2) // along +z (slab space)
  const headGeo = new THREE.SphereGeometry(0.12, 20, 14)
  const pinMat = new THREE.MeshBasicMaterial({ color: '#ffffff' })
  const stems = new THREE.InstancedMesh(stemGeo, pinMat, pinCount)
  const heads = new THREE.InstancedMesh(headGeo, pinMat, pinCount)
  stems.frustumCulled = heads.frustumCulled = false
  const pinXY = new Float32Array(pinCount * 2)
  const pinDistrict: District[] = []
  const pinCol = new THREE.Color(PALETTE.pin)
  const pinSelCol = new THREE.Color(PALETTE.pinSelected)
  pinNames.forEach((n, i) => {
    pinXY[i * 2] = pinData[n].x
    pinXY[i * 2 + 1] = pinData[n].y
    const d = bySeed.get(n)!
    d.pin = i
    pinDistrict.push(d)
    stems.setColorAt(i, pinCol)
    heads.setColorAt(i, pinCol)
  })
  slab.add(stems, heads)

  const ringMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.26, 0.32, 40),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
  )
  ringMesh.visible = false
  slab.add(ringMesh)

  /* ---- scratch ---- */
  const m4 = new THREE.Matrix4()
  const q0 = new THREE.Quaternion()
  const v3 = new THREE.Vector3()
  const s3 = new THREE.Vector3()
  const colA = new THREE.Color()
  const hoverCol = new THREE.Color(PALETTE.hover)
  const selCol = new THREE.Color(PALETTE.selected)
  const ray = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const tmpHits: THREE.Intersection[] = []

  /* ---- state ---- */
  let selected: District | null = null
  let hovered: District | null = null
  let width = 1
  let height = 1
  let labelOffX = 0
  let labelOffY = 0
  let visible = true
  let disposed = false
  let raf = 0
  let last = performance.now()
  let clock = 0
  let pointerInside = false
  let pointerDirty = false
  let px = 0 // pointer in -1..1
  let py = 0
  let parallax = 0
  let downX = 0
  let downY = 0
  let ready = false
  let pinsDirty = true
  let ringT = 0

  const nameEl = (label: HTMLElement) => {
    const strong = document.createElement('strong')
    const span = document.createElement('span')
    label.append(strong, span)
    return [strong, span] as const
  }
  const [hoverName, hoverCount] = nameEl(hoverLabel)
  const [selName, selCount] = nameEl(selLabel)
  const describe = (d: District) => (d.count ? `${d.count} ${d.count === 1 ? 'project' : 'projects'}` : 'No project yet')

  function fit() {
    const rect = wrap.getBoundingClientRect()
    width = Math.max(1, Math.round(rect.width))
    height = Math.max(1, Math.round(rect.height))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    const elev = (48 * Math.PI) / 180
    const tanV = Math.tan((camera.fov * Math.PI) / 360)
    const tanH = tanV * camera.aspect
    const extentV = spanY * Math.sin(elev) + 0.9 * Math.cos(elev)
    const dist = Math.max(extentV / 2 / tanV, spanX / 2 / tanH) * 1.02
    camera.position.set(0, Math.sin(elev) * dist, Math.cos(elev) * dist)
    camera.lookAt(0, 0.1, 0)
    camera.updateProjectionMatrix()
    labelOffX = wrap.offsetLeft
    labelOffY = wrap.offsetTop
    requestFrame()
  }

  function project(d: District, lift: number, out: THREE.Vector3) {
    out.set(d.centroid.x, d.centroid.y, TOP + lift)
    out.applyMatrix4(slab.matrixWorld)
    out.project(camera)
    return out
  }

  function place(label: HTMLElement, d: District | null, lift: number) {
    if (!d) {
      label.style.opacity = '0'
      return
    }
    project(d, lift + PIN_H * 0.0, v3)
    const x = (v3.x * 0.5 + 0.5) * width + labelOffX
    const y = (-v3.y * 0.5 + 0.5) * height + labelOffY
    label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, calc(-100% - 14px))`
    label.style.opacity = '1'
  }

  function setLine(line: THREE.LineSegments, d: District | null) {
    if (!d) {
      line.visible = false
      return
    }
    line.geometry = d.lineGeo
    line.visible = true
  }

  function setHovered(d: District | null) {
    if (d === hovered) return
    hovered = d
    setLine(hoverLine, d)
    if (d) {
      hoverName.textContent = d.name === d.seed ? d.name : d.seed
      hoverCount.textContent = describe(d)
    }
    opts.onHover(d ? d.seed : '')
    renderer.domElement.style.cursor = d ? 'pointer' : ''
    requestFrame()
  }

  function setSelected(seed: string) {
    const d = bySeed.get(seed) ?? null
    if (d === selected) return
    selected = d
    setLine(selLine, d)
    if (d) {
      selName.textContent = d.seed
      selCount.textContent = describe(d)
    }
    ringT = 0
    pinsDirty = true
    requestFrame()
  }

  function pick() {
    ndc.set((px), (py))
    ray.setFromCamera(ndc, camera)
    tmpHits.length = 0
    ray.intersectObjects(meshes, false, tmpHits)
    const hit = tmpHits[0]
    setHovered(hit ? (bySeed.get(hit.object.userData.seed as string) ?? null) : null)
  }

  function liftOf(d: District) {
    return d.hoverT * HOVER_LIFT + d.selT * SEL_LIFT
  }
  function enterOffset(d: District) {
    return -(1 - backOut(d.enterT > 1 ? 1 : d.enterT)) * 0.9
  }

  function frame(now: number) {
    raf = 0
    if (disposed) return
    const dt = Math.min(0.25, (now - last) / 1000)
    last = now
    clock += dt
    let animating = false
    const k = reduced ? 1 : 1 - Math.exp(-dt * 12)

    if (pointerDirty) {
      pointerDirty = false
      if (pointerInside) pick()
    }

    for (let i = 0; i < districts.length; i++) {
      const d = districts[i]
      const th = d === hovered ? 1 : 0
      const ts = d === selected ? 1 : 0
      let moved = false
      if (d.hoverT !== th) {
        d.hoverT += (th - d.hoverT) * k
        if (Math.abs(th - d.hoverT) < 0.003) d.hoverT = th
        moved = true
      }
      if (d.selT !== ts) {
        d.selT += (ts - d.selT) * k
        if (Math.abs(ts - d.selT) < 0.003) d.selT = ts
        moved = true
      }
      if (d.enterT < 1.4) {
        // enterT counts seconds after its stagger; the slab rises with a small overshoot
        const t = Math.max(0, clock - d.enterDelay) / 0.9
        d.enterT = t >= 1 ? 1.5 : t
        moved = true
        if (d.enterT < 1) animating = true
        else d.enterT = 1.5
      }
      if (moved) {
        const lift = liftOf(d)
        d.mesh.position.z = lift + (d.enterT >= 1 ? 0 : enterOffset(d))
        colA.copy(d.baseColor).lerp(hoverCol, d.hoverT * (1 - d.selT)).lerp(selCol, d.selT)
        d.material.color.copy(colA)
        if (d.hoverT !== th || d.selT !== ts) animating = true
        if (d.pin >= 0) pinsDirty = true
      }
    }

    // Pins: pop in after the slabs have risen, then follow their district's lift.
    const popBase = reduced ? -10 : 0.7
    const popRunning = !reduced && clock < popBase + pinCount * 0.05 + 0.6
    if (pinsDirty || popRunning) {
      for (let i = 0; i < pinCount; i++) {
        const d = pinDistrict[i]
        const u = reduced ? 1 : Math.min(1, Math.max(0, (clock - popBase - i * 0.05) / 0.5))
        const sc = u >= 1 ? 1 : backOut(u)
        const isSel = d === selected
        const h = PIN_H * sc * (isSel ? 1.25 : 1)
        const z = TOP + liftOf(d) + (d.enterT >= 1 ? 0 : enterOffset(d))
        v3.set(pinXY[i * 2], pinXY[i * 2 + 1], z + h / 2)
        s3.set(1, 1, Math.max(0.0001, h))
        m4.compose(v3, q0, s3)
        stems.setMatrixAt(i, m4)
        const hs = Math.max(0.0001, sc) * (isSel ? 1.5 : 1)
        v3.set(pinXY[i * 2], pinXY[i * 2 + 1], z + h)
        s3.set(hs, hs, hs)
        m4.compose(v3, q0, s3)
        heads.setMatrixAt(i, m4)
        const col = isSel ? pinSelCol : pinCol
        stems.setColorAt(i, col)
        heads.setColorAt(i, col)
      }
      stems.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true
      if (stems.instanceColor) stems.instanceColor.needsUpdate = true
      if (heads.instanceColor) heads.instanceColor.needsUpdate = true
      pinsDirty = popRunning // one more pass after the pop-in finishes so the last pins land at full size
      if (popRunning) animating = true
    }

    // Outline lines + pulsing ring follow the lift.
    if (hovered) hoverLine.position.z = hovered.mesh.position.z
    if (selected) {
      selLine.position.z = selected.mesh.position.z
      if (selected.pin >= 0) {
        ringMesh.visible = true
        ringMesh.position.set(pinXY[selected.pin * 2], pinXY[selected.pin * 2 + 1], TOP + selected.mesh.position.z + 0.02)
        ringT += dt
        const pulse = reduced ? 1 : 1 + 0.35 * Math.abs(Math.sin(ringT * 2))
        ringMesh.scale.set(pulse, pulse, 1)
        ;(ringMesh.material as THREE.MeshBasicMaterial).opacity = reduced ? 0.8 : 0.9 - 0.5 * Math.abs(Math.sin(ringT * 2))
      } else ringMesh.visible = false
    } else ringMesh.visible = false

    // Gentle pointer parallax + idle sway (disabled for reduced motion).
    if (!reduced) {
      const target = pointerInside ? px * 0.05 : Math.sin(clock * 0.35) * 0.07
      parallax += (target - parallax) * (1 - Math.exp(-dt * 3))
      pivot.rotation.y = parallax
      pivot.rotation.x = pointerInside ? py * -0.015 : 0
      pivot.position.y = Math.sin(clock * 0.8) * 0.02
      animating = true
    }

    pivot.updateMatrixWorld(true)
    renderer.render(scene, camera)
    place(hoverLabel, hovered && hovered !== selected ? hovered : null, hovered ? liftOf(hovered) : 0)
    place(selLabel, selected, selected ? liftOf(selected) : 0)
    ready = true
    renderer.domElement.dataset.ready = '1'

    if (animating && visible) requestFrame()
  }

  function requestFrame() {
    if (raf || disposed || !visible) return
    last = last || performance.now()
    raf = requestAnimationFrame(frame)
  }

  /* ---- events ---- */
  const canvas = renderer.domElement
  const toNdc = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect()
    px = ((e.clientX - r.left) / r.width) * 2 - 1
    py = -(((e.clientY - r.top) / r.height) * 2 - 1)
  }
  const onMove = (e: PointerEvent) => {
    toNdc(e)
    pointerInside = true
    pointerDirty = true
    requestFrame()
  }
  const onLeave = () => {
    pointerInside = false
    pointerDirty = false
    setHovered(null)
    requestFrame()
  }
  const onDown = (e: PointerEvent) => {
    downX = e.clientX
    downY = e.clientY
    toNdc(e)
    pointerInside = true
    pick()
  }
  const onUp = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 8) return
    toNdc(e)
    pick()
    if (hovered) opts.onPick(hovered.seed)
    if (e.pointerType !== 'mouse') {
      // touch has no hover: let the selected label do the talking
      setHovered(null)
      pointerInside = false
    }
  }
  const onLost = (e: Event) => e.preventDefault()
  const onRestored = () => {
    pinsDirty = true
    requestFrame()
  }
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerleave', onLeave)
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onRestored)

  const ro = new ResizeObserver(fit)
  ro.observe(wrap)
  const io = new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting)
    if (visible) {
      last = performance.now()
      requestFrame()
    }
  })
  io.observe(host)
  fit()
  requestFrame()

  return {
    setSelected,
    inspect: () => ({
      selected: selected ? selected.seed : '',
      hovered: hovered ? hovered.seed : '',
      pins: pinCount,
      districts: districts.length,
      ready,
      selectedLift: selected ? liftOf(selected) : 0,
    }),
    screenOf: (seed) => {
      const d = bySeed.get(seed)
      if (!d) return null
      pivot.updateMatrixWorld(true)
      project(d, liftOf(d), v3)
      const r = canvas.getBoundingClientRect()
      return { x: r.left + (v3.x * 0.5 + 0.5) * r.width, y: r.top + (-v3.y * 0.5 + 0.5) * r.height }
    },
    dispose: () => {
      disposed = true
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerleave', onLeave)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
      for (const d of districts) {
        d.material.dispose()
        d.lineGeo.dispose()
      }
      geos.forEach((g) => g.dispose())
      plate.geometry.dispose()
      ;(plate.material as THREE.Material).dispose()
      borderGeo.dispose()
      borderMat.dispose()
      hoverLine.geometry = selLine.geometry = new THREE.BufferGeometry()
      hoverLine.geometry.dispose()
      hoverLineMat.dispose()
      selLineMat.dispose()
      stemGeo.dispose()
      headGeo.dispose()
      pinMat.dispose()
      stems.dispose()
      heads.dispose()
      ringMesh.geometry.dispose()
      ;(ringMesh.material as THREE.Material).dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
      hoverLabel.replaceChildren()
      selLabel.replaceChildren()
    },
  }
}
