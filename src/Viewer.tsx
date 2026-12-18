// แท็บ "ภาพ 3D อธิบายส่วนต่างๆ": คลิกชิ้นส่วนเพื่ออ่านหน้าที่ + แถบแยกชิ้นส่วน
import { useEffect, useMemo, useState } from 'react'
import { Stage } from './three/Stage'
import { Board } from './three/Board'
import { PartModel } from './three/Parts'
import { BOARD_POS, layoutParts } from './parts'
import { hardwareText, type LessonModel } from './content'
import { t, type Lang } from './i18n'

export function Viewer({ model, lang, lite, onDone, kinds }: { model?: LessonModel; lang: Lang; lite: boolean; onDone?: () => void; kinds?: string[] }) {
  const [explode, setExplode] = useState(0)
  const [sel, setSel] = useState<string | null>(null)
  const [clicked, setClicked] = useState<string[]>([])
  const parts = useMemo(() => {
    if (kinds) return layoutParts(kinds.map(k => ({ id: k, kind: k, label: hardwareText(lang, k)?.name.split(' (')[0] ?? k })), 20)
    // อุปกรณ์ซ้ำชนิดแสดงครั้งเดียว
    const seen = new Set<string>()
    return layoutParts((model?.parts ?? []).filter(p => (seen.has(p.kind) ? false : (seen.add(p.kind), true))))
  }, [model, kinds, lang])
  useEffect(() => { setClicked([]); setSel(null); setExplode(0) }, [model])
  const pick = (key: string) => {
    setSel(key)
    setClicked(c => {
      const n = c.includes(key) ? c : [...c, key]
      if (n.length >= 3) onDone?.()
      return n
    })
  }
  const kindOf = (key: string) => (key.startsWith('board:') ? key.slice(6) : parts.find(p => p.id === key)?.kind ?? key)
  const info = sel ? hardwareText(lang, kindOf(sel)) : undefined
  const far = parts.length > 0 ? Math.max(...parts.map(p => p.z)) : 0
  return (
    <div className="stage-wrap">
      <Stage lite={lite} camera={kinds ? [0, 18, 22] : [0, 11 + far * 0.6, 10 + far]} target={kinds ? [0, 0, 3] : [0, 0, far / 3]} onMiss={() => setSel(null)}>
        <group position={BOARD_POS}>
          <Board explode={explode} onPart={(id) => pick('board:' + id)} partHighlight={sel?.startsWith('board:') ? [sel.slice(6)] : []} ledL={0} />
        </group>
        {parts.map(p => (
          <group key={p.id} position={[0, explode * 0.6, 0]}>
            <PartModel part={p} onClick={pick} highlight={sel === p.id} />
          </group>
        ))}
      </Stage>
      <div className="stage-hud top-left">
        <span className="chip">{t(lang, 'clickPart')}</span>
        {!kinds && <span className="chip muted">{t(lang, 'partsClicked')} {Math.min(clicked.length, 3)}/3</span>}
      </div>
      <label className="stage-hud bottom-left explode">
        {t(lang, 'explode')}
        <input type="range" min={0} max={1} step={0.01} value={explode} onChange={e => setExplode(+e.target.value)} />
      </label>
      {info && (
        <div className="info-card">
          <button className="x" onClick={() => setSel(null)} aria-label="close">×</button>
          <h3>{info.name}</h3>
          <p>{info.desc}</p>
          {info.pins && <p className="pins">{info.pins}</p>}
        </div>
      )}
    </div>
  )
}
