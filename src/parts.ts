// ข้อมูลขาและขนาดของบอร์ด/อุปกรณ์ (หน่วย: ซม. ในฉาก 3D)

export interface BoardPin { id: string; name: string; x: number; z: number; label: string }
// name = ชื่อขาเชิงตรรกะที่ใช้ตรวจวงจร (GND ทุกขาเป็น "GND", SDA = A4, SCL = A5)
const BW = 6.86, BD = 5.33
export const BOARD_SIZE = { w: BW, d: BD, t: 0.16 }
export const HEADER_H = 0.85

function row(names: string[], startMm: number, z: number): BoardPin[] {
  return names.map((n, i) => {
    const x = (startMm + i * 2.54) / 10 - BW / 2
    const logical = n.startsWith('GND') ? 'GND' : n === 'SDA' ? 'A4' : n === 'SCL' ? 'A5' : n
    const label = n.startsWith('GND') ? 'GND' : n.replace(/^D/, '')
    return { id: n, name: logical, x, z, label }
  })
}
export const BOARD_PINS: BoardPin[] = [
  ...row(['SCL', 'SDA', 'AREF', 'GND1', 'D13', 'D12', 'D11', 'D10', 'D9', 'D8'], 17.3, -BD / 2 + 0.3),
  ...row(['D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0'], 41.9, -BD / 2 + 0.3),
  ...row(['NC', 'IOREF', 'RESET', '3V3', '5V', 'GND2', 'GND3', 'VIN'], 27.9, BD / 2 - 0.3),
  ...row(['A0', 'A1', 'A2', 'A3', 'A4', 'A5'], 50.8, BD / 2 - 0.3),
]
export const PWM = new Set(['D3', 'D5', 'D6', 'D9', 'D10', 'D11'])
export const UNUSABLE = new Set(['NC', 'AREF', 'IOREF', 'RESET'])

/** ขาบนบอร์ดตรงกับขาที่ขั้นฝึกต้องการไหม */
export function boardPinMatches(pinId: string, wanted: string): boolean {
  const p = BOARD_PINS.find(b => b.id === pinId)
  return !!p && p.name === wanted
}
/** ขาที่ต่อได้หลายสาย (ไฟเลี้ยง) */
export function sharedPin(name: string) { return name === 'GND' || name === '5V' || name === '3V3' }

export interface PartDef { pins: string[]; w: number; d: number; pinColors?: string[] }
const P = 0.5 // ระยะห่างขาของโมดูล
export const PART_DEFS: Record<string, PartDef> = {
  led: { pins: ['+', '-'], w: 1.4, d: 1.4 },
  button: { pins: ['S', 'GND'], w: 1.6, d: 1.8 },
  button_pd: { pins: ['5V', 'OUT', 'GND'], w: 1.9, d: 1.8 },
  pot: { pins: ['L', 'SIG', 'R'], w: 1.9, d: 2.0 },
  ldr: { pins: ['VCC', 'AO', 'GND'], w: 1.9, d: 1.6 },
  buzzer: { pins: ['+', '-'], w: 1.6, d: 1.8 },
  servo: { pins: ['GND', 'VCC', 'SIG'], w: 3.0, d: 2.8, pinColors: ['#7a4a2a', '#d23b2b', '#f08a24'] },
  hcsr04: { pins: ['VCC', 'TRIG', 'ECHO', 'GND'], w: 4.5, d: 2.2 },
  dht11: { pins: ['VCC', 'DATA', 'GND'], w: 1.9, d: 2.6 },
  lcd: { pins: ['GND', 'VCC', 'SDA', 'SCL'], w: 8.0, d: 3.8 },
  relay: { pins: ['VCC', 'GND', 'IN'], w: 2.8, d: 4.2 },
  rc522: { pins: ['SDA', 'SCK', 'MOSI', 'MISO', 'IRQ', 'GND', 'RST', '3V3'], w: 4.6, d: 4.0 },
  pir: { pins: ['VCC', 'OUT', 'GND'], w: 3.2, d: 2.8 },
  ir: { pins: ['VCC', 'GND', 'OUT'], w: 1.9, d: 3.0 },
  keypad: { pins: ['R1', 'R2', 'R3', 'R4', 'C1', 'C2', 'C3', 'C4'], w: 4.6, d: 4.8 },
  soil: { pins: ['VCC', 'GND', 'AO'], w: 1.9, d: 4.6 },
  mq2: { pins: ['VCC', 'GND', 'DO', 'AO'], w: 2.4, d: 2.4 },
  hc05: { pins: ['VCC', 'GND', 'TXD', 'RXD'], w: 2.4, d: 3.8 },
}
export function partPinX(kind: string, i: number) {
  const n = PART_DEFS[kind].pins.length
  return (i - (n - 1) / 2) * P
}
export const PIN_TOP = 0.75

export interface Placed { id: string; kind: string; label: string; color?: string; x: number; z: number }
/** จัดวางอุปกรณ์เป็นแถวด้านหน้าบอร์ด (เรียงตามลำดับในข้อมูล ขึ้นแถวใหม่เมื่อกว้างเกิน) */
export function layoutParts(parts: { id: string; kind: string; label: string; color?: string }[], maxW = 13): Placed[] {
  const rows: { items: typeof parts; w: number; d: number }[] = [{ items: [], w: 0, d: 0 }]
  const gap = 0.6
  for (const p of parts) {
    const def = PART_DEFS[p.kind]
    let r = rows[rows.length - 1]
    const add = (r.items.length ? gap : 0) + def.w
    if (r.w + add > maxW && r.items.length) { r = { items: [], w: 0, d: 0 }; rows.push(r) }
    r.items.push(p); r.w += (r.items.length > 1 ? gap : 0) + def.w; r.d = Math.max(r.d, def.d)
  }
  const out: Placed[] = []
  let z = 0.5
  for (const r of rows) {
    let x = -r.w / 2
    for (const p of r.items) {
      const def = PART_DEFS[p.kind]
      out.push({ ...p, x: x + def.w / 2, z: z + r.d / 2 })
      x += def.w + gap
    }
    z += r.d + 0.9
  }
  return out
}
export const BOARD_POS: [number, number, number] = [0, 0, -3.4]
