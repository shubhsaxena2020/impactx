import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { kitChapters, runExample } from './demo'
import { kitPose } from './kitMotion'

/** A small product scene composited into the ocean's renderer, never another context. */
export function createServiceKit(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100)
  camera.position.set(5.3, 3.7, 9.5)
  camera.lookAt(0, 0, 0)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const environment = pmrem.fromScene(room, 0.04)
  scene.environment = environment.texture
  scene.environmentIntensity = 1.3
  room.dispose()
  pmrem.dispose()
  scene.add(new THREE.HemisphereLight(0xdceefa, 0x243c44, 2))
  const key = new THREE.DirectionalLight(0xffedda, 5)
  key.position.set(-4, 7, 6)
  scene.add(key)
  const root = new THREE.Group()
  scene.add(root)
  const alloy = new THREE.MeshStandardMaterial({
    color: '#809491',
    metalness: 0.85,
    roughness: 0.3,
  })
  const navy = new THREE.MeshStandardMaterial({ color: '#142532', metalness: 0.35, roughness: 0.4 })
  const sea = new THREE.MeshStandardMaterial({ color: '#91c9be', metalness: 0.5, roughness: 0.28 })
  const parts: {
    mesh: THREE.Object3D
    home: THREE.Vector3
    normal: THREE.Vector3
    twist: number
  }[] = []
  function panel(
    name: string,
    size: [number, number, number],
    pos: [number, number, number],
    normal: [number, number, number],
    material: THREE.Material,
    twist = 0,
  ) {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(...size, 3, 0.08), material)
    mesh.name = name
    mesh.position.set(...pos)
    root.add(mesh)
    parts.push({ mesh, home: mesh.position.clone(), normal: new THREE.Vector3(...normal), twist })
    return mesh
  }
  panel('core', [2.5, 3.15, 0.55], [0, 0, 0], [0, 0, 0], navy)
  panel('rear-shell', [2.7, 3.35, 0.2], [0, 0, -0.45], [0, 0, -1.5], alloy, -0.08)
  panel('top-panel', [2.75, 0.16, 0.85], [0, 1.75, 0], [0, 1.15, 0], alloy, 0.12)
  panel('left-rail', [0.16, 3.5, 0.85], [-1.44, 0, 0], [-0.9, 0, 0], sea, -0.12)
  panel('right-rail', [0.16, 3.5, 0.85], [1.44, 0, 0], [0.9, 0, 0], alloy, 0.1)
  panel('base-panel', [2.75, 0.16, 0.85], [0, -1.75, 0], [0, -0.7, 0], alloy, -0.1)
  const face = panel(
    'interchangeable-module',
    [2.64, 3.28, 0.18],
    [0, 0, 0.48],
    [0, 0.1, 2.05],
    sea,
    0.06,
  )
  for (const x of [-1.22, 1.22])
    for (const y of [-1.52, 1.52]) {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.12, 10), alloy)
      bolt.rotation.x = Math.PI / 2
      bolt.position.set(x, y, 0.65)
      root.add(bolt)
      parts.push({
        mesh: bolt,
        home: bolt.position.clone(),
        normal: new THREE.Vector3(x * 0.3, y * 0.2, 2.6),
        twist: x * 0.3,
      })
    }
  const match = runExample('match').data.matches?.[0]
  const textures = kitChapters.map((chapter, i) => {
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 800
    const c = canvas.getContext('2d')!
    c.fillStyle = '#10232e'
    c.fillRect(0, 0, 640, 800)
    c.strokeStyle = '#34545d'
    c.strokeRect(25, 25, 590, 750)
    const text = (value: string, y: number, size = 25, color = '#bdd4d6') => {
      c.fillStyle = color
      c.font = `${size >= 40 ? '500' : '400'} ${size}px Poppins, sans-serif`
      c.fillText(value, 60, y)
    }
    text('SEVASETU / SERVICE KIT', 90, 23)
    text(`0${i + 1}`, 203, 80, '#91c9be')
    text(chapter.module, 270, 38, '#f5f7fa')
    c.fillStyle = '#91c9be'
    c.fillRect(60, 308, 520, 3)
    const lines = [
      [
        'BARABANKI',
        'Digital literacy camp',
        'Hindi / UPI / online safety',
        '2 shifts · first-aider needed',
        'DRAFT / HUMAN REVIEW',
      ],
      [
        'MATCH / DEMO PROFILE',
        `${match?.score ?? 0} / 100`,
        'Skills + language + distance',
        'Availability + cause',
        'YOU CHOOSE THE ROLE',
      ],
      [
        'SHIFT CHECK-IN',
        'Assigned role. Named lead.',
        'Public venue / attendance',
        'Demo scanning is simulated',
        'ATTENDANCE BEFORE HOURS',
      ],
      [
        'CERTIFICATE OF SERVICE',
        'SS-DEMO-2026',
        'Organisation-confirmed hours',
        'Local browser register',
        'SCAN TO VERIFY / DEMO',
      ],
      [
        'COMMUNITY HELP',
        'A pension application',
        'Online or public help desk',
        'No cash / passwords / OTPs',
        'CONFIRM A SAFE TASK',
      ],
    ][i]
    lines.forEach((line, j) =>
      text(line, 380 + j * 67, j === 1 ? 31 : 22, j === 1 ? '#f5f7fa' : '#bdd4d6'),
    )
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
    return texture
  })
  const displayMaterial = new THREE.MeshStandardMaterial({
    map: textures[0],
    roughness: 0.55,
    metalness: 0.08,
  })
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.38, 2.97), displayMaterial)
  screen.position.z = 0.101
  face.add(screen)

  // The certificate face carries the same local verification QR as the HTML preview.
  const qrSvg = renderToStaticMarkup(
    createElement(QRCodeSVG, {
      value: `${location.origin}/verify/SS-DEMO-2026`,
      size: 256,
      marginSize: 2,
    }),
  )
  const qrImage = new Image()
  let disposed = false
  qrImage.onload = () => {
    if (disposed) return
    const canvas = textures[3].image as HTMLCanvasElement
    const c = canvas.getContext('2d')!
    c.fillStyle = '#10232e'
    c.fillRect(55, 420, 530, 230)
    c.drawImage(qrImage, 220, 420, 200, 200)
    textures[3].needsUpdate = true
  }
  qrImage.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg)}`
  const shadowCanvas = document.createElement('canvas')
  shadowCanvas.width = shadowCanvas.height = 128
  const ctx = shadowCanvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 64)
  gradient.addColorStop(0, '#000b')
  gradient.addColorStop(1, '#0000')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 128)
  const shadowTexture = new THREE.CanvasTexture(shadowCanvas)
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 5),
    new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = -2.25
  scene.add(shadow)
  let value = 0
  return {
    setProgress(p: number) {
      value = p
    },
    render(rect: DOMRect) {
      if (rect.bottom <= 0 || rect.top >= innerHeight || rect.width <= 0) return
      parts.forEach((part, i) => {
        const pose = kitPose(value, i % 7)
        part.mesh.position.copy(part.home).addScaledVector(part.normal, pose.spread)
        part.mesh.rotation.y = part.twist * pose.spread
        part.mesh.rotation.z = part.twist * pose.spread * 0.5
      })
      const pose = kitPose(value, 0)
      displayMaterial.map = textures[pose.module]
      root.rotation.y = -0.12 + pose.turn
      camera.aspect = rect.width / rect.height
      camera.position.set(5.3, 3.7, camera.aspect < 1 ? 12 : 9.5)
      camera.lookAt(0, 0, 0)
      camera.updateProjectionMatrix()
      const y = innerHeight - rect.bottom
      renderer.autoClear = false
      renderer.setViewport(rect.left, y, rect.width, rect.height)
      renderer.setScissor(rect.left, y, rect.width, rect.height)
      renderer.setScissorTest(true)
      renderer.clearDepth()
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.render(scene, camera)
      renderer.outputColorSpace = THREE.LinearSRGBColorSpace
      renderer.toneMapping = THREE.NoToneMapping
      renderer.setScissorTest(false)
      renderer.setViewport(0, 0, innerWidth, innerHeight)
      renderer.autoClear = true
    },
    stats() {
      return { progress: value, ...kitPose(value, 0) }
    },
    dispose() {
      disposed = true
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose()
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          materials.forEach((material) => material.dispose())
        }
      })
      textures.forEach((texture) => texture.dispose())
      shadowTexture.dispose()
      environment.dispose()
    },
  }
}
