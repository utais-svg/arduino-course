// แท็บ "ลงมือทำ": ต่อสายจากขาอุปกรณ์ไปขา Arduino → อัปโหลด → วงจรจำลองทำงาน
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Stage } from './three/Stage'
import { Board } from './three/Board'
import { PartModel } from './three/Parts'
import { BOARD_PINS, BOARD_POS, BOARD_SIZE, boardPinMatches, HEADER_H, layoutParts, PART_DEFS, partPinX, PIN_TOP, sharedPin, type Placed } from './parts'
import type { LessonModel, LessonText, Step } from './content'
import { SIMS, type Runtime, type SimIn, type SimOut } from './sims'
import { t, type Lang } from './i18n'
import { sayOnce } from './speech'
import { IconSpeaker } from './icons'

// ตอนจับภาพประกอบ (DEV, ?capture) ไม่ต้องเผื่อที่ให้การ์ดขั้นตอน
const CAM_X = import.meta.env.DEV && new URLSearchParams(location.search).has('capture') ? 0 : 2.4

interface Wire { from: string; to: string; color: string; bad?: boolean }
const PALETTE = ['#f5c518', '#f08a24', '#2f80ed', '#22a35a', '#8e5bd6', '#f4f1e8', '#00a6a6']

function partPinWorld(parts: Placed[], key: string): THREE.Vector3 | null {
  const [pid, pin] = key.split(/\.(.+)/)
  const p = parts.find(x => x.id === pid); if (!p) return null
  const def = PART_DEFS[p.kind]; const i = def.pins.indexOf(pin); if (i < 0) return null
  return new THREE.Vector3(p.x + partPinX(p.kind, i), PIN_TOP, p.z - def.d / 2 + 0.25)
}
function boardPinWorld(id: string): THREE.Vector3 | null {
  const b = BOARD_PINS.find(x => x.id === id); if (!b) return null
  return new THREE.Vector3(BOARD_POS[0] + b.x, BOARD_SIZE.t / 2 + HEADER_H, BOARD_POS[2] + b.z)
}

function WireMesh({ a, b, color, bad }: { a: THREE.Vector3; b: THREE.Vector3; color: string; bad?: boolean }) {
  const geo = useMemo(() => {
    const mid = a.clone().lerp(b, 0.5)
    mid.y = Math.max(a.y, b.y) + 1.2 + a.distanceTo(b) * 0.12
    const curve = new THREE.CatmullRomCurve3([a, a.clone().add(new THREE.Vector3(0, 0.6, 0)), mid, b.clone().add(new THREE.Vector3(0, 0.6, 0)), b])
    return new THREE.TubeGeometry(curve, 64, 0.06, 8, false)
  }, [a, b])
  useEffect(() => () => geo.dispose(), [geo])
  return (
    <group>
      <mesh geometry={geo} castShadow><meshStandardMaterial color={bad ? '#dc2626' : color} roughness={0.45} emissive={bad ? '#dc2626' : '#000'} emissiveIntensity={bad ? 0.6 : 0} /></mesh>
      {[a, b].map((p, i) => <mesh key={i} position={p}><cylinderGeometry args={[0.09, 0.09, 0.3, 10]} /><meshStandardMaterial color="#222" /></mesh>)}
    </group>
  )
}

/** ขับโปรแกรมจำลองด้วย useFrame */
function SimDriver({ rt, inputs, speed, onTick }: { rt: Runtime | null; inputs: React.MutableRefObject<SimIn>; speed: number; onTick: () => void }) {
  const acc = useRef(0)
  useFrame((_, delta) => {
    if (!rt) return
    const dt = Math.min(delta, 0.1) * 1000 * speed
    // แบ่งเป็นช่วงย่อยเพื่อจับเวลาได้ละเอียด
    const n = Math.max(1, Math.ceil(dt / 10))
    for (let i = 0; i < n; i++) {
      rt.step(dt / n, inputs.current)
      inputs.current.events = []
    }
    acc.current += delta
    if (acc.current > 0.06) { acc.current = 0; onTick() }
  })
  return null
}

/** เสียง Buzzer ด้วย WebAudio */
function useBuzzer(freq: number, muted: boolean) {
  const ctx = useRef<AudioContext | null>(null)
  const osc = useRef<OscillatorNode | null>(null)
  const gain = useRef<GainNode | null>(null)
  useEffect(() => {
    if (freq > 0 && !muted) {
      if (!ctx.current) ctx.current = new AudioContext()
      if (!osc.current) {
        osc.current = ctx.current.createOscillator(); gain.current = ctx.current.createGain()
        osc.current.type = 'square'; gain.current.gain.value = 0.04
        osc.current.connect(gain.current).connect(ctx.current.destination); osc.current.start()
      }
      osc.current.frequency.setValueAtTime(freq, ctx.current.currentTime)
    } else if (osc.current) {
      osc.current.stop(); osc.current.disconnect(); osc.current = null
    }
  }, [freq, muted])
  useEffect(() => () => { osc.current?.stop(); void ctx.current?.close() }, [])
}

export interface PracticeProps { lesson: LessonText; model: LessonModel; lang: Lang; lite: boolean; onDone: () => void; autoplay?: boolean }

export function Practice(props: PracticeProps) {
  if (props.model.mode === 'choose') return <ChoosePractice {...props} />
  if (props.model.mode === 'click') return <ClickPractice {...props} />
  return <WirePractice {...props} />
}

function StepList({ prompts, done, current, lang }: { prompts: string[]; done: boolean[]; current: number; lang: Lang }) {
  const ref = useRef<HTMLOListElement>(null)
  useEffect(() => { ref.current?.querySelector('.cur')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [current])
  return (
    <ol className="step-list" ref={ref}>
      {prompts.map((p, i) => (
        <li key={i} className={(done[i] ? 'ok' : '') + (i === current ? ' cur' : '')}>
          <span className="n">{done[i] ? '✓' : i + 1}</span>
          <span className="txt">{p}</span>
          {i === current && <button className="say" title={t(lang, 'readAloud')} onClick={() => sayOnce(p, lang)}><IconSpeaker size={16} /></button>}
        </li>
      ))}
    </ol>
  )
}

function WirePractice({ lesson, model, lang, lite, onDone, autoplay }: PracticeProps) {
  const parts = useMemo(() => layoutParts(model.parts), [model])
  const wireSteps = useMemo(() => model.steps.filter((s): s is Extract<Step, { type: 'wire' }> => s.type === 'wire'), [model])
  const [wires, setWires] = useState<Wire[]>([])
  const [doneIdx, setDoneIdx] = useState<Set<number>>(new Set())
  const [sel, setSel] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [hint, setHint] = useState(false)
  const [demo, setDemo] = useState(false)
  const [phase, setPhase] = useState<'wire' | 'uploading' | 'run'>('wire')
  const [speed, setSpeed] = useState(1)
  const [muted, setMuted] = useState(false)
  const [, force] = useState(0)
  const rtRef = useRef<Runtime | null>(null)
  const inputs = useRef<SimIn>({ values: {}, events: [] })
  const sim = model.sim ? SIMS[model.sim] : null

  const reset = useCallback(() => {
    setWires([]); setDoneIdx(new Set()); setSel(null); setMsg(null); setHint(false); setDemo(false); setPhase('wire'); rtRef.current = null
  }, [])
  useEffect(reset, [model, reset])

  const allWired = doneIdx.size === wireSteps.length
  const current = allWired ? wireSteps.length : wireSteps.findIndex((_, i) => !doneIdx.has(i))
  const nextStep = wireSteps[current]

  const addWire = (i: number) => {
    const s = wireSteps[i]
    const b = BOARD_PINS.find(p => p.name === s.to && !(wires.some(w => w.to === p.id) && !sharedPin(p.name))) ?? BOARD_PINS.find(p => p.name === s.to)!
    const color = s.to === 'GND' ? '#232323' : s.to === '5V' || s.to === '3V3' ? '#d23b2b' : PALETTE[i % PALETTE.length]
    setWires(w => [...w, { from: s.from, to: b.id, color }])
    setDoneIdx(d => new Set(d).add(i))
  }

  const tryConnect = (partKey: string, boardId: string) => {
    if (wires.some(w => w.from === partKey && !w.bad)) { setMsg({ ok: false, text: t(lang, 'wireBad') }); return }
    const i = wireSteps.findIndex((s, k) => !doneIdx.has(k) && s.from === partKey && boardPinMatches(boardId, s.to))
    if (i >= 0) {
      const s = wireSteps[i]
      const color = s.to === 'GND' ? '#232323' : s.to === '5V' || s.to === '3V3' ? '#d23b2b' : PALETTE[i % PALETTE.length]
      setWires(w => [...w, { from: partKey, to: boardId, color }])
      setDoneIdx(d => new Set(d).add(i))
      setMsg({ ok: true, text: t(lang, 'wireOk') })
      setHint(false)
    } else {
      const bad: Wire = { from: partKey, to: boardId, color: '#dc2626', bad: true }
      setWires(w => [...w, bad])
      setMsg({ ok: false, text: t(lang, 'wireBad') })
      setTimeout(() => setWires(w => w.filter(x => x !== bad)), 900)
    }
  }

  const onBoardPin = (id: string) => {
    if (phase !== 'wire') return
    if (sel?.startsWith('part:')) { tryConnect(sel.slice(5), id); setSel(null) }
    else { setSel('board:' + id); setMsg({ ok: true, text: t(lang, 'pickPin') }) }
  }
  const onPartPin = (pid: string, pin: string) => {
    if (phase !== 'wire') return
    const key = pid + '.' + pin
    if (sel?.startsWith('board:')) { tryConnect(key, sel.slice(6)); setSel(null) }
    else { setSel('part:' + key); setMsg({ ok: true, text: t(lang, 'pickPin') }) }
  }

  // ใช้ทดสอบอัตโนมัติตอนพัฒนาเท่านั้น
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__acPin = { part: onPartPin, board: onBoardPin }

  const upload = () => {
    setPhase('uploading')
    setTimeout(() => {
      if (sim) {
        const vals: Record<string, number> = {}
        for (const inp of sim.inputs) if (inp.type === 'slider') vals[inp.id] = inp.init
        inputs.current = { values: vals, events: [] }
        rtRef.current = sim.create()
      }
      setPhase('run')
      if (!demo) onDone()
    }, 1600)
  }

  // โหมด Animation: ต่อสายเองทีละเส้นแล้วอัปโหลด
  useEffect(() => { if (autoplay) setDemo(true) }, [autoplay, model])
  useEffect(() => {
    if (!autoplay || phase !== 'wire') return
    const id = setTimeout(() => { if (allWired) upload(); else addWire(current) }, allWired ? 600 : 800)
    return () => clearTimeout(id)
  }, [autoplay, phase, allWired, current]) // eslint-disable-line react-hooks/exhaustive-deps

  const out: SimOut | undefined = phase === 'run' ? rtRef.current?.out : undefined
  const buzzFreq = out ? Math.max(0, ...Object.values(out.buzz)) : 0
  useBuzzer(buzzFreq, muted || !!autoplay)

  // ขาที่ต้องเน้นเมื่อกดคำใบ้ / โหมดตัวอย่าง
  const hintPartPins: Record<string, string[]> = {}
  let hintBoard: string[] = []
  if ((hint || demo) && nextStep) {
    const [pid, pin] = nextStep.from.split(/\.(.+)/)
    hintPartPins[pid] = [pin]
    hintBoard = BOARD_PINS.filter(p => p.name === nextStep.to).map(p => p.id)
  }
  const usedPart: Record<string, string[]> = {}
  for (const w of wires) if (!w.bad) { const [pid, pin] = w.from.split(/\.(.+)/); (usedPart[pid] ??= []).push(pin) }
  const usedBoard = wires.filter(w => !w.bad).map(w => w.to)
  const prompts = lesson.practice.prompts
  const doneFlags = prompts.map((_, i) => (i < wireSteps.length ? doneIdx.has(i) : phase === 'run'))
  const far = Math.max(...parts.map(p => p.z + PART_DEFS[p.kind].d / 2))

  const press = (id: string, v: boolean) => { inputs.current.values[id] = v ? 1 : 0; force(x => x + 1) }
  const fire = (id: string, value: string) => { inputs.current.events.push({ id, value }); force(x => x + 1) }

  return (
    <div className="stage-wrap practice">
      <Stage lite={lite} camera={[CAM_X, 9.5 + far * 0.55, 6.5 + far * 0.95]} target={[CAM_X, 0, far * 0.42 - 1.2]} onMiss={() => setSel(null)}>
        <group position={BOARD_POS}>
          <Board pinsActive={phase === 'wire'} onPin={onBoardPin} selectedPin={sel} hintPins={hintBoard} usedPins={usedBoard}
            ledL={out?.ledL ?? 0} txrx={phase === 'uploading'} />
        </group>
        {parts.map(p => (
          <PartModel key={p.id} part={p} out={out} pinsActive={phase === 'wire'} onPin={onPartPin} selectedPin={sel}
            hintPins={hintPartPins[p.id]} usedPins={usedPart[p.id]}
            onClick={phase === 'run' && (p.kind === 'button' || p.kind === 'button_pd') ? () => { press(p.id === 'btn' ? 'btn' : p.id, true); setTimeout(() => press('btn', false), 250) } : undefined} />
        ))}
        {wires.map((w, i) => {
          const a = partPinWorld(parts, w.from), b = boardPinWorld(w.to)
          return a && b ? <WireMesh key={i + w.from + w.to} a={a} b={b} color={w.color} bad={w.bad} /> : null
        })}
        <SimDriver rt={phase === 'run' ? rtRef.current : null} inputs={inputs} speed={speed} onTick={() => force(x => x + 1)} />
      </Stage>

      <div className="practice-card">
        <div className="pc-head">
          <b>{t(lang, 'tabPractice')}</b>
          <span className="muted">{Math.min(doneIdx.size, wireSteps.length)}/{wireSteps.length}</span>
        </div>
        <StepList prompts={prompts} done={doneFlags} current={phase === 'run' ? -1 : current} lang={lang} />
        {demo && <div className="demo-note">{t(lang, 'demoNote')}</div>}
        <div className="pc-actions">
          {phase === 'wire' && !allWired && !demo && <button className="btn ghost" onClick={() => setHint(true)}>{t(lang, 'hint')}</button>}
          {phase === 'wire' && !allWired && !demo && <button className="btn ghost" onClick={() => setDemo(true)}>{t(lang, 'demo')}</button>}
          {phase === 'wire' && !allWired && demo && <button className="btn" onClick={() => addWire(current)}>{t(lang, 'next')}</button>}
          {phase === 'wire' && allWired && <button className="btn primary pulse" onClick={upload}>⬆ {t(lang, 'upload')}</button>}
          <button className="btn ghost" onClick={reset}>{t(lang, 'restart')}</button>
        </div>
        {msg && phase === 'wire' && <div className={'toast ' + (msg.ok ? 'ok' : 'bad')}>{msg.text}</div>}
        {phase === 'uploading' && <div className="toast ok"><span className="spin" /> {t(lang, 'uploading')}</div>}
        {phase === 'run' && <div className="toast ok">✓ {t(lang, 'uploaded')}{!demo && <> — {t(lang, 'practiceDone')}</>}</div>}
      </div>

      {phase === 'run' && sim && (sim.inputs.length > 0 || sim.serial) && (
        <SimPanel sim={sim} rt={rtRef.current} values={inputs.current.values} lang={lang} press={press} fire={fire}
          setValue={(id, v) => { inputs.current.values[id] = v; force(x => x + 1) }}
          speed={speed} setSpeed={setSpeed} muted={muted} setMuted={setMuted} />
      )}
    </div>
  )
}

const KEYS = ['1', '2', '3', 'A', '4', '5', '6', 'B', '7', '8', '9', 'C', '*', '0', '#', 'D']

function SimPanel({ sim, rt, values, lang, press, fire, setValue, speed, setSpeed, muted, setMuted }: {
  sim: (typeof SIMS)[string]; rt: Runtime | null; values: Record<string, number>; lang: Lang
  press: (id: string, v: boolean) => void; fire: (id: string, v: string) => void; setValue: (id: string, v: number) => void
  speed: number; setSpeed: (n: number) => void; muted: boolean; setMuted: (b: boolean) => void
}) {
  const [line, setLine] = useState('')
  const out = rt?.out
  const serialRef = useRef<HTMLDivElement>(null)
  useEffect(() => { serialRef.current?.scrollTo({ top: 1e6 }) }, [out?.serial.length])
  const hasBuzzer = true
  return (
    <div className="sim-panel">
      <div className="sim-col">
        <div className="sim-title">{t(lang, 'simInputs')}</div>
        {sim.inputs.map(inp => {
          if (inp.type === 'button') return (
            <button key={inp.id} className={'btn big' + (values[inp.id] ? ' down' : '')}
              onPointerDown={() => press(inp.id, true)} onPointerUp={() => press(inp.id, false)} onPointerLeave={() => values[inp.id] && press(inp.id, false)}>
              ● {t(lang, inp.label)}
            </button>
          )
          if (inp.type === 'slider') return (
            <label key={inp.id} className="sim-slider">
              <span>{t(lang, inp.label)} <b>{(values[inp.id] ?? inp.init).toFixed(inp.step && inp.step < 1 ? 1 : 0)}{inp.unit ? ' ' + inp.unit : ''}</b></span>
              <input type="range" min={inp.min} max={inp.max} step={inp.step ?? 1} value={values[inp.id] ?? inp.init} onChange={e => setValue(inp.id, +e.target.value)} />
            </label>
          )
          if (inp.type === 'pulse') return (
            <div key={inp.id} className="sim-pulse">
              {(inp.options ?? ['']).map(o => (
                <button key={o} className="btn" onClick={() => fire(inp.id, o)}>
                  {inp.id === 'walk' ? t(lang, o === 'in' ? 'sWalkIn' : 'sWalkOut') : t(lang, inp.label) + (o ? ' ' + o : '')}
                </button>
              ))}
            </div>
          )
          if (inp.type === 'keypad') return (
            <div key={inp.id} className="sim-keypad">
              {KEYS.map(k => <button key={k} className={'key' + (/[A-D]/.test(k) ? ' alt' : '')} onClick={() => fire('key', k)}>{k}</button>)}
            </div>
          )
          return (
            <div key={inp.id} className="phone">
              <div className="phone-title">{t(lang, 'sPhone')}</div>
              <div className="phone-log">{(out?.phone ?? []).map((l, i) => <div key={i} className={l.startsWith('>') ? 'me' : ''}>{l}</div>)}</div>
              <div className="phone-keys">{inp.keys.map(k => <button key={k} className="btn" onClick={() => fire(inp.id, k)}>{k}</button>)}</div>
            </div>
          )
        })}
        <div className="sim-tools">
          {sim.fast && (
            <label className="tog"><input type="checkbox" checked={speed > 1} onChange={e => setSpeed(e.target.checked ? 10 : 1)} /> {t(lang, 'sTime')} ×10</label>
          )}
          {hasBuzzer && <label className="tog"><input type="checkbox" checked={!muted} onChange={e => setMuted(!e.target.checked)} /> 🔈</label>}
        </div>
      </div>
      {sim.serial && (
        <div className="sim-col serial">
          <div className="sim-title">{t(lang, 'serial')} <span className="muted small">9600 baud</span></div>
          <div className="serial-box" ref={serialRef}>{out?.serial.map((l, i) => <div key={i}>{l}</div>)}</div>
          {rt?.serialIn && (
            <form className="serial-in" onSubmit={e => { e.preventDefault(); if (line) { rt.serialIn!(line); setLine('') } }}>
              <input value={line} onChange={e => setLine(e.target.value)} placeholder="1 / 0" />
              <button className="btn">{t(lang, 'send')}</button>
            </form>
          )}
        </div>
      )}
    </div>
  )
}

// ---------- หน่วยที่ 1: คลิกชิ้นส่วนบนบอร์ด ----------
function ClickPractice({ lesson, model, lang, lite, onDone }: PracticeProps) {
  const [i, setI] = useState(0)
  const [demo, setDemo] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  useEffect(() => { setI(0); setDemo(false); setMsg(null) }, [model])
  const steps = model.steps as Extract<Step, { type: 'click' }>[]
  const doneAll = i >= steps.length
  const click = (id: string) => {
    if (doneAll) return
    if (id === steps[i].target) {
      setMsg({ ok: true, text: lesson.practice.explain?.[i] ?? t(lang, 'wireOk') })
      const n = i + 1; setI(n)
      if (n >= steps.length && !demo) onDone()
    } else setMsg({ ok: false, text: t(lang, 'wireBad') })
  }
  return (
    <div className="stage-wrap practice">
      <Stage lite={lite} camera={[0, 9, 7]} target={[0, 0, 0]}>
        <Board onPart={click} partHighlight={demo && !doneAll ? [steps[i].target] : []} />
      </Stage>
      <div className="practice-card">
        <div className="pc-head"><b>{t(lang, 'tabPractice')}</b><span className="muted">{Math.min(i, steps.length)}/{steps.length}</span></div>
        <StepList prompts={lesson.practice.prompts} done={steps.map((_, k) => k < i)} current={i} lang={lang} />
        {demo && <div className="demo-note">{t(lang, 'demoNote')}</div>}
        <div className="pc-actions">
          {!doneAll && !demo && <button className="btn ghost" onClick={() => setDemo(true)}>{t(lang, 'demo')}</button>}
          {!doneAll && demo && <button className="btn" onClick={() => click(steps[i].target)}>{t(lang, 'next')}</button>}
          <button className="btn ghost" onClick={() => { setI(0); setDemo(false); setMsg(null) }}>{t(lang, 'restart')}</button>
        </div>
        {msg && <div className={'toast ' + (msg.ok ? 'ok' : 'bad')}>{msg.text}</div>}
        {doneAll && <div className="toast ok">✓ {t(lang, 'practiceDone')}</div>}
      </div>
    </div>
  )
}

// ---------- หน่วยที่ 2-3: เลือกคำตอบทีละขั้น ----------
function ChoosePractice({ lesson, model, lang, onDone }: PracticeProps) {
  const [i, setI] = useState(0)
  const [wrong, setWrong] = useState<number | null>(null)
  const [demo, setDemo] = useState(false)
  useEffect(() => { setI(0); setWrong(null); setDemo(false) }, [model])
  const steps = model.steps as Extract<Step, { type: 'choose' }>[]
  const doneAll = i >= steps.length
  const pick = (k: number) => {
    if (k === steps[i].answer) {
      setWrong(null)
      const n = i + 1; setI(n)
      if (n >= steps.length && !demo) onDone()
    } else setWrong(k)
  }
  const ide = lesson.no === 2
  return (
    <div className="stage-wrap practice choose">
      <div className="choose-area">
        {ide && (
          <div className="mock-ide">
            <div className="ide-bar">
              <span className={'ide-btn' + (i === 2 ? ' glow' : '')}>✓</span>
              <span className={'ide-btn' + (i === 3 ? ' glow' : '')}>→</span>
              <span className={'ide-sel' + (i === 0 ? ' glow' : '')}>{i > 0 ? 'Arduino UNO' : 'Select Board ▾'}</span>
              <span className={'ide-sel' + (i === 1 ? ' glow' : '')}>{i > 1 ? 'COM5' : 'Port ▾'}</span>
            </div>
            <pre className="ide-code">{lesson.code ?? 'void setup() {\n}\n\nvoid loop() {\n}'}</pre>
            <div className="ide-out">{i >= 5 ? 'Done uploading.' : i >= 3 ? 'Compiling sketch…' : ''}</div>
          </div>
        )}
        {!doneAll ? (
          <div className="choose-card">
            <div className="muted small">{t(lang, 'tabPractice')} {i + 1}/{steps.length}</div>
            <h3>{lesson.practice.prompts[i]} <button className="say" onClick={() => sayOnce(lesson.practice.prompts[i], lang)}><IconSpeaker size={16} /></button></h3>
            <div className="opts">
              {lesson.practice.options![i].map((o, k) => (
                <button key={k} className={'opt' + (wrong === k ? ' bad' : '') + (demo && k === steps[i].answer ? ' hint' : '')} onClick={() => pick(k)}>{o}</button>
              ))}
            </div>
            {wrong !== null && <div className="toast bad">{t(lang, 'wireBad')}</div>}
            <div className="pc-actions">
              {!demo && <button className="btn ghost" onClick={() => setDemo(true)}>{t(lang, 'demo')}</button>}
              {demo && <button className="btn" onClick={() => pick(steps[i].answer)}>{t(lang, 'next')}</button>}
            </div>
          </div>
        ) : (
          <div className="choose-card">
            <h3>✓ {t(lang, 'practiceDone')}</h3>
            {demo && <div className="demo-note">{t(lang, 'demoNote')}</div>}
            <button className="btn" onClick={() => { setI(0); setDemo(false) }}>{t(lang, 'restart')}</button>
          </div>
        )}
      </div>
    </div>
  )
}
