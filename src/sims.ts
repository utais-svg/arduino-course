// โปรแกรมจำลองการทำงานของโค้ดตัวอย่างแต่ละหน่วย (ไม่ได้คอมไพล์จริง — เลียนแบบพฤติกรรมของโค้ดในบทเรียน)
import type { UIKey } from './i18n'

export interface SimOut {
  led: Record<string, number>
  servo: Record<string, number>
  lcd: Record<string, [string, string]>
  relay: Record<string, boolean>
  buzz: Record<string, number>
  pressed: Record<string, boolean>
  knob: Record<string, number>
  ledL: number
  serial: string[]
  phone?: string[]
}
export type SimInput =
  | { id: string; type: 'button'; label: UIKey; part: string }
  | { id: string; type: 'slider'; label: UIKey; min: number; max: number; step?: number; init: number; part?: string; unit?: string }
  | { id: string; type: 'pulse'; label: UIKey; options?: string[] }
  | { id: string; type: 'keypad'; label: UIKey }
  | { id: string; type: 'phone'; label: UIKey; keys: string[] }
export interface SimIn { values: Record<string, number>; events: { id: string; value: string }[] }
export interface Runtime { out: SimOut; step(dtMs: number, inp: SimIn): void; serialIn?(text: string): void; serialEcho?: boolean }
export interface SimDef { inputs: SimInput[]; serial: boolean; fast?: boolean; create(): Runtime }

const blank = (): SimOut => ({ led: {}, servo: {}, lcd: {}, relay: {}, buzz: {}, pressed: {}, knob: {}, ledL: 0, serial: [] })
const map = (x: number, a: number, b: number, c: number, d: number) => Math.round(((x - a) * (d - c)) / (b - a) + c)
const hex = (s: string) => s

function log(o: SimOut, line: string) {
  o.serial.push(line)
  if (o.serial.length > 60) o.serial.splice(0, o.serial.length - 60)
}

/** จับเวลาแบบ millis() */
function every(ms: number) {
  let acc = 0
  return (dt: number) => { acc += dt; if (acc >= ms) { acc -= ms; if (acc > ms) acc = 0; return true } return false }
}

const UID: Record<string, string> = { A: 'A3 1F 5C 2B', B: '7E 44 90 11', C: '5D 0A E2 93' }

export const SIMS: Record<string, SimDef> = {
  blink: {
    inputs: [], serial: false,
    create() {
      const o = blank(); let t = 0
      return { out: o, step(dt) { t += dt; const on = Math.floor(t / 1000) % 2 === 0 ? 1 : 0; o.led.led1 = on; o.ledL = on } }
    },
  },
  chase: {
    inputs: [], serial: false,
    create() {
      const o = blank(); const seq = [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1]; let t = 0
      return { out: o, step(dt) { t += dt; const i = seq[Math.floor(t / 100) % seq.length]; for (let k = 0; k < 8; k++) o.led['led' + (k + 1)] = k === i ? 1 : 0 } }
    },
  },
  button_toggle: {
    inputs: [{ id: 'btn', type: 'button', label: 'sPress', part: 'btn' }], serial: false,
    create() {
      const o = blank(); let last = false, on = false
      return { out: o, step(_dt, inp) { const p = !!inp.values.btn; o.pressed.btn = p; if (p && !last) on = !on; last = p; o.led.led1 = on ? 1 : 0; o.ledL = o.led.led1 } }
    },
  },
  night_light: {
    inputs: [{ id: 'light', type: 'slider', label: 'sLight', min: 0, max: 1023, init: 700, part: 'ldr' }], serial: true,
    create() {
      const o = blank(); const tick = every(200)
      return { out: o, step(dt, inp) { const v = inp.values.light; o.led.led1 = v < 300 ? 1 : 0; o.ledL = o.led.led1; if (tick(dt)) log(o, String(v)) } }
    },
  },
  pwm_dim: {
    inputs: [{ id: 'vr', type: 'slider', label: 'sKnob', min: 0, max: 1023, init: 512, part: 'vr' }], serial: true,
    create() {
      const o = blank(); const tick = every(300)
      return { out: o, step(dt, inp) { const v = inp.values.vr; const b = map(v, 0, 1023, 0, 255); o.knob.vr = v / 1023; o.led.led1 = b / 255; if (tick(dt)) log(o, String(b)) } }
    },
  },
  serial_led: {
    inputs: [], serial: true,
    create() {
      const o = blank(); log(o, 'Type 1 = ON, 0 = OFF')
      return {
        out: o, serialEcho: false, step() { o.ledL = o.led.led1 ?? 0 },
        serialIn(text) { for (const c of text) { if (c === '1') { o.led.led1 = 1; log(o, 'LED ON') } else if (c === '0') { o.led.led1 = 0; log(o, 'LED OFF') } } },
      }
    },
  },
  doorbell: {
    inputs: [{ id: 'btn', type: 'button', label: 'sPress', part: 'btn' }], serial: false,
    create() {
      const o = blank(); let ring = -1
      return {
        out: o, step(dt, inp) {
          const p = !!inp.values.btn; o.pressed.btn = p
          if (p && ring < 0) ring = 0
          if (ring >= 0) {
            ring += dt
            const n = Math.floor(ring / 5) // 61 ขั้นขึ้น + 61 ขั้นลง ขั้นละ 5 ms
            if (n < 61) o.buzz.bz = 400 + n * 10
            else if (n < 122) o.buzz.bz = 1000 - (n - 61) * 10
            else { o.buzz.bz = 0; ring = p ? 0 : -1 }
          } else o.buzz.bz = 0
        },
      }
    },
  },
  servo_knob: {
    inputs: [{ id: 'vr', type: 'slider', label: 'sKnob', min: 0, max: 1023, init: 512, part: 'vr' }], serial: true,
    create() {
      const o = blank(); const tick = every(300)
      return { out: o, step(dt, inp) { const a = map(inp.values.vr, 0, 1023, 0, 180); o.knob.vr = inp.values.vr / 1023; o.servo.sv = a; if (tick(dt)) log(o, String(a)) } }
    },
  },
  distance: {
    inputs: [{ id: 'cm', type: 'slider', label: 'sDistance', min: 2, max: 200, init: 60, unit: 'cm' }], serial: true,
    create() {
      const o = blank(); let wait = 0, beep = 0; const tick = every(300)
      return {
        out: o, step(dt, inp) {
          const d = inp.values.cm
          o.led.led1 = d < 10 ? 1 : 0
          if (tick(dt)) log(o, `Distance: ${d.toFixed(1)} cm`)
          if (d < 10) { o.buzz.bz = 1000; return }
          if (d < 30) {
            wait -= dt
            if (wait <= 0) { beep = 100; wait = 100 + d * 10 }
          } else wait = 0
          beep -= dt
          o.buzz.bz = beep > 0 ? 1000 : 0
        },
      }
    },
  },
  dht_alarm: {
    inputs: [
      { id: 't', type: 'slider', label: 'sTemp', min: 0, max: 50, step: 0.5, init: 28, unit: '°C' },
      { id: 'h', type: 'slider', label: 'sHumi', min: 20, max: 90, init: 65, unit: '%' },
    ], serial: true,
    create() {
      const o = blank(); let acc = 2000, t = 28
      return {
        out: o, step(dt, inp) {
          acc += dt
          if (acc >= 2000) { acc = 0; t = inp.values.t; log(o, `Temp: ${t.toFixed(2)} C  Humidity: ${inp.values.h.toFixed(2)} %`) }
          o.led.led1 = t > 30 ? 1 : 0; o.ledL = o.led.led1
        },
      }
    },
  },
  lcd_hello: {
    inputs: [], serial: false,
    create() { const o = blank(); o.lcd.lcd = ['Hello Arduino', 'ARDUINO LAB']; return { out: o, step() {} } },
  },
  relay_toggle: {
    inputs: [{ id: 'btn', type: 'button', label: 'sPress', part: 'btn' }], serial: true,
    create() {
      const o = blank(); let last = false, on = false
      return { out: o, step(_dt, inp) { const p = !!inp.values.btn; o.pressed.btn = p; if (p && !last) { on = !on; log(o, on ? 'Relay ON' : 'Relay OFF') } last = p; o.relay.rl = on } }
    },
  },
  weather_station: {
    inputs: [
      { id: 't', type: 'slider', label: 'sTemp', min: 0, max: 50, step: 0.5, init: 30, unit: '°C' },
      { id: 'h', type: 'slider', label: 'sHumi', min: 20, max: 90, init: 60, unit: '%' },
      { id: 'cm', type: 'slider', label: 'sDistance', min: 2, max: 200, init: 80, unit: 'cm' },
    ], serial: false,
    create() {
      const o = blank(); let td = 2000, tt = 0, hh = 0; o.lcd.lcd = ['Weather Station', '']
      let boot = 1000
      return {
        out: o, step(dt, inp) {
          if (boot > 0) { boot -= dt; return }
          td += dt
          if (td >= 2000) { td = 0; tt = inp.values.t; hh = inp.values.h }
          const d = inp.values.cm
          o.lcd.lcd = [`T:${tt.toFixed(1)}C H:${hh.toFixed(0)}%`, `Dist:${d.toFixed(0)} cm`]
          const alarm = d < 20 || tt > 35
          o.led.g = alarm ? 0 : 1; o.led.r = alarm ? 1 : 0; o.buzz.bz = alarm ? 1000 : 0
        },
      }
    },
  },
  rfid_read: {
    inputs: [{ id: 'card', type: 'pulse', label: 'sCard', options: ['A', 'B', 'C'] }], serial: true,
    create() {
      const o = blank(); let tap = 0; log(o, 'Tap a card...')
      return {
        out: o, step(dt, inp) {
          for (const e of inp.events) if (e.id === 'card') { tap = 900; log(o, 'UID: ' + hex(UID[e.value])) }
          tap -= dt; o.knob.rf = tap > 0 ? 1 : 0
        },
      }
    },
  },
  rfid_access: {
    inputs: [{ id: 'card', type: 'pulse', label: 'sCard', options: ['A', 'B', 'C'] }], serial: true,
    create() {
      const o = blank(); let busy = 0, tone = 0, room = false, door = 0, ok = 0, no = 0
      log(o, 'System ready'); o.servo.sv = 0
      return {
        out: o, step(dt, inp) {
          for (const e of inp.events) if (e.id === 'card' && busy <= 0) {
            const uid = UID[e.value]
            log(o, 'UID: ' + uid)
            if (e.value === 'A' || e.value === 'B') {
              log(o, 'Access granted'); room = !room; ok = 3000; tone = 150; o.buzz.bz = 1500; door = 3000; busy = 3000
            } else { log(o, 'Access denied'); no = 1000; tone = 800; o.buzz.bz = 400; busy = 1000 }
          }
          busy -= dt; tone -= dt; door -= dt; ok -= dt; no -= dt
          if (tone <= 0) o.buzz.bz = 0
          o.servo.sv = door > 0 ? 90 : 0
          o.led.room = room ? 1 : 0; o.led.ok = ok > 0 ? 1 : 0; o.led.no = no > 0 ? 1 : 0
          o.knob.rf = busy > 0 ? 1 : 0
        },
      }
    },
  },
  auto_light: {
    inputs: [
      { id: 'light', type: 'slider', label: 'sLight', min: 0, max: 1023, init: 150, part: 'ldr' },
      { id: 'motion', type: 'pulse', label: 'sMotion' },
    ], serial: true, fast: true,
    create() {
      const o = blank(); let warm = 30000, on = false, last = 0, now = 0, pir = 0
      log(o, 'Warming up PIR (30 s)...')
      return {
        out: o, step(dt, inp) {
          now += dt
          if (warm > 0) { warm -= dt; if (warm <= 0) log(o, 'Ready'); return }
          for (const e of inp.events) if (e.id === 'motion') pir = 2500
          pir -= dt; o.knob.pir = pir > 0 ? 1 : 0
          const motion = pir > 0, dark = inp.values.light < 300
          if (motion && dark) { last = now; if (!on) { on = true; log(o, 'Light ON') } }
          if (on && now - last >= 30000) { on = false; log(o, 'Light OFF') }
          o.relay.rl = on
        },
      }
    },
  },
  people_counter: {
    inputs: [{ id: 'walk', type: 'pulse', label: 'sWalkIn', options: ['in', 'out'] }], serial: false,
    create() {
      const o = blank(); let count = 0, state = 0, anim: { a: boolean; b: boolean }[] = [], at = 0, beep = 0
      const MAX = 10
      return {
        out: o, step(dt, inp) {
          for (const e of inp.events) if (e.id === 'walk' && anim.length === 0) {
            anim = e.value === 'in'
              ? [{ a: true, b: false }, { a: true, b: true }, { a: false, b: true }, { a: false, b: false }]
              : [{ a: false, b: true }, { a: true, b: true }, { a: true, b: false }, { a: false, b: false }]
            at = 0
          }
          let a = false, b = false
          if (anim.length) { at += dt; const i = Math.floor(at / 350); if (i >= anim.length) anim = []; else ({ a, b } = anim[i]) }
          o.knob.ira = a ? 1 : 0; o.knob.irb = b ? 1 : 0
          if (state === 0) { if (a) state = 1; else if (b) state = 2 }
          else if (state === 1 && b) { count++; state = 3; if (count >= MAX) beep = 200 }
          else if (state === 2 && a) { if (count > 0) count--; state = 3 }
          else if (state === 3 && !a && !b) state = 0
          beep -= dt; o.buzz.bz = beep > 0 ? 1200 : 0
          o.lcd.lcd = [`In room: ${count}`, count >= MAX ? 'FULL!' : 'Welcome']
        },
      }
    },
  },
  keypad_lock: {
    inputs: [{ id: 'key', type: 'keypad', label: 'sNote' }], serial: false, fast: true,
    create() {
      const o = blank(); let input = '', wrong = 0, wait = 0, beep = 0, after: (() => void) | null = null, keyShow = 0
      o.servo.sv = 0
      const show = () => { o.lcd.lcd = ['Enter code:', '*'.repeat(input.length)] }
      show()
      return {
        out: o, step(dt, inp) {
          beep -= dt; o.buzz.bz = beep > 0 ? (o.buzz.bz || 2000) : 0
          keyShow -= dt; if (keyShow <= 0) o.lcd._key = ['', '']
          if (wait > 0) { wait -= dt; if (wait <= 0 && after) { const f = after; after = null; f() } return }
          for (const e of inp.events) if (e.id === 'key') {
            o.lcd._key = [e.value, '']; keyShow = 200
            beep = 30; o.buzz.bz = 2000
            if (e.value === '*') { input = ''; show() }
            else if (e.value === '#') {
              if (input === '1234') {
                o.lcd.lcd = ['Unlocked', '']; o.servo.sv = 90; wrong = 0; wait = 5000
                after = () => { o.servo.sv = 0; input = ''; show() }
              } else {
                wrong++; o.lcd.lcd = [`Wrong ${wrong}/3`, '']; beep = 500; o.buzz.bz = 300; wait = 1500
                after = () => {
                  if (wrong >= 3) {
                    o.lcd.lcd = ['LOCKED 30s', '']; beep = 3000; o.buzz.bz = 800; wait = 30000
                    after = () => { wrong = 0; input = ''; show() }
                  } else { input = ''; show() }
                }
              }
            } else if (input.length < 8) { input += e.value; show() }
          }
        },
      }
    },
  },
  smart_farm: {
    inputs: [{ id: 'soil', type: 'slider', label: 'sSoil', min: 300, max: 1023, init: 900 }], serial: true, fast: true,
    create() {
      const o = blank(); let raw = 900, lastIn = 900, pump = false, start = 0, now = 0; const tick = every(500)
      return {
        out: o, step(dt, inp) {
          now += dt
          if (inp.values.soil !== lastIn) { raw = inp.values.soil; lastIn = raw }
          raw += pump ? -dt * 0.03 : dt * 0.004
          raw = Math.max(300, Math.min(1023, raw)); o.knob.soilRaw = raw
          let pct = map(raw, 1000, 350, 0, 100); pct = Math.max(0, Math.min(100, pct))
          if (!pump && pct < 30) { pump = true; start = now }
          if (pump && (pct > 60 || now - start > 20000)) pump = false
          o.relay.rl = pump
          if (tick(dt)) log(o, `Soil: ${pct}%  Pump: ${pump ? 'ON' : 'OFF'}`)
        },
      }
    },
  },
  gas_alarm: {
    inputs: [{ id: 'gas', type: 'slider', label: 'sGas', min: 50, max: 900, init: 180 }], serial: true, fast: true,
    create() {
      const o = blank(); let pre = 60000, t = 0; const tick = every(500)
      log(o, 'Preheating 60 s...')
      return {
        out: o, step(dt, inp) {
          t += dt
          if (pre > 0) { pre -= dt; o.led.y = Math.floor(t / 1000) % 2; o.led.g = 0; o.led.r = 0; return }
          const g = inp.values.gas
          if (tick(dt)) log(o, 'Gas: ' + g)
          if (g >= 500) { o.led.g = 0; o.led.y = 0; o.led.r = Math.floor(t / 150) % 2; o.buzz.bz = o.led.r ? 2000 : 0 }
          else if (g >= 300) { o.led.g = 0; o.led.r = 0; o.led.y = 1; o.buzz.bz = t % 1100 < 100 ? 1000 : 0 }
          else { o.led.g = 1; o.led.y = 0; o.led.r = 0; o.buzz.bz = 0 }
        },
      }
    },
  },
  bluetooth: {
    inputs: [{ id: 'phone', type: 'phone', label: 'sPhone', keys: ['1', '0', 'A', 'B', 'S'] }], serial: true,
    create() {
      const o = blank(); o.phone = []; let led = false, fan = false
      log(o, 'Bluetooth ready')
      const status = () => `LED=${led ? 'ON' : 'OFF'} FAN=${fan ? 'ON' : 'OFF'}`
      return {
        out: o, step(_dt, inp) {
          for (const e of inp.events) if (e.id === 'phone') {
            const c = e.value
            log(o, 'Got: ' + c)
            if (c === '1') led = true; else if (c === '0') led = false; else if (c === 'A') fan = true; else if (c === 'B') fan = false; else if (c !== 'S') continue
            o.phone!.push('> ' + c, status())
            if (o.phone!.length > 12) o.phone!.splice(0, o.phone!.length - 12)
          }
          o.led.led1 = led ? 1 : 0; o.relay.rl = fan
        },
      }
    },
  },
}
