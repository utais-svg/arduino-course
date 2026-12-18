// ฉาก 3D พื้นฐาน: แสง โต๊ะไม้ เงา และกล้องหมุนได้
import { Canvas } from '@react-three/fiber'
import { ContactShadows, OrbitControls } from '@react-three/drei'
import { useMemo, type ReactNode } from 'react'
import { canvasTexture } from './textures'

export function Desk() {
  const tex = useMemo(() => canvasTexture('desk', 1024, 1024, (g, w, h) => {
    g.fillStyle = '#d9b98f'; g.fillRect(0, 0, w, h)
    for (let i = 0; i < 90; i++) {
      g.strokeStyle = `rgba(${120 + Math.random() * 40},${80 + Math.random() * 30},40,${0.05 + Math.random() * 0.08})`
      g.lineWidth = 2 + Math.random() * 6
      const y = Math.random() * h
      g.beginPath(); g.moveTo(0, y)
      for (let x = 0; x <= w; x += 64) g.lineTo(x, y + Math.sin(x / 90 + i) * 6)
      g.stroke()
    }
  }), [])
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
      <planeGeometry args={[60, 40]} />
      <meshStandardMaterial map={tex} roughness={0.85} />
    </mesh>
  )
}

export function Stage({ children, camera = [0, 15, 14], target = [0, 0, 0.5], lite, onMiss }: {
  children: ReactNode; camera?: [number, number, number]; target?: [number, number, number]; lite?: boolean; onMiss?: () => void
}) {
  return (
    <Canvas
      shadows={!lite}
      dpr={lite ? 1 : [1, 2]}
      camera={{ position: camera, fov: 40, near: 0.1, far: 200 }}
      onPointerMissed={onMiss}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
    >
      <color attach="background" args={['#f3e9dc']} />
      <hemisphereLight args={['#fff6ea', '#b48a5c', 0.9]} />
      <directionalLight position={[6, 14, 8]} intensity={1.6} castShadow={!lite} shadow-mapSize={[2048, 2048]} shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={16} shadow-camera-bottom={-16} />
      <directionalLight position={[-8, 6, -6]} intensity={0.4} color="#ffd9b0" />
      <Desk />
      {!lite && <ContactShadows position={[0, 0.005, 0]} opacity={0.35} scale={40} blur={2.2} far={6} />}
      {children}
      <OrbitControls target={target} maxPolarAngle={Math.PI / 2.15} minDistance={4} maxDistance={40} makeDefault />
    </Canvas>
  )
}
