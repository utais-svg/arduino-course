import { LESSONS } from './content'
import { PART_KEYS, MAX_ATTEMPTS, lessonDone, type ProgressMap } from './progress'
import { AttemptChips } from './Quiz'
import { t, type Lang, type UIKey } from './i18n'

export const PART_LABEL: Record<string, UIKey> = { book: 'tabBook', view3d: 'tab3d', practice: 'tabPractice', guide: 'tabGuide', quiz: 'tabQuiz' }

export function MyResults({ progress, lang, open }: { progress: ProgressMap; lang: Lang; open: (id: string) => void }) {
  const done = LESSONS.filter(l => lessonDone(progress[l.id])).length
  return (
    <div className="page">
      <h1>{t(lang, 'myResults')}</h1>
      <p className="muted">{t(lang, 'progress')}: {done}/{LESSONS.length}</p>
      <div className="table-wrap">
        <table className="grid">
          <thead><tr><th>#</th><th>{t(lang, 'lessons')}</th>{PART_KEYS.map(k => <th key={k}>{t(lang, PART_LABEL[k])}</th>)}<th>{t(lang, 'attemptScores')}</th><th>{t(lang, 'best')}</th><th>{t(lang, 'attemptsLeft')}</th><th>{t(lang, 'status')}</th></tr></thead>
          <tbody>
            {LESSONS.map(l => {
              const p = progress[l.id]
              return (
                <tr key={l.id} onClick={() => open(l.id)} className="click">
                  <td>{l.no}</td><td>{l.short}</td>
                  {PART_KEYS.map(k => <td key={k}><span className={'dot ' + (p?.parts[k] ? 'g' : 'r')} /></td>)}
                  <td><AttemptChips scores={p?.scores ?? []} lang={lang} /></td><td><b>{p?.best_score ?? 0}</b>/10</td><td>{MAX_ATTEMPTS - (p?.attempts ?? 0)}/{MAX_ATTEMPTS}</td>
                  <td>{lessonDone(p) ? <b className="ok">{t(lang, 'done')}</b> : <span className="muted">{t(lang, 'notDone')}</span>}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
