import * as THREE from 'three'
export const PAL = {
  pink: '#FC034D', purple: '#B426FF', blue: '#4C86F6', deep: '#1576FC',
  handBlue: '#1D36E1', handPurple: '#953FC8', sky: '#48A8F1', navy: '#122472',
}
export function mat(color, o = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1, ...o })
}
export function glow(color, intensity = 2.5, o = {}) {
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.4, metalness: 0, ...o })
}
export function node(name, obj) { obj.name = name; return obj }
export function mesh(geo, material, name) { const m = new THREE.Mesh(geo, material); if (name) m.name = name; return m }
