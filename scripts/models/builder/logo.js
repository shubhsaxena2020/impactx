import * as THREE from 'three'
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js'
import { PAL, mat, glow, mesh } from './common.js'

const S = 6 / 1115
const CX = 577, CY = 577

function shapes(d) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg"><path transform="scale(${S} ${-S}) translate(${-CX} ${-CY})" d="${d}"/></svg>`
  const data = new SVGLoader().parse(svg)
  return data.paths.flatMap((p) => SVGLoader.createShapes(p))
}
function extrude(sh, depth, bevel) {
  const g = new THREE.ExtrudeGeometry(sh, {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.75, bevelSegments: 3, curveSegments: 7,
  })
  g.translate(0, 0, -depth / 2)
  return g
}
function stoneTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const g = c.getContext('2d')
  g.fillStyle = '#0b1650'; g.fillRect(0, 0, 256, 256)
  const rows = 6, cols = 4, rh = 256 / rows, cw = 256 / cols
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols + 1; k++) {
    const x = k * cw - (r % 2 ? cw / 2 : 0)
    const l = 30 + rnd() * 14
    g.fillStyle = `hsl(228 70% ${l}%)`
    g.fillRect(x + 2, r * rh + 2, cw - 4, rh - 4)
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}
function scaleUV(g, f) {
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * f, uv.getY(i) * f)
}
function tint(g, base, light) {
  g.computeBoundingBox()
  const b = g.boundingBox
  const c0 = new THREE.Color(base), c1 = new THREE.Color(light), c = new THREE.Color()
  const pos = g.attributes.position, col = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.clamp((pos.getY(i) - b.min.y) / (b.max.y - b.min.y), 0, 1)
    c.copy(c0).lerp(c1, t * 0.55)
    col.set([c.r, c.g, c.b], i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
}

export function buildSetu(paths) {
  const root = new THREE.Group(); root.name = 'setu'
  // bridge
  const bg = extrude(shapes(paths.bridge), 1.0, 0.05)
  scaleUV(bg, 0.8)
  const bridge = mesh(bg, new THREE.MeshStandardMaterial({ map: stoneTexture(), color: '#ffffff', roughness: 0.82, metalness: 0.05 }), 'bridge')
  root.add(bridge)
  // river-side parapet strip along the top edge for crafted detail
  // deck
  const dg = extrude(shapes(paths.deck), 0.62, 0.06)
  tint(dg, PAL.sky, '#7cc6ff')
  root.add(mesh(dg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.25 }), 'deck'))
  // hands
  const hl = extrude(shapes(paths.handL), 0.34, 0.07)
  tint(hl, PAL.handBlue, '#5b7bff')
  const L = mesh(hl, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.2 }), 'hand_left')
  L.position.z = 0.22
  const hr = extrude(shapes(paths.handR), 0.3, 0.07)
  tint(hr, PAL.handPurple, '#d08cff')
  const R = mesh(hr, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.2 }), 'hand_right')
  R.position.z = -0.12
  root.add(L, R)
  // spark
  const spark = new THREE.Group(); spark.name = 'spark'
  spark.position.set((575 - CX) * S, -(450 - CY) * S, 0.05)
  spark.add(mesh(new THREE.SphereGeometry(0.13, 24, 16), glow(PAL.sky, 4)))
  const halo = mesh(new THREE.SphereGeometry(0.3, 24, 16), glow('#8fd2ff', 1, { transparent: true, opacity: 0.18, depthWrite: false }), 'spark_halo')
  spark.add(halo)
  spark.add(mesh(new THREE.TorusGeometry(0.24, 0.012, 8, 48), glow('#b6e2ff', 3), 'spark_ring'))
  root.add(spark)
  return root
}
