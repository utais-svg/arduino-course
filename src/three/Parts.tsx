// โมเดลอุปกรณ์แบบโมดูล (แผ่น PCB + ขาด้านหน้า + ตัวอุปกรณ์ด้านบน)
import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { PART_DEFS, partPinX, PIN_TOP, type Placed } from '../parts'
import { canvasTexture, FONT, moduleSilk } from './textures'
import type { SimOut } from '../sims'

const LED_COL: Record<string, string> = { red: '#ff3b30', yellow: '#ffcc00', green: '#22c55e', blue: '#3b82f6' }
const PCB: Record<string, string> = { led: '#1f5f8b', button: '#1f5f8b', button_pd: '#1f5f8b', pot: '#1f5f8b', ldr: '#1f5f8b', buzzer: '#1f5f8b',
  servo: '#3a3a3a', hcsr04: '#1d4f91', dht11: '#1f5f8b', lcd: '#1b5e2f', relay: '#1d4f91', rc522: '#1d4f91', pir: '#2d7d3a', ir: '#1d4f91',
  keypad: '#2a2a2a', soil: '#b5332e', mq2: '#1d4f91', hc05: '#1d4f91' }
const metal = { color: '#c9ccd1', metalness: 0.85, roughness: 0.3 }

export interface PartProps {
  part: Placed
  out?: SimOut
  pinsActive?: boolean
  selectedPin?: string | null
  hintPins?: string[]
  usedPins?: string[]
  onPin?: (partId: string, pin: string) => void
  onClick?: (partId: string) => void
  highlight?: boolean
}

export function PartModel({ part, out, pinsActive, selectedPin, hintPins = [], usedPins = [], onPin, onClick, highlight }: PartProps) {
  const def = PART_DEFS[part.kind]
  const silk = useMemo(() => moduleSilk(part.kind + part.label + def.w, def.w, def.d, PCB[part.kind] ?? '#1f5f8b', part.label, def.pins, i => partPinX(part.kind, i)), [part.kind, part.label, def])
  const [hover, setHover] = useState<string | null>(null)
  const [hoverPart, setHoverPart] = useState(false)
  const pinZ = -(def.d / 2 - 0.25)
  return (
    <group position={[part.x, 0, part.z]}>
      <group
        onPointerOver={onClick ? (e) => { e.stopPropagation(); setHoverPart(true); document.body.style.cursor = 'pointer' } : undefined}
        onPointerOut={onClick ? () => { setHoverPart(false); document.body.style.cursor = '' } : undefined}
        onClick={onClick ? (e) => { e.stopPropagation(); onClick(part.id) } : undefined}
      >
        <mesh castShadow receiveShadow position={[0, 0.08, 0]}>
          <boxGeometry args={[def.w, 0.16, def.d]} />
          <meshStandardMaterial attach="material-0" color={PCB[part.kind]} />
          <meshStandardMaterial attach="material-1" color={PCB[part.kind]} />
          <meshStandardMaterial attach="material-2" map={silk} roughness={0.6} />
          <meshStandardMaterial attach="material-3" color={PCB[part.kind]} />
          <meshStandardMaterial attach="material-4" color={PCB[part.kind]} />
          <meshStandardMaterial attach="material-5" color={PCB[part.kind]} />
        </mesh>
        <group position={[0, 0.16, 0.2]}>
          <Body part={part} out={out} />
        </group>
        {(highlight || hoverPart) && (
          <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[def.w + 0.3, def.d + 0.3]} />
            <meshBasicMaterial color={highlight ? '#16a34a' : '#e8622a'} transparent opacity={0.35} />
          </mesh>
        )}
      </group>
      {/* ขา (male header) */}
      {def.pins.map((pin, i) => {
        const x = partPinX(part.kind, i)
        const key = part.id + '.' + pin
        const sel = selectedPin === 'part:' + key
        const hint = hintPins.includes(pin)
        const used = usedPins.includes(pin)
        const hov = hover === pin
        const col = def.pinColors?.[i]
        return (
          <group key={pin} position={[x, 0, pinZ]}>
            <mesh position={[0, 0.25, 0]}><boxGeometry args={[0.2, 0.2, 0.2]} /><meshStandardMaterial color="#1c1a18" /></mesh>
            <mesh position={[0, 0.5, 0]}><boxGeometry args={[0.06, 0.5, 0.06]} /><meshStandardMaterial color={col ?? '#d4b24c'} metalness={col ? 0.1 : 0.8} roughness={0.35} /></mesh>
            {pinsActive && (
              <mesh
                position={[0, PIN_TOP, 0]}
                onPointerOver={(e) => { e.stopPropagation(); setHover(pin); document.body.style.cursor = 'pointer' }}
                onPointerOut={() => { setHover(h => (h === pin ? null : h)); document.body.style.cursor = '' }}
                onPointerDown={(e) => { e.stopPropagation(); onPin?.(part.id, pin) }}
              >
                <sphereGeometry args={[0.2, 14, 14]} />
                <meshBasicMaterial transparent depthWrite={false} opacity={sel || hint || hov ? 0.85 : used ? 0.45 : 0.18} color={sel ? '#e8622a' : hint ? '#16a34a' : used ? '#7a6a5c' : '#f59e0b'} />
              </mesh>
            )}
            {pinsActive && (hov || sel || hint) && (
              <Html center position={[0, PIN_TOP + 0.45, 0]} style={{ pointerEvents: 'none' }} zIndexRange={[20, 0]}>
                <div className={'pin-tag' + (hint ? ' hint' : '')}>{pin === '-' ? '−' : pin}</div>
              </Html>
            )}
          </group>
        )
      })}
    </group>
  )
}

function Resistor({ x = 0, z = 0 }: { x?: number; z?: number }) {
  return (
    <group position={[x, 0.18, z]} rotation={[0, 0, Math.PI / 2]}>
      <mesh castShadow><capsuleGeometry args={[0.1, 0.35, 6, 12]} /><meshStandardMaterial color="#d9c08f" /></mesh>
      {[-0.12, -0.04, 0.04, 0.14].map((y, i) => (
        <mesh key={i} position={[0, y, 0]}><cylinderGeometry args={[0.105, 0.105, 0.04, 14]} /><meshStandardMaterial color={['#c0392b', '#c0392b', '#7b3f00', '#d4af37'][i]} /></mesh>
      ))}
    </group>
  )
}

function Body({ part, out }: { part: Placed; out?: SimOut }) {
  const id = part.id
  switch (part.kind) {
    case 'led': {
      const v = out?.led[id] ?? 0
      const col = LED_COL[part.color ?? 'red']
      return (
        <group>
          <mesh castShadow position={[0, 0.35, 0]}><cylinderGeometry args={[0.27, 0.27, 0.45, 24]} /><meshPhysicalMaterial color={col} emissive={col} emissiveIntensity={0.05 + v * 3.5} transparent opacity={0.85} roughness={0.15} transmission={0.2} /></mesh>
          <mesh castShadow position={[0, 0.58, 0]}><sphereGeometry args={[0.27, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshPhysicalMaterial color={col} emissive={col} emissiveIntensity={0.05 + v * 3.5} transparent opacity={0.85} roughness={0.15} /></mesh>
          {v > 0.05 && <pointLight position={[0, 0.9, 0]} color={col} intensity={v * 2.5} distance={3} />}
          <Resistor x={0} z={0.5} />
        </group>
      )
    }
    case 'button':
    case 'button_pd': {
      const p = out?.pressed[id]
      return (
        <group>
          <mesh castShadow position={[0, 0.17, 0]}><boxGeometry args={[0.9, 0.34, 0.9]} /><meshStandardMaterial color="#2b2b2b" /></mesh>
          <mesh castShadow position={[0, p ? 0.38 : 0.46, 0]}><cylinderGeometry args={[0.3, 0.3, 0.25, 24]} /><meshStandardMaterial color="#e8622a" /></mesh>
          {part.kind === 'button_pd' && <Resistor x={0.6} z={0.55} />}
        </group>
      )
    }
    case 'pot': {
      const v = out?.knob[id] ?? 0.5
      return (
        <group>
          <mesh castShadow position={[0, 0.25, 0]}><boxGeometry args={[1.0, 0.5, 1.0]} /><meshStandardMaterial color="#2f6fb7" /></mesh>
          <group position={[0, 0.5, 0]} rotation={[0, -(v - 0.5) * 4.7, 0]}>
            <mesh castShadow position={[0, 0.25, 0]}><cylinderGeometry args={[0.3, 0.32, 0.5, 20]} /><meshStandardMaterial color="#e8e2d6" /></mesh>
            <mesh position={[0, 0.51, -0.17]}><boxGeometry args={[0.07, 0.02, 0.25]} /><meshStandardMaterial color="#2b1d14" /></mesh>
          </group>
        </group>
      )
    }
    case 'ldr': {
      const tex = canvasTexture('ldr', 128, 128, (g) => {
        g.fillStyle = '#e9d7a5'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill()
        g.strokeStyle = '#b5532a'; g.lineWidth = 9; g.beginPath(); g.moveTo(20, 30)
        for (let i = 0; i < 6; i++) g.lineTo(i % 2 ? 20 : 108, 30 + i * 14)
        g.stroke()
      })
      return (
        <group>
          <mesh castShadow position={[-0.25, 0.25, 0]}><cylinderGeometry args={[0.28, 0.28, 0.12, 24]} /><meshStandardMaterial color="#d9c38c" /></mesh>
          <mesh position={[-0.25, 0.315, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.27, 24]} /><meshStandardMaterial map={tex} /></mesh>
          <Resistor x={0.45} z={0.1} />
        </group>
      )
    }
    case 'buzzer': {
      return <Buzz on={(out?.buzz[id] ?? 0) > 0} />
    }
    case 'servo':
      return <Servo angle={out?.servo[id] ?? 0} />
    case 'hcsr04':
      return (
        <group>
          {[-1.15, 1.15].map(x => (
            <group key={x} position={[x, 0, 0]}>
              <mesh castShadow position={[0, 0.4, 0]} rotation={[0, 0, 0]}><cylinderGeometry args={[0.8, 0.8, 0.8, 28]} /><meshStandardMaterial {...metal} /></mesh>
              <mesh position={[0, 0.81, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.65, 28]} /><meshStandardMaterial color="#3a3a3a" roughness={0.95} /></mesh>
            </group>
          ))}
          <mesh position={[0, 0.12, 0]}><boxGeometry args={[0.5, 0.2, 0.4]} /><meshStandardMaterial {...metal} /></mesh>
        </group>
      )
    case 'dht11':
      return (
        <group>
          <mesh castShadow position={[0, 0.3, -0.1]}><boxGeometry args={[1.25, 0.6, 1.6]} /><meshStandardMaterial color="#5fa8e0" /></mesh>
          {Array.from({ length: 5 }).map((_, i) => (
            <mesh key={i} position={[0, 0.61, -0.75 + i * 0.32]}><boxGeometry args={[1.0, 0.02, 0.12]} /><meshStandardMaterial color="#2c5f86" /></mesh>
          ))}
        </group>
      )
    case 'lcd':
      return <Lcd lines={out?.lcd[id]} />
    case 'relay': {
      const on = out?.relay[id] ?? false
      return (
        <group>
          <mesh castShadow position={[0, 0.5, -0.3]}><boxGeometry args={[1.6, 1.0, 1.9]} /><meshStandardMaterial color="#2463b5" /></mesh>
          <mesh position={[0.5, 1.01, -0.3]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.5, 1.2]} /><meshStandardMaterial color="#e5ecf5" /></mesh>
          <mesh position={[-0.9, 0.06, 0.95]}><boxGeometry args={[0.16, 0.1, 0.12]} /><meshStandardMaterial color="#ff6b6b" emissive="#ff2020" emissiveIntensity={on ? 3 : 0} /></mesh>
          {/* ขั้วต่อโหลด COM NO NC */}
          <mesh castShadow position={[0, 0.35, -1.6]}><boxGeometry args={[1.8, 0.7, 0.6]} /><meshStandardMaterial color="#2d6fd0" /></mesh>
          {[-0.6, 0, 0.6].map(x => <mesh key={x} position={[x, 0.71, -1.6]}><cylinderGeometry args={[0.15, 0.15, 0.04, 12]} /><meshStandardMaterial {...metal} /></mesh>)}
          {/* หลอดไฟ/โหลด */}
          <mesh position={[0, 1.6, -1.6]}><sphereGeometry args={[0.38, 20, 16]} /><meshPhysicalMaterial color="#fff6d6" emissive="#ffcc55" emissiveIntensity={on ? 3 : 0} transparent opacity={0.8} roughness={0.1} /></mesh>
          <mesh position={[0, 1.15, -1.6]}><cylinderGeometry args={[0.18, 0.2, 0.25, 16]} /><meshStandardMaterial {...metal} /></mesh>
          {on && <pointLight position={[0, 1.8, -1.6]} color="#ffd27a" intensity={4} distance={5} />}
        </group>
      )
    }
    case 'rc522': {
      const tex = canvasTexture('rc522', 256, 200, (g) => {
        g.fillStyle = '#1d4f91'; g.fillRect(0, 0, 256, 200)
        g.strokeStyle = '#d4b24c'; g.lineWidth = 5
        for (let i = 0; i < 4; i++) g.strokeRect(20 + i * 10, 15 + i * 10, 150 - i * 20, 160 - i * 20)
      })
      const tap = (out?.knob[id] ?? 0) > 0
      return (
        <group>
          <mesh position={[-0.3, 0.005, -0.2]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[3.6, 2.9]} /><meshStandardMaterial map={tex} /></mesh>
          <mesh castShadow position={[1.6, 0.08, -0.3]}><boxGeometry args={[0.5, 0.14, 0.5]} /><meshStandardMaterial color="#222" /></mesh>
          {/* บัตร */}
          <mesh castShadow position={[-0.3, tap ? 0.45 : 1.6, tap ? -0.2 : -0.6]} rotation={[-Math.PI / 2 + (tap ? 0 : 0.5), 0, 0]}>
            <boxGeometry args={[2.6, 1.6, 0.05]} /><meshStandardMaterial color="#f3efe6" />
          </mesh>
        </group>
      )
    }
    case 'pir':
      return (
        <group>
          <mesh castShadow position={[0, 0.5, -0.1]}><sphereGeometry args={[1.1, 28, 20, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshPhysicalMaterial color="#f6f4ef" roughness={0.4} transmission={0.1} /></mesh>
          <mesh position={[0, 0.25, -0.1]}><boxGeometry args={[2.3, 0.5, 2.3]} /><meshStandardMaterial color="#f0ede6" /></mesh>
          {(out?.knob[id] ?? 0) > 0 && <mesh position={[0, 1.8, -0.1]}><sphereGeometry args={[0.12, 12, 12]} /><meshBasicMaterial color="#e8622a" /></mesh>}
        </group>
      )
    case 'ir': {
      const blocked = (out?.knob[id] ?? 0) > 0
      return (
        <group>
          <mesh castShadow position={[-0.3, 0.35, -0.9]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.22, 0.22, 0.5, 16]} /><meshStandardMaterial color="#111" /></mesh>
          <mesh castShadow position={[0.3, 0.35, -0.9]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.22, 0.22, 0.5, 16]} /><meshStandardMaterial color="#cfe8ff" transparent opacity={0.8} /></mesh>
          <mesh castShadow position={[0, 0.25, 0.2]}><boxGeometry args={[0.6, 0.5, 0.6]} /><meshStandardMaterial color="#2f6fb7" /></mesh>
          <mesh position={[0.6, 0.06, 0.8]}><boxGeometry args={[0.14, 0.1, 0.12]} /><meshStandardMaterial color="#9be59b" emissive="#22c55e" emissiveIntensity={blocked ? 3 : 0} /></mesh>
          {blocked && <mesh position={[0, 0.8, -2.0]}><boxGeometry args={[1.6, 1.6, 0.3]} /><meshStandardMaterial color="#e8622a" transparent opacity={0.6} /></mesh>}
        </group>
      )
    }
    case 'keypad':
      return <Keypad pressed={out?.lcd['_key']?.[0] ?? ''} />
    case 'soil':
      return (
        <group>
          {[-0.4, 0.4].map(x => <mesh key={x} castShadow position={[x, 0.03, -0.6]}><boxGeometry args={[0.35, 0.05, 2.6]} /><meshStandardMaterial color="#d4b24c" metalness={0.7} roughness={0.3} /></mesh>)}
          <mesh position={[0, 0.03, 1.1]}><boxGeometry args={[1.4, 0.05, 0.8]} /><meshStandardMaterial color="#8c2b27" /></mesh>
        </group>
      )
    case 'mq2':
      return (
        <group>
          <mesh castShadow position={[0, 0.45, 0]}><cylinderGeometry args={[0.85, 0.85, 0.9, 28]} /><meshStandardMaterial {...metal} roughness={0.6} /></mesh>
          <mesh position={[0, 0.91, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.75, 28]} /><meshStandardMaterial color="#8f9398" roughness={0.9} /></mesh>
        </group>
      )
    case 'hc05': {
      const tex = canvasTexture('hc05', 128, 256, (g) => {
        g.fillStyle = '#1b4a87'; g.fillRect(0, 0, 128, 256)
        g.strokeStyle = '#d4b24c'; g.lineWidth = 5; g.beginPath(); g.moveTo(20, 20)
        for (let i = 0; i < 7; i++) g.lineTo(i % 2 ? 20 : 108, 20 + i * 10)
        g.stroke()
        g.fillStyle = '#262626'; g.fillRect(30, 110, 68, 60)
      })
      return (
        <group>
          <mesh castShadow position={[0, 0.1, -0.3]}><boxGeometry args={[1.6, 0.12, 2.8]} /><meshStandardMaterial color="#1b4a87" /></mesh>
          <mesh position={[0, 0.161, -0.3]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[1.6, 2.8]} /><meshStandardMaterial map={tex} /></mesh>
          <mesh position={[0.6, 0.18, 1.0]}><boxGeometry args={[0.14, 0.1, 0.12]} /><meshStandardMaterial color="#ff8c8c" emissive="#ff2020" emissiveIntensity={2} /></mesh>
        </group>
      )
    }
    default:
      return null
  }
}

function Buzz({ on }: { on: boolean }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = on ? Math.sin(clock.elapsedTime * 90) * 0.02 : 0
  })
  return (
    <group ref={ref}>
      <mesh castShadow position={[0, 0.4, 0]}><cylinderGeometry args={[0.6, 0.6, 0.8, 28]} /><meshStandardMaterial color="#1e1e1e" roughness={0.5} /></mesh>
      <mesh position={[0, 0.81, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.06, 0.12, 16]} /><meshStandardMaterial color="#555" /></mesh>
      {on && [0.9, 1.2].map(r => <mesh key={r} position={[0, 0.85, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[r, r + 0.04, 32]} /><meshBasicMaterial color="#e8622a" transparent opacity={0.6} /></mesh>)}
    </group>
  )
}

function Servo({ angle }: { angle: number }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    if (!ref.current) return
    const target = -((angle - 90) * Math.PI) / 180
    ref.current.rotation.y += (target - ref.current.rotation.y) * 0.2
  })
  return (
    <group position={[0, 0, -0.2]}>
      <mesh castShadow position={[0, 0.55, 0]}><boxGeometry args={[2.3, 1.1, 1.2]} /><meshStandardMaterial color="#3d6fd6" /></mesh>
      <mesh castShadow position={[0, 0.5, 0]}><boxGeometry args={[3.0, 0.1, 1.2]} /><meshStandardMaterial color="#3d6fd6" /></mesh>
      <mesh position={[-0.6, 1.2, 0]}><cylinderGeometry args={[0.3, 0.3, 0.2, 20]} /><meshStandardMaterial color="#f2f2f2" /></mesh>
      <group ref={ref} position={[-0.6, 1.35, 0]}>
        <mesh castShadow position={[0.55, 0, 0]}><boxGeometry args={[1.4, 0.1, 0.32]} /><meshStandardMaterial color="#f7f7f7" /></mesh>
      </group>
    </group>
  )
}

function Lcd({ lines }: { lines?: [string, string] }) {
  const l1 = (lines?.[0] ?? '').padEnd(16).slice(0, 16)
  const l2 = (lines?.[1] ?? '').padEnd(16).slice(0, 16)
  const tex = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 640; c.height = 160
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
    return { c, t }
  }, [])
  useMemo(() => {
    const g = tex.c.getContext('2d')!
    g.fillStyle = '#7fd14a'; g.fillRect(0, 0, 640, 160)
    for (let r = 0; r < 2; r++) for (let i = 0; i < 16; i++) { g.fillStyle = 'rgba(40,90,20,0.12)'; g.fillRect(12 + i * 39.1, 14 + r * 72, 35, 62) }
    g.fillStyle = '#163a0c'; g.font = `600 52px "Courier New", monospace`; g.textBaseline = 'top'
    ;[l1, l2].forEach((l, r) => { for (let i = 0; i < 16; i++) g.fillText(l[i], 16 + i * 39.1, 18 + r * 72) })
    tex.t.needsUpdate = true
  }, [l1, l2, tex])
  return (
    <group>
      <mesh castShadow position={[0, 0.45, 0]}><boxGeometry args={[7.2, 0.9, 2.6]} /><meshStandardMaterial color="#1c1c1c" /></mesh>
      <mesh position={[0, 0.91, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[6.4, 1.6]} /><meshStandardMaterial map={tex.t} emissive="#7fd14a" emissiveIntensity={0.25} /></mesh>
    </group>
  )
}

const KEYS = ['1', '2', '3', 'A', '4', '5', '6', 'B', '7', '8', '9', 'C', '*', '0', '#', 'D']
function Keypad({ pressed }: { pressed: string }) {
  const tex = useMemo(() => canvasTexture('keypad', 512, 512, (g) => {
    g.fillStyle = '#f2efe8'; g.fillRect(0, 0, 512, 512)
    g.font = `700 64px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'
    KEYS.forEach((k, i) => {
      const x = 64 + (i % 4) * 128, y = 64 + Math.floor(i / 4) * 128
      g.fillStyle = /[A-D]/.test(k) ? '#e8622a' : '#2b6cb0'; g.beginPath(); g.roundRect(x - 50, y - 50, 100, 100, 18); g.fill()
      g.fillStyle = '#fff'; g.fillText(k, x, y + 2)
    })
  }), [])
  const idx = KEYS.indexOf(pressed)
  return (
    <group>
      <mesh castShadow position={[0, 0.05, -0.4]}><boxGeometry args={[3.8, 0.1, 3.8]} /><meshStandardMaterial color="#ddd" /></mesh>
      <mesh position={[0, 0.101, -0.4]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[3.8, 3.8]} /><meshStandardMaterial map={tex} /></mesh>
      {idx >= 0 && <mesh position={[-1.425 + (idx % 4) * 0.95, 0.12, -0.4 - 1.425 + Math.floor(idx / 4) * 0.95]}><boxGeometry args={[0.8, 0.02, 0.8]} /><meshBasicMaterial color="#16a34a" transparent opacity={0.6} /></mesh>}
    </group>
  )
}
