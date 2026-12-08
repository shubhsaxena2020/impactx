import * as THREE from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { buildSetu } from './logo.js'
import { buildMap } from './map.js'
import { buildVolunteers } from './volunteer.js'
import { buildOrb } from './orb.js'

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setSize(480, 480)
renderer.setClearColor(0x05060f)
const pm = new THREE.PMREMGenerator(renderer)
const envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture

function preview(obj, views) {
  const scene = new THREE.Scene()
  scene.environment = envTex; scene.environmentIntensity = 0.35
  scene.add(obj)
  const key = new THREE.DirectionalLight(0xffffff, 2); key.position.set(3, 5, 6); scene.add(key)
  const cvs = document.createElement('canvas'); cvs.width = 480 * views.length; cvs.height = 480
  const g = cvs.getContext('2d')
  views.forEach((v, i) => {
    const cam = new THREE.PerspectiveCamera(v.fov ?? 35, 1, 0.1, 200)
    cam.position.set(...v.pos); cam.lookAt(...(v.at ?? [0, 0, 0]))
    renderer.render(scene, cam)
    g.drawImage(renderer.domElement, i * 480, 0)
  })
  scene.remove(obj)
  return cvs.toDataURL('image/png')
}
function exportGlb(obj) {
  return new Promise((res, rej) => new GLTFExporter().parse(obj, (b) => {
    const u = new Uint8Array(b); let s = ''
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000))
    res(btoa(s))
  }, rej, { binary: true, onlyVisible: false }))
}
const orbit = (r, a, h = 0.3) => [Math.sin(a) * r, h * r, Math.cos(a) * r]
window.buildAll = async (data) => {
  const out = {}
  const setu = buildSetu(data.logo)
  out.setu = { glb: await exportGlb(setu), png: preview(setu, [{ pos: [0, 0.2, 11] }, { pos: [6, 2.5, 9] }, { pos: [-7, 1.5, 7] }, { pos: [0, 9, 6] }]) }
  const map = buildMap(data.map)
  out['up-map'] = { glb: await exportGlb(map), png: preview(map, [{ pos: [0, 14, 8], fov: 38 }, { pos: [7, 5, 9], fov: 38 }, { pos: [-9, 3, 4], fov: 38 }, { pos: [0, 16, 0.1], fov: 38 }]) }
  const vol = buildVolunteers()
  out.volunteer = { glb: await exportGlb(vol), png: preview(vol, [{ pos: [0, 1.4, 6.5] }, { pos: [4, 1.8, 5] }, { pos: [-5, 1.4, -4] }, { pos: [0, 1.2, -6.5] }].map((v) => ({ ...v, at: [0, 1, 0] }))) }
  const orb = buildOrb()
  out.orb = { glb: await exportGlb(orb), png: preview(orb, [{ pos: [0, 1, 7] }, { pos: [5, 3, 5] }, { pos: [0, 7.5, 2] }, { pos: [-6, 0.5, 4] }]) }
  return out
}
window.ready = true
