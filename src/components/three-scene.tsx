import { Canvas } from '@react-three/fiber'
import { Float, Line, MeshDistortMaterial, OrbitControls, Sparkles } from '@react-three/drei'
const nodes: [number, number, number][] = [
  [-2.4, 1.2, 0.2],
  [-2.6, -0.5, 0.6],
  [-1.3, -1.7, -0.1],
  [1.7, 1.5, 0.1],
  [2.6, 0.1, -0.3],
  [1.9, -1.4, 0.8],
  [0.2, 2, -0.5],
]
export default function Constellation({ compact = false }: { compact?: boolean }) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 8], fov: 42 }}
      gl={{ antialias: true, alpha: true }}
    >
      <ambientLight intensity={1.8} />
      <pointLight position={[3, 4, 5]} intensity={45} color="#e4ffae" />
      <pointLight position={[-3, -2, 3]} intensity={15} color="#79aa86" />
      <Float speed={1.5} rotationIntensity={0.4} floatIntensity={0.6}>
        <mesh>
          <icosahedronGeometry args={[compact ? 0.85 : 1, 3]} />
          <MeshDistortMaterial
            color="#d4f77d"
            roughness={0.28}
            metalness={0.45}
            distort={0.15}
            speed={1.2}
          />
        </mesh>
        <mesh rotation={[0.7, 0.3, 0.2]}>
          <torusGeometry args={[1.45, 0.014, 12, 100]} />
          <meshStandardMaterial color="#d4f77d" transparent opacity={0.7} />
        </mesh>
        {nodes.map((p, i) => (
          <group key={i}>
            <Line points={[[0, 0, 0], p]} color="#8da97f" lineWidth={1} transparent opacity={0.4} />
            <Float speed={1 + i * 0.15} floatIntensity={0.3}>
              <mesh position={p}>
                <sphereGeometry args={[0.18 + (i % 2) * 0.06, 24, 24]} />
                <meshStandardMaterial
                  color={i % 2 ? '#eaf3dd' : '#78967a'}
                  roughness={0.35}
                  metalness={0.4}
                />
              </mesh>
            </Float>
          </group>
        ))}
      </Float>
      <Sparkles count={compact ? 20 : 45} scale={[7, 5, 3]} size={2} speed={0.3} color="#c3daab" />
      <OrbitControls
        autoRotate
        autoRotateSpeed={0.45}
        enableZoom={false}
        enablePan={false}
        minPolarAngle={1}
        maxPolarAngle={2}
      />
    </Canvas>
  )
}
