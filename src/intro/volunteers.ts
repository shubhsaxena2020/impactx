import * as THREE from 'three'

/** Shared low-poly geometry, articulated hips/knees/shoulders/elbows; no asset download. */
export function createVolunteers() {
  const group = new THREE.Group()
  group.name = 'walking-volunteers'
  const sphere = new THREE.SphereGeometry(1, 10, 8)
  const capsule = new THREE.CapsuleGeometry(1, 1, 3, 7)
  const box = new THREE.BoxGeometry(1, 1, 1)
  const material = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.83 })
  const skins = ['#9a5e3e', '#bd825c', '#d29b70', '#784b36'].map(material)
  const shirts = ['#8abcb0', '#d99b66', '#778db2', '#dbd5b9', '#b77d8d', '#6f9da7'].map(material)
  const pants = material('#253849'),
    hair = material('#242225'),
    shoe = material('#172029')
  const book = material('#b75847'),
    paper = material('#eee4c9'),
    cardboard = material('#ac8154')
  const renderParts: {
    node: THREE.Object3D
    geometry: THREE.BufferGeometry
    material: THREE.MeshStandardMaterial
  }[] = []
  const walkers: {
    root: THREE.Group
    body: THREE.Group
    legs: THREE.Group[]
    knees: THREE.Group[]
    arms: THREE.Group[]
    elbows: THREE.Group[]
    phase: number
    carry: number
  }[] = []
  for (let i = 0; i < 14; i++) {
    const root = new THREE.Group(),
      body = new THREE.Group()
    root.name = `volunteer-${i}`
    root.scale.setScalar(2.7 + (i % 3) * 0.1)
    root.add(body)
    group.add(root)
    function mesh(
      geo: THREE.BufferGeometry,
      mat: THREE.MeshStandardMaterial,
      pos: [number, number, number],
      scale: [number, number, number],
      parent: THREE.Object3D = body,
    ) {
      const m = new THREE.Object3D()
      m.position.set(...pos)
      m.scale.set(...scale)
      parent.add(m)
      renderParts.push({ node: m, geometry: geo, material: mat })
      return m
    }
    const skin = skins[i % skins.length],
      shirt = shirts[i % shirts.length]
    mesh(capsule, shirt, [0, 1.05, 0], [0.27, 0.3, 0.19])
    mesh(sphere, skin, [0, 1.72, 0.01], [0.2, 0.24, 0.19])
    mesh(sphere, hair, [0, 1.83, -0.025], [0.21, 0.15, 0.19])
    mesh(sphere, skin, [0, 1.7, 0.19], [0.05, 0.06, 0.05])
    if (i % 2 === 0) mesh(sphere, hair, [0, 1.7, -0.19], [0.12, 0.14, 0.13])
    const legs: THREE.Group[] = [],
      knees: THREE.Group[] = [],
      arms: THREE.Group[] = [],
      elbows: THREE.Group[] = []
    for (const side of [-1, 1]) {
      const hip = new THREE.Group(),
        knee = new THREE.Group()
      hip.position.set(side * 0.14, 0.83, 0)
      body.add(hip)
      mesh(capsule, pants, [0, -0.2, 0], [0.105, 0.16, 0.11], hip)
      knee.position.y = -0.4
      hip.add(knee)
      mesh(capsule, pants, [0, -0.16, 0], [0.09, 0.13, 0.095], knee)
      mesh(box, shoe, [0, -0.34, 0.065], [0.2, 0.13, 0.34], knee)
      legs.push(hip)
      knees.push(knee)
      const shoulder = new THREE.Group(),
        elbow = new THREE.Group()
      shoulder.position.set(side * 0.34, 1.37, 0)
      shoulder.rotation.z = side * 0.07
      body.add(shoulder)
      mesh(capsule, shirt, [0, -0.16, 0], [0.09, 0.12, 0.09], shoulder)
      elbow.position.y = -0.32
      shoulder.add(elbow)
      mesh(capsule, skin, [0, -0.13, 0], [0.07, 0.1, 0.07], elbow)
      mesh(sphere, skin, [0, -0.28, 0], [0.08, 0.09, 0.07], elbow)
      arms.push(shoulder)
      elbows.push(elbow)
    }
    const carry = i % 3
    if (carry === 0) {
      mesh(box, book, [0, -0.19, 0], [0.12, 0.39, 0.28], elbows[0])
      mesh(box, paper, [0, -0.19, 0.01], [0.125, 0.33, 0.22], elbows[0])
    } else if (carry === 1) {
      mesh(box, cardboard, [0, 1.04, 0.44], [0.62, 0.45, 0.5])
      mesh(box, paper, [0, 1.27, 0.44], [0.1, 0.01, 0.51])
    } else {
      mesh(capsule, cardboard, [0, 0.24, 0], [0.022, 0.65, 0.022], elbows[1])
      mesh(box, shirt, [0.22, 1.05, 0], [0.45, 0.3, 0.02], elbows[1])
    }
    walkers.push({ root, body, legs, knees, arms, elbows, phase: (i * Math.PI * 2) / 14, carry })
  }
  const batches = [sphere, capsule, box].map((geometry) => {
    const parts = renderParts.filter((part) => part.geometry === geometry)
    const mesh = new THREE.InstancedMesh(geometry, material('#ffffff'), parts.length)
    mesh.name = `volunteer-parts-${geometry.type}`
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.frustumCulled = false // Animated matrices must never use a stale aggregate bound.
    mesh.castShadow = true
    parts.forEach((part, i) => mesh.setColorAt(i, part.material.color))
    group.add(mesh)
    return { mesh, parts }
  })
  const inverse = new THREE.Matrix4(),
    matrix = new THREE.Matrix4()
  return {
    group,
    update(time: number, characterScale = 1) {
      walkers.forEach((w, i) => {
        w.root.scale.setScalar((2.7 + (i % 3) * 0.1) * characterScale)
        // A closed path turns gently at either end. No modulo teleport, opacity or LOD swap.
        const angle = time * 0.022 + w.phase
        w.root.position.set(-150 + Math.cos(angle) * 92, 0.12, Math.sin(angle) * 3.8)
        w.root.rotation.y = Math.atan2(-92 * Math.sin(angle), 3.8 * Math.cos(angle))
        const stride = time * 4.2 + i * 1.7
        w.body.position.y = Math.abs(Math.sin(stride)) * 0.035
        w.body.rotation.z = Math.sin(stride) * 0.018
        w.legs.forEach((leg, side) => {
          const swing = Math.sin(stride + side * Math.PI)
          leg.rotation.x = swing * 0.46
          w.knees[side].rotation.x = Math.max(0, -swing) * 0.65
          w.arms[side].rotation.x = w.carry === 1 ? -0.75 : -swing * 0.35
          w.elbows[side].rotation.x = w.carry === 1 ? -0.75 : -0.18
        })
      })
      group.updateWorldMatrix(true, true)
      inverse.copy(group.matrixWorld).invert()
      batches.forEach(({ mesh, parts }) => {
        parts.forEach((part, i) => {
          matrix.multiplyMatrices(inverse, part.node.matrixWorld)
          mesh.setMatrixAt(i, matrix)
        })
        mesh.instanceMatrix.needsUpdate = true
      })
    },
    positions() {
      return walkers.map((w) => w.root.position.toArray())
    },
  }
}
