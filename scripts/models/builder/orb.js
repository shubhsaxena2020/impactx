import * as THREE from 'three'
import { PAL, mat, glow, mesh } from './common.js'

function heartShape() {
  const s = new THREE.Shape()
  s.moveTo(0, -0.5); s.bezierCurveTo(-0.9, 0.05, -0.55, 0.7, 0, 0.3)
  s.bezierCurveTo(0.55, 0.7, 0.9, 0.05, 0, -0.5)
  return s
}
export function buildOrb() {
  const root = new THREE.Group(); root.name = 'agent_orb'
  root.add(mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshStandardMaterial({ color: '#7aa2ff', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, depthWrite: false }), 'orb_glass'))
  const core = mesh(new THREE.IcosahedronGeometry(0.52, 2), new THREE.MeshStandardMaterial({ color: PAL.purple, emissive: PAL.purple, emissiveIntensity: 2.2, roughness: 0.3, flatShading: true }), 'orb_core')
  root.add(core)
  root.add(mesh(new THREE.TorusGeometry(0.72, 0.012, 8, 96), glow(PAL.pink, 2.5), 'orb_inner_ring'))
  const rings = [[1.5, PAL.blue, 0.4, 0], [1.9, PAL.purple, -0.55, 0.9], [2.3, PAL.pink, 0.25, -0.9]]
  rings.forEach(([r, c, rx, rz], i) => {
    const ring = mesh(new THREE.TorusGeometry(r, 0.014, 8, 128), glow(c, 2), `ring_${i + 1}`)
    ring.rotation.set(Math.PI / 2 + rx, 0, rz); root.add(ring)
  })
  const agents = [
    ['match', PAL.pink, () => { const g = new THREE.Group(); const a = new THREE.TorusGeometry(0.11, 0.035, 10, 28); const m1 = new THREE.Mesh(a, glow(PAL.pink, 2.5)); m1.position.x = -0.07; const m2 = new THREE.Mesh(a, glow('#ff7aa5', 2.5)); m2.position.x = 0.07; g.add(m1, m2); return g }],
    ['project', PAL.blue, () => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.06), glow(PAL.blue, 2.2)); const t = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.05, 0.06), glow('#8fb0ff', 2.2)); t.position.set(-0.075, 0.125, 0); g.add(b, t); return g }],
    ['team', PAL.purple, () => { const g = new THREE.Group(); [[0, 0.07], [-0.1, -0.07], [0.1, -0.07]].forEach(([x, y]) => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), glow(PAL.purple, 2.4)); s.position.set(x, y, 0); g.add(s) }); return g }],
    ['help', '#ff5a8a', () => { const h = new THREE.Mesh(new THREE.ExtrudeGeometry(heartShape(), { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 16 }), glow('#ff5a8a', 2.6)); h.scale.setScalar(0.3); h.geometry.center(); return h }],
    ['impact', PAL.sky, () => { const g = new THREE.Group(); [0.1, 0.18, 0.28].forEach((h, i) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.07, h, 0.07), glow(PAL.sky, 2.4)); b.position.set(-0.1 + i * 0.1, -0.12 + h / 2, 0); g.add(b) }); return g }],
  ]
  agents.forEach(([name, col, make], i) => {
    const [r] = rings[i % 3]
    const pivot = new THREE.Group(); pivot.name = `orbit_${name}`
    pivot.rotation.y = (i / agents.length) * Math.PI * 2
    pivot.rotation.z = [0.2, -0.3, 0.1, -0.15, 0.25][i]
    const holder = new THREE.Group(); holder.name = `agent_${name}`; holder.position.x = 1.55 + (i % 3) * 0.32
    const disc = mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.03, 32), new THREE.MeshStandardMaterial({ color: '#1a2a8a', roughness: 0.3, metalness: 0.4, transparent: true, opacity: 0.9 }), 'disc')
    disc.rotation.x = Math.PI / 2
    const ring = mesh(new THREE.TorusGeometry(0.27, 0.01, 6, 40), glow(col, 3), 'disc_ring')
    const icon = make(); icon.position.z = 0.04
    holder.add(disc, ring, icon)
    pivot.add(holder); root.add(pivot)
  })
  return root
}
