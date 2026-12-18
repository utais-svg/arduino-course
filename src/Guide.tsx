// แท็บ "คู่มือ": อุปกรณ์ ตารางต่อวงจร ขั้นตอน และโค้ดตัวอย่าง (เปิดอ่าน ≥ 6 วินาที = ผ่าน)
import { useEffect, useMemo } from 'react'
import { marked } from 'marked'
import type { LessonText } from './content'
import { t, type Lang } from './i18n'
import { IconCode, IconList, IconTool, IconWarn, IconWire } from './icons'

export function Guide({ lesson, lang, onDone }: { lesson: LessonText; lang: Lang; onDone: () => void }) {
  useEffect(() => {
    const id = setTimeout(onDone, 6000)
    return () => clearTimeout(id)
  }, [lesson.id, onDone])
  const pick = (k: string) => lesson.sections.filter(s => s.kind === k)
  const html = (s: string) => marked.parse(s, { async: false }) as string
  const parts = useMemo(() => pick('parts'), [lesson]) // eslint-disable-line react-hooks/exhaustive-deps
  const wiring = useMemo(() => pick('wiring'), [lesson]) // eslint-disable-line react-hooks/exhaustive-deps
  const caution = useMemo(() => pick('caution'), [lesson]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="book guide">
      <header className="book-head">
        <div className="book-unit">{t(lang, 'unit')} {lesson.no} · {t(lang, 'tabGuide')}</div>
        <h1>{lesson.title}</h1>
      </header>
      {lesson.safety && caution.map((c, i) => (
        <section key={'c' + i} className="book-sec k-caution">
          <h2><span className="sec-ico"><IconWarn /></span>{c.title}</h2>
          <div className="md" dangerouslySetInnerHTML={{ __html: html(c.md) }} />
        </section>
      ))}
      {parts.map((s, i) => (
        <section key={'p' + i} className="book-sec">
          <h2><span className="sec-ico"><IconList /></span>{s.title}</h2>
          <div className="md" dangerouslySetInnerHTML={{ __html: html(s.md) }} />
        </section>
      ))}
      {wiring.map((s, i) => (
        <section key={'w' + i} className="book-sec k-wiring">
          <h2><span className="sec-ico"><IconWire /></span>{t(lang, 'wiringTable')}</h2>
          <div className="md" dangerouslySetInnerHTML={{ __html: html(s.md) }} />
        </section>
      ))}
      {!!lesson.steps?.length && (
        <section className="book-sec k-steps">
          <h2><span className="sec-ico"><IconTool /></span>{t(lang, 'guideIntro')}</h2>
          <ol className="guide-steps">{lesson.steps.map((s, i) => <li key={i} dangerouslySetInnerHTML={{ __html: marked.parseInline(s, { async: false }) as string }} />)}</ol>
        </section>
      )}
      {lesson.code && (
        <section className="book-sec k-code">
          <h2><span className="sec-ico"><IconCode /></span>{t(lang, 'codeSample')}</h2>
          <pre className="code-wrap"><code>{lesson.code}</code></pre>
        </section>
      )}
      <div className="book-end" />
    </div>
  )
}
