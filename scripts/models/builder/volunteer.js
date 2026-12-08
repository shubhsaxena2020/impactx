import * as THREE from 'three'
import { PAL, mat } from './common.js'

function limb(name, shoulderY, x, geo, material, handMat) {
  const g = new THREE.Group(); g.name = name; g.position.set(x, shoulderY, 0)
  const m = new THREE.Mesh(geo, material); m.position.y = -geo.parameters.length / 2 - geo.parameters.radius * 0.6
  g.add(m)
  return g
}
function figure({ name, shirt, skin, hair, prop }) {
  const root = new THREE.Group(); root.name = name
  const shirtM = mat(shirt, { roughness: 0.55 }), skinM = mat(skin, { roughness: 0.7 }), hairM = mat(hair, { roughness: 0.6 })
  const pantM = mat('#3a4fb0', { roughness: 0.65 })
  const body = new THREE.Group(); body.name = 'body'; root.add(body)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.46, 6, 14), shirtM); torso.position.y = 1.12; torso.scale.z = 0.8
  body.add(torso)
  // volunteer sash + spark badge
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.035, 8, 28), mat('#f3f6ff', { roughness: 0.5 }))
  sash.position.y = 1.25; sash.rotation.x = Math.PI / 2; sash.scale.y = 0.8; body.add(sash)
  const badge = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), new THREE.MeshStandardMaterial({ color: PAL.sky, emissive: PAL.sky, emissiveIntensity: 2.5 }))
  badge.position.set(-0.12, 1.2, 0.22); body.add(badge)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 20, 16), skinM); head.position.y = 1.74; body.add(head)
  const hairM2 = new THREE.Mesh(new THREE.SphereGeometry(0.245, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hairM); hairM2.position.set(0, 1.76, -0.01); hairM2.rotation.x = -0.25; body.add(hairM2)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.12, 10), skinM); neck.position.y = 1.55; body.add(neck)
  // legs, arms (pivoted for animation)
  const legG = new THREE.CapsuleGeometry(0.105, 0.5, 4, 10)
  for (const [n, x] of [['leg_L', -0.12], ['leg_R', 0.12]]) {
    const leg = limb(n, 0.75, x, legG, pantM)
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), mat('#f4f4f8')); shoe.scale.set(0.9, 0.55, 1.5); shoe.position.set(0, -0.75, 0.06); leg.add(shoe)
    root.add(leg)
  }
  const armG = new THREE.CapsuleGeometry(0.085, 0.42, 4, 10)
  for (const [n, x] of [['arm_L', -0.36], ['arm_R', 0.36]]) {
    const arm = limb(n, 1.4, x, armG, shirtM)
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), skinM); hand.position.y = -0.62; arm.add(hand)
    root.add(arm)
  }
  const arms = { L: root.getObjectByName('arm_L'), R: root.getObjectByName('arm_R') }
  const holdFwd = () => { arms.L.rotation.set(-1.15, 0, 0.3); arms.R.rotation.set(-1.15, 0, -0.3) }
  if (prop === 'book') {
    holdFwd()
    const b = new THREE.Group(); b.name = 'prop'; b.position.set(0, 1.0, 0.5); b.rotation.x = -0.3
    b.add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.54), mat(PAL.deep, { roughness: 0.4 })))
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.055, 0.5), mat('#f7f4ee')); pages.position.set(0.012, 0, 0.005); b.add(pages)
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.015, 0.54), mat(PAL.deep)); top.position.y = 0.04; b.add(top)
    root.add(b)
  } else if (prop === 'box') {
    holdFwd()
    const b = new THREE.Group(); b.name = 'prop'; b.position.set(0, 1.0, 0.52)
    b.add(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.4, 0.4), mat('#c89a66', { roughness: 0.85 })))
    const tape = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.405, 0.405), mat('#e8d3a8')); b.add(tape)
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshStandardMaterial({ color: PAL.pink, emissive: PAL.pink, emissiveIntensity: 2 })); heart.position.set(0.15, 0.03, 0.21); b.add(heart)
    root.add(b)
  } else {
    arms.R.rotation.set(-0.35, 0, -0.18)
    arms.L.rotation.set(0.25, 0, 0.12)
    const f = new THREE.Group(); f.name = 'prop'; f.position.set(0.45, 0.98, 0.2)
    f.add(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.9, 8), mat('#d9dce6', { metalness: 0.6 })))
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.4), new THREE.MeshStandardMaterial({ color: PAL.pink, emissive: PAL.pink, emissiveIntensity: 0.4, side: THREE.DoubleSide }))
    cloth.position.set(0.33, 0.72, 0); f.add(cloth)
    const star = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshStandardMaterial({ color: PAL.sky, emissive: PAL.sky, emissiveIntensity: 3 })); star.position.set(0.33, 0.72, 0.01); f.add(star)
    root.add(f)
  }
  return root
}
export function buildVolunteers() {
  const root = new THREE.Group(); root.name = 'volunteers'
  const defs = [
    { name: 'volunteer_book', shirt: PAL.pink, skin: '#e8b48a', hair: '#1b1330', prop: 'book', x: -1.4 },
    { name: 'volunteer_box', shirt: PAL.purple, skin: '#c98e63', hair: '#3a2418', prop: 'box', x: 0 },
    { name: 'volunteer_flag', shirt: PAL.blue, skin: '#a86a45', hair: '#0e0e14', prop: 'flag', x: 1.4 },
  ]
  for (const d of defs) { const f = figure(d); f.position.x = d.x; root.add(f) }
  return root
}
