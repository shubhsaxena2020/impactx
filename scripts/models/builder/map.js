import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { PAL, mat, glow, mesh } from './common.js'

function ringToShape(outer, holes) {
  const s = new THREE.Shape(outer.map(([x, y]) => new THREE.Vector2(x, y)))
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))))
  return s
}
const PIN_COL = [PAL.pink, PAL.purple, PAL.blue, '#2fa0ff']

export function buildMap(data) {
  const root = new THREE.Group(); root.name = 'up_map'
  const tops = [], bases = [], lines = []
  const edgeCount = new Map()
  const key = ([x, y]) => `${Math.round(x * 400)},${Math.round(y * 400)}`
  const rnd = (i) => { const x = Math.sin(i * 91.7) * 43758.5; return x - Math.floor(x) }
  data.districts.forEach((d, di) => {
    const shades = new THREE.Color().setHSL(0.63 + (rnd(di) - 0.5) * 0.04, 0.68, 0.17 + rnd(di + 9) * 0.1)
    for (const poly of d.rings) {
      const shape = ringToShape(poly[0], poly.slice(1))
      const topG = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false, curveSegments: 1 })
      topG.translate(0, 0, 0.2)
      const baseG = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: false, curveSegments: 1 })
      for (const [g, col] of [[topG, shades], [baseG, new THREE.Color('#070c2e')]]) {
        const c = new Float32Array(g.attributes.position.count * 3)
        for (let i = 0; i < c.length; i += 3) { c[i] = col.r; c[i + 1] = col.g; c[i + 2] = col.b }
        g.setAttribute('color', new THREE.BufferAttribute(c, 3))
        g.deleteAttribute('uv'); g.deleteAttribute('normal')
      }
      tops.push(topG); bases.push(baseG)
      for (const ring of poly) for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length]
        const k = [key(a), key(b)].sort().join('|')
        const e = edgeCount.get(k) ?? { a, b, n: 0 }
        e.n++; edgeCount.set(k, e)
      }
    }
  })
  // outer boundary ribbons + inner border lines
  const outer = [], inner = []
  const single = []
  for (const e of edgeCount.values()) (e.n === 1 ? single : inner).push(e)
  // keep only long connected chains of single-use edges (the true state outline)
  const parent = new Map()
  const find = (k) => { while (parent.get(k) !== k) { parent.set(k, parent.get(parent.get(k))); k = parent.get(k) } return k }
  for (const e of single) for (const k of [key(e.a), key(e.b)]) if (!parent.has(k)) parent.set(k, k)
  for (const e of single) parent.set(find(key(e.a)), find(key(e.b)))
  const lenBy = new Map()
  for (const e of single) { const r = find(key(e.a)); lenBy.set(r, (lenBy.get(r) ?? 0) + Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1])) }
  for (const e of single) (lenBy.get(find(key(e.a))) > 3 ? outer : inner).push(e)
  const zTop = 0.2 + 0.1 + 0.03
  const rp = [], ri = []
  const w = 0.022
  for (const { a, b } of outer) {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1
    const nx = (-dy / len) * w, ny = (dx / len) * w, ex = (dx / len) * w * 0.6, ey = (dy / len) * w * 0.6
    const o = rp.length / 3
    rp.push(a[0] - ex + nx, a[1] - ey + ny, zTop, a[0] - ex - nx, a[1] - ey - ny, zTop, b[0] + ex - nx, b[1] + ey - ny, zTop, b[0] + ex + nx, b[1] + ey + ny, zTop)
    ri.push(o, o + 1, o + 2, o, o + 2, o + 3)
  }
  const rg = new THREE.BufferGeometry()
  rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setIndex(ri)
  const rn = new Float32Array(rp.length); for (let i = 2; i < rn.length; i += 3) rn[i] = 1
  rg.setAttribute('normal', new THREE.BufferAttribute(rn, 3))
  const ribbonMesh = mesh(rg, glow(PAL.blue, 2.2, { side: THREE.DoubleSide }), 'outline')
  const ip = []
  for (const { a, b } of inner) ip.push(a[0], a[1], zTop - 0.012, b[0], b[1], zTop - 0.012)
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(ip, 3))
  const borders = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#6f8fff', transparent: true, opacity: 0.55 }))
  borders.name = 'district_borders'
  const vm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.3, flatShading: true })
  const topM = mesh(mergeVertices(mergeGeometries([...tops, ...bases]), 1e-4), vm, 'districts')
  const baseM = new THREE.Group()
  const slab = new THREE.Group(); slab.name = 'slab'
  slab.add(topM, ribbonMesh, borders)
  slab.rotation.x = -Math.PI / 2   // shape y -> world -z (north away), extrusion -> up
  root.add(slab)
  // pins
  Object.entries(data.pins).forEach(([name, p], i) => {
    const pin = new THREE.Group(); pin.name = `pin_${name}`
    pin.userData = { district: name }
    pin.position.set(p.x, 0.33, -p.y)
    const col = PIN_COL[i % 4]
    const stem = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), glow(col, 1.4), 'stem'); stem.position.y = 0.21
    const head = mesh(new THREE.SphereGeometry(0.075, 16, 12), glow(col, 4), 'head'); head.position.y = 0.46
    const ring = mesh(new THREE.TorusGeometry(0.14, 0.012, 6, 32), glow(col, 2.5, { transparent: true, opacity: 0.85 }), 'ring'); ring.rotation.x = Math.PI / 2; ring.position.y = 0.01
    pin.add(stem, head, ring)
    root.add(pin)
  })
  return root
}
