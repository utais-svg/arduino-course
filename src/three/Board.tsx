// บอร์ด ARDULAB UNO R3 (เทียบเท่า Arduino UNO) แบบ procedural — ชื่อรุ่นสมมติ ไม่มีโลโก้จริง
import { useMemo, useState } from 'react'
import { Html } from '@react-three/drei'
import type { ThreeEvent } from '@react-three/fiber'
import { BOARD_PINS, BOARD_SIZE, HEADER_H, PWM, UNUSABLE } from '../parts'
import { canvasTexture, FONT } from './textures'

const { w: BW, d: BD, t: BT } = BOARD_SIZE

function silkscreen() {
  const ppc = 200
  return canvasTexture('board-silk', BW * ppc, BD * ppc, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, w, h)
    grad.addColorStop(0, '#1d8790'); grad.addColorStop(1, '#156a72')
    g.fillStyle = grad; g.fillRect(0, 0, w, h)
    // ลายทองแดง
    g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 6
    for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(300 + i * 60, 260); g.lineTo(380 + i * 55, 560); g.lineTo(380 + i * 55, 760); g.stroke() }
    g.fillStyle = '#f4f1e8'; g.textAlign = 'center'; g.textBaseline = 'middle'
    const px = (x: number) => (x + BW / 2) * ppc
    const pz = (z: number) => (z + BD / 2) * ppc
    for (const p of BOARD_PINS) {
      const top = p.z < 0
      g.save()
      g.translate(px(p.x), pz(p.z) + (top ? 150 : -150))
      g.rotate(-Math.PI / 2)
      g.font = `700 ${p.label.length > 3 ? 26 : 34}px ${FONT}`
      const lab = (PWM.has(p.id) ? '~' : '') + (p.id === 'D1' ? 'TX→1' : p.id === 'D0' ? 'RX←0' : p.label)
      g.fillText(lab, 0, 0)
      g.restore()
    }
    g.font = `600 30px ${FONT}`
    g.fillText('DIGITAL (PWM ~)', px(1.0), pz(-BD / 2) + 300)
    g.fillText('POWER', px(-0.3), pz(BD / 2) - 300)
    g.fillText('ANALOG IN', px(2.4), pz(BD / 2) - 300)
    g.font = `800 64px ${FONT}`
    g.fillText('ARDULAB', px(0.9), pz(-0.35))
    g.font = `700 44px ${FONT}`
    g.fillText('UNO R3 · LEARNING BOARD', px(0.9), pz(0.15))
    g.font = `600 28px ${FONT}`
    g.fillText('L', px(-1.25), pz(-1.6)); g.fillText('TX', px(-1.25), pz(-1.28)); g.fillText('RX', px(-1.25), pz(-0.98))
    g.fillText('ON', px(2.95), pz(-1.25)); g.fillText('RESET', px(-2.6), pz(-1.6)); g.fillText('ICSP', px(3.05), pz(-0.15))
  })
}

export interface BoardProps {
  explode?: number
  selectedPin?: string | null
  hintPins?: string[]
  usedPins?: string[]
  pinsActive?: boolean
  onPin?: (id: string) => void
  onPart?: (id: string) => void
  partHighlight?: string[]
  ledL?: number
  txrx?: boolean
}

const ANCHOR: Record<string, [number, number, number]> = {
  usb: [-2.9, 1.5, -1.25], jack: [-2.9, 1.4, 1.75], mcu: [1.2, 0.8, 0.95], reset: [-2.6, 0.7, -2.0], usbchip: [-1.5, 0.6, -0.65],
  crystal: [-0.4, 0.6, 0.05], regulator: [-2.0, 0.6, 1.95], led_l: [-0.9, 0.5, -1.6], txrx: [-0.9, 0.5, -1.13],
  hdr_d: [1.6, 1.4, -2.37], hdr_p: [-0.5, 1.4, 2.37], hdr_a: [2.4, 1.4, 2.37],
}
function Clickable({ id, onPart, hl, children, lift = 0, explode = 0 }: { id: string; onPart?: (id: string) => void; hl?: boolean; children: React.ReactNode; lift?: number; explode?: number }) {
  const [hover, setHover] = useState(false)
  return (
    <group
      position={[0, lift * explode, 0]}
      onPointerOver={onPart ? (e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer' } : undefined}
      onPointerOut={onPart ? () => { setHover(false); document.body.style.cursor = '' } : undefined}
      onClick={onPart ? (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onPart(id) } : undefined}
    >
      {children}
      {(hover || hl) && onPart && (
        <mesh position={ANCHOR[id] ?? [0, 1, 0]}>
          <sphereGeometry args={[0.14, 16, 16]} />
          <meshBasicMaterial color={hl ? '#16a34a' : '#e8622a'} />
        </mesh>
      )}
    </group>
  )
}

export function Board({ explode = 0, selectedPin, hintPins = [], usedPins = [], pinsActive, onPin, onPart, partHighlight = [], ledL = 0, txrx }: BoardProps) {
  const tex = useMemo(() => silkscreen(), [])
  const [hover, setHover] = useState<string | null>(null)
  const hl = (id: string) => partHighlight.includes(id)
  const dark = '#1f1d1b'
  const metal = { color: '#c9ccd1', metalness: 0.85, roughness: 0.3 }
  const top = BT / 2
  return (
    <group>
      {/* PCB */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[BW, BT, BD]} />
        <meshStandardMaterial attach="material-0" color="#13626a" />
        <meshStandardMaterial attach="material-1" color="#13626a" />
        <meshStandardMaterial attach="material-2" map={tex} roughness={0.55} />
        <meshStandardMaterial attach="material-3" color="#0e4d53" />
        <meshStandardMaterial attach="material-4" color="#13626a" />
        <meshStandardMaterial attach="material-5" color="#13626a" />
      </mesh>
      {/* รูยึดน็อต */}
      {[[-2.0, -2.15], [2.9, -2.15], [-2.2, 2.25], [3.05, 1.2]].map(([x, z], i) => (
        <mesh key={i} position={[x, top + 0.001, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.13, 0.2, 24]} />
          <meshStandardMaterial color="#d8c48a" metalness={0.7} roughness={0.35} />
        </mesh>
      ))}
      <Clickable id="usb" onPart={onPart} hl={hl('usb')} lift={0.9} explode={explode}>
        <mesh castShadow position={[-BW / 2 + 0.55, top + 0.55, -1.25]}>
          <boxGeometry args={[1.6, 1.1, 1.2]} />
          <meshStandardMaterial {...metal} />
        </mesh>
        <mesh position={[-BW / 2 - 0.26, top + 0.55, -1.25]}>
          <boxGeometry args={[0.02, 0.75, 0.85]} />
          <meshStandardMaterial color="#222" />
        </mesh>
      </Clickable>
      <Clickable id="jack" onPart={onPart} hl={hl('jack')} lift={0.9} explode={explode}>
        <mesh castShadow position={[-BW / 2 + 0.5, top + 0.55, 1.75]}>
          <boxGeometry args={[1.4, 1.1, 0.9]} />
          <meshStandardMaterial color={dark} roughness={0.6} />
        </mesh>
        <mesh position={[-BW / 2 - 0.21, top + 0.6, 1.75]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.28, 0.28, 0.03, 20]} />
          <meshStandardMaterial color="#555" />
        </mesh>
      </Clickable>
      <Clickable id="mcu" onPart={onPart} hl={hl('mcu')} lift={1.2} explode={explode}>
        <mesh castShadow position={[1.2, top + 0.22, 0.95]}>
          <boxGeometry args={[3.55, 0.35, 0.75]} />
          <meshStandardMaterial color="#25221f" roughness={0.5} />
        </mesh>
        {Array.from({ length: 14 }).map((_, i) => (
          <group key={i}>
            <mesh position={[1.2 - 1.65 + i * 0.254, top + 0.12, 0.95 - 0.43]}><boxGeometry args={[0.07, 0.24, 0.08]} /><meshStandardMaterial {...metal} /></mesh>
            <mesh position={[1.2 - 1.65 + i * 0.254, top + 0.12, 0.95 + 0.43]}><boxGeometry args={[0.07, 0.24, 0.08]} /><meshStandardMaterial {...metal} /></mesh>
          </group>
        ))}
        <mesh position={[-0.47, top + 0.401, 0.95]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.1, 16]} /><meshStandardMaterial color="#3a3632" /></mesh>
      </Clickable>
      <Clickable id="reset" onPart={onPart} hl={hl('reset')} lift={0.8} explode={explode}>
        <mesh castShadow position={[-2.6, top + 0.12, -2.0]}><boxGeometry args={[0.6, 0.22, 0.6]} /><meshStandardMaterial {...metal} /></mesh>
        <mesh position={[-2.6, top + 0.27, -2.0]}><cylinderGeometry args={[0.17, 0.17, 0.12, 20]} /><meshStandardMaterial color="#b02a2a" /></mesh>
      </Clickable>
      <Clickable id="usbchip" onPart={onPart} hl={hl('usbchip')} lift={0.7} explode={explode}>
        <mesh castShadow position={[-1.5, top + 0.06, -0.65]} rotation={[0, Math.PI / 4, 0]}><boxGeometry args={[0.6, 0.12, 0.6]} /><meshStandardMaterial color="#26231f" /></mesh>
      </Clickable>
      <Clickable id="crystal" onPart={onPart} hl={hl('crystal')} lift={0.7} explode={explode}>
        <mesh castShadow position={[-0.4, top + 0.12, 0.05]}><boxGeometry args={[0.75, 0.25, 0.3]} /><meshStandardMaterial {...metal} /></mesh>
      </Clickable>
      <Clickable id="regulator" onPart={onPart} hl={hl('regulator')} lift={0.7} explode={explode}>
        <mesh castShadow position={[-2.0, top + 0.12, 1.95]}><boxGeometry args={[0.65, 0.24, 0.6]} /><meshStandardMaterial color="#26231f" /></mesh>
        <mesh position={[-2.0, top + 0.03, 1.55]}><boxGeometry args={[0.65, 0.05, 0.3]} /><meshStandardMaterial {...metal} /></mesh>
      </Clickable>
      <Clickable id="led_l" onPart={onPart} hl={hl('led_l')} lift={0.6} explode={explode}>
        <mesh position={[-0.9, top + 0.05, -1.6]}><boxGeometry args={[0.2, 0.1, 0.14]} /><meshStandardMaterial color="#ffb347" emissive="#ff8a00" emissiveIntensity={ledL * 3} /></mesh>
      </Clickable>
      <Clickable id="txrx" onPart={onPart} hl={hl('txrx')} lift={0.6} explode={explode}>
        <mesh position={[-0.9, top + 0.05, -1.28]}><boxGeometry args={[0.2, 0.1, 0.14]} /><meshStandardMaterial color="#ffd27a" emissive="#ffae00" emissiveIntensity={txrx ? 2.5 : 0} /></mesh>
        <mesh position={[-0.9, top + 0.05, -0.98]}><boxGeometry args={[0.2, 0.1, 0.14]} /><meshStandardMaterial color="#ffd27a" emissive="#ffae00" emissiveIntensity={txrx ? 2.5 : 0} /></mesh>
      </Clickable>
      <mesh position={[2.55, top + 0.05, -1.25]}><boxGeometry args={[0.2, 0.1, 0.14]} /><meshStandardMaterial color="#9be59b" emissive="#22c55e" emissiveIntensity={1.6} /></mesh>
      {/* ICSP */}
      {[0, 1, 2].map(i => [0, 1].map(j => (
        <mesh key={`${i}${j}`} position={[2.9 + j * 0.254, top + 0.3, 0.3 + i * 0.254]}><boxGeometry args={[0.06, 0.6, 0.06]} /><meshStandardMaterial color="#d4b24c" metalness={0.8} roughness={0.3} /></mesh>
      )))}
      {/* แถวขา (female header) */}
      <Clickable id="hdr_d" onPart={onPart} hl={hl('hdr_d')} lift={0.5} explode={explode}>
        <Headers pins={BOARD_PINS.filter(p => p.z < 0)} />
      </Clickable>
      <Clickable id="hdr_p" onPart={onPart} hl={hl('hdr_p')} lift={0.5} explode={explode}>
        <Headers pins={BOARD_PINS.filter(p => p.z > 0 && !p.id.startsWith('A'))} />
      </Clickable>
      <Clickable id="hdr_a" onPart={onPart} hl={hl('hdr_a')} lift={0.5} explode={explode}>
        <Headers pins={BOARD_PINS.filter(p => p.id.startsWith('A'))} />
      </Clickable>
      {/* จุดคลิกขาสำหรับต่อสาย */}
      {pinsActive && BOARD_PINS.filter(p => !UNUSABLE.has(p.id)).map(p => {
        const sel = selectedPin === 'board:' + p.id
        const hint = hintPins.includes(p.id)
        const used = usedPins.includes(p.id)
        const hov = hover === p.id
        return (
          <group key={p.id} position={[p.x, top + HEADER_H + 0.02, p.z]}>
            <mesh
              onPointerOver={(e) => { e.stopPropagation(); setHover(p.id); document.body.style.cursor = 'pointer' }}
              onPointerOut={() => { setHover(h => (h === p.id ? null : h)); document.body.style.cursor = '' }}
              onPointerDown={(e) => { e.stopPropagation(); onPin?.(p.id) }}
            >
              <boxGeometry args={[0.24, 0.12, 0.34]} />
              <meshBasicMaterial transparent opacity={sel || hint || hov ? 0.85 : used ? 0.5 : 0} color={sel ? '#e8622a' : hint ? '#16a34a' : used ? '#7a6a5c' : '#f59e0b'} depthWrite={false} />
            </mesh>
            {(hov || sel || hint) && (
              <Html center position={[0, 0.45, 0]} style={{ pointerEvents: 'none' }} zIndexRange={[20, 0]}>
                <div className={'pin-tag' + (hint ? ' hint' : '')}>{p.label === 'GND' ? 'GND' : p.id.replace('3V3', '3.3V')}</div>
              </Html>
            )}
          </group>
        )
      })}
    </group>
  )
}

function Headers({ pins }: { pins: { id: string; x: number; z: number }[] }) {
  const xs = pins.map(p => p.x)
  const min = Math.min(...xs), max = Math.max(...xs)
  const z = pins[0].z
  const top = BOARD_SIZE.t / 2
  return (
    <group>
      <mesh castShadow position={[(min + max) / 2, top + HEADER_H / 2, z]}>
        <boxGeometry args={[max - min + 0.254, HEADER_H, 0.254]} />
        <meshStandardMaterial color="#1c1a18" roughness={0.7} />
      </mesh>
      {pins.map(p => (
        <mesh key={p.id} position={[p.x, top + HEADER_H + 0.001, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.1, 0.1]} />
          <meshBasicMaterial color="#000" />
        </mesh>
      ))}
    </group>
  )
}
