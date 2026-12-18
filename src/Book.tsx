// แท็บ "เนื้อหา" แบบหนังสือเรียน
import { useEffect, useMemo, useRef, useState } from 'react'
import { marked } from 'marked'
import type { LessonText } from './content'
import { t, type Lang } from './i18n'
import { IconBulb, IconCheck, IconCode, IconList, IconTarget, IconTool, IconWarn, IconWire, IconBook, IconSpark } from './icons'

marked.setOptions({ gfm: true, breaks: false })
const md = (s: string) => marked.parse(s, { async: false }) as string

const KIND_ICON: Record<string, (p: { size?: number }) => React.ReactElement> = {
  topic: IconBook, parts: IconList, wiring: IconWire, code: IconCode, steps: IconTool, trouble: IconSpark,
  caution: IconWarn, tip: IconBulb, summary: IconCheck, install: IconTool,
}

export interface TocItem { id: string; title: string }
export function bookToc(l: LessonText, lang: Lang): TocItem[] {
  return [
    { id: 'b-intro', title: t(lang, 'intro') },
    { id: 'b-obj', title: t(lang, 'objectives') },
    ...l.sections.map((s, i) => ({ id: 'b-' + i, title: s.title })),
    ...(l.terms?.length ? [{ id: 'b-terms', title: t(lang, 'terms') }] : []),
    ...(l.exercises?.length ? [{ id: 'b-ex', title: t(lang, 'exercises') }] : []),
  ]
}
/** ข้อความสำหรับเสียงบรรยาย: บทนำ, หนึ่งตอนต่อหัวข้อ (ไม่รวมโค้ด/ตาราง) */
export function narrationParts(l: LessonText): string[] {
  const strip = (s: string) => s.replace(/```[\s\S]*?```/g, '').replace(/^\|.*\|$/gm, '').replace(/[*_`>#|]/g, '').replace(/\s+/g, ' ').trim()
  return [l.title + '. ' + strip(l.intro), ...l.sections.filter(s => !['code', 'wiring', 'parts'].includes(s.kind)).map(s => s.title + '. ' + strip(s.md))]
}

export function Book({ lesson, lang, onDone, speaking }: { lesson: LessonText; lang: Lang; onDone: () => void; speaking: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [reached, setReached] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const html = useMemo(() => lesson.sections.map(s => md(s.md)), [lesson])
  useEffect(() => { setReached(false); setElapsed(0); ref.current?.scrollTo({ top: 0 }) }, [lesson.id])
  useEffect(() => {
    const id = setInterval(() => setElapsed(e => e + 1), 1000)
    return () => clearInterval(id)
  }, [lesson.id])
  useEffect(() => { if (reached && elapsed >= 20) onDone() }, [reached, elapsed, onDone])
  const onScroll = () => {
    const el = ref.current; if (!el) return
    const sum = el.querySelector('[data-kind="summary"]') as HTMLElement | null
    const y = sum ? sum.offsetTop - el.clientHeight + 80 : el.scrollHeight - el.clientHeight - 40
    if (el.scrollTop >= y) setReached(true)
  }
  const copy = (e: React.MouseEvent) => {
    const btn = (e.target as HTMLElement).closest('button[data-copy]')
    if (!btn) return
    const code = btn.parentElement?.querySelector('code')?.textContent ?? ''
    void navigator.clipboard?.writeText(code)
    btn.textContent = t(lang, 'copied')
    setTimeout(() => { btn.textContent = t(lang, 'copy') }, 1200)
  }
  return (
    <div className="book" ref={ref} onScroll={onScroll} onClick={copy}>
      <header className="book-head with-img">
        <div>
          <div className="book-unit">{t(lang, 'unit')} {lesson.no}</div>
          <h1>{lesson.title}</h1>
          {lesson.safety && <div className="safety-line"><IconWarn /> {t(lang, 'safety')}: ⚠️</div>}
        </div>
        <img className="book-img" src={`/img/lessons/${lesson.id}.webp`} alt={lesson.title} onError={e => { (e.target as HTMLImageElement).style.display = 'none' }} />
      </header>
      <section id="b-intro" className={'book-sec intro' + (speaking === 0 ? ' speaking' : '')}>
        <p>{lesson.intro}</p>
      </section>
      <section id="b-obj" className="book-sec objectives">
        <h2><span className="sec-ico"><IconTarget /></span>{t(lang, 'objectives')}</h2>
        <ol>{lesson.objectives.map((o, i) => <li key={i}>{o}</li>)}</ol>
      </section>
      {lesson.sections.map((s, i) => {
        const Ico = KIND_ICON[s.kind] ?? IconBook
        const spokenIdx = lesson.sections.filter(x => !['code', 'wiring', 'parts'].includes(x.kind)).indexOf(s) + 1
        const raw = s.kind === 'code' ? html[i].replace(/<pre>/g, `<pre class="code-wrap"><button data-copy class="copy-btn">${t(lang, 'copy')}</button>`) : html[i]
        return (
          <section key={i} id={'b-' + i} data-kind={s.kind} className={`book-sec k-${s.kind}` + (spokenIdx > 0 && speaking === spokenIdx ? ' speaking' : '')}>
            <h2><span className="sec-ico"><Ico /></span>{s.title}</h2>
            <div className="md" dangerouslySetInnerHTML={{ __html: raw }} />
          </section>
        )
      })}
      {!!lesson.terms?.length && (
        <section id="b-terms" className="book-sec">
          <h2><span className="sec-ico"><IconList /></span>{t(lang, 'terms')}</h2>
          <table className="terms"><tbody>{lesson.terms.map((r, i) => <tr key={i}><th>{r[0]}</th><td>{r[1]}</td></tr>)}</tbody></table>
        </section>
      )}
      {!!lesson.exercises?.length && (
        <section id="b-ex" className="book-sec">
          <h2><span className="sec-ico"><IconTool /></span>{t(lang, 'exercises')}</h2>
          <ol>{lesson.exercises.map((x, i) => <li key={i}>{x}</li>)}</ol>
        </section>
      )}
      <div className="book-end" />
    </div>
  )
}
