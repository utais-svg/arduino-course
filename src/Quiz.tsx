// แท็บ "แบบทดสอบ": 10 ข้อ 4 ตัวเลือก ผ่าน 7/10 สอบได้ 3 ครั้ง เก็บคะแนนทุกครั้งและคะแนนดีที่สุด (ไม่แสดงเฉลย)
import { useEffect, useState } from 'react'
import type { LessonText } from './content'
import { MAX_ATTEMPTS, attemptsLeft, type LessonProgress } from './progress'
import { t, type Lang } from './i18n'

export function AttemptChips({ scores, lang }: { scores: number[]; lang: Lang }) {
  if (!scores.length) return <span className="muted">–</span>
  return (
    <span className="attempts">
      {scores.map((s, i) => (
        <span key={i} className={'att ' + (s >= 7 ? 'pass' : 'fail')} title={`${t(lang, 'attemptNo')} ${i + 1}`}>
          <i>{i + 1}</i>{s}
        </span>
      ))}
    </span>
  )
}

export function Quiz({ lesson, lang, progress, onSubmit }: {
  lesson: LessonText; lang: Lang; progress?: LessonProgress
  onSubmit: (score: number) => Promise<boolean>
}) {
  const [ans, setAns] = useState<(number | null)[]>(() => lesson.quiz.map(() => null))
  const [score, setScore] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { setAns(lesson.quiz.map(() => null)); setScore(null); setErr('') }, [lesson])
  const left = attemptsLeft(progress)
  const count = ans.filter(a => a !== null).length
  const locked = left <= 0 && score === null
  const submit = async () => {
    const s = lesson.quiz.reduce((n, q, i) => n + (ans[i] === q.answer ? 1 : 0), 0)
    setBusy(true); setErr('')
    const ok = await onSubmit(s)
    setBusy(false)
    if (!ok) { setErr(t(lang, 'saveFail')); return }
    setScore(s)
    document.querySelector('.quiz')?.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const letters = ['ก', 'ข', 'ค', 'ง']
  return (
    <div className="book quiz">
      <header className="book-head">
        <div className="book-unit">{t(lang, 'unit')} {lesson.no} · {t(lang, 'tabQuiz')}</div>
        <h1>{lesson.title}</h1>
        <p className="muted small">{t(lang, 'quizRule')}</p>
        <div className="quiz-meta">
          <span className="chip">{t(lang, 'best')}: <b>{progress?.best_score ?? 0}/10</b></span>
          <span className={'chip' + (left <= 0 ? ' warn' : '')}>{t(lang, 'attemptsLeft')}: <b>{Math.max(0, left)}/{MAX_ATTEMPTS}</b></span>
          <span className="chip">{t(lang, 'attemptScores')}: <AttemptChips scores={progress?.scores ?? []} lang={lang} /></span>
        </div>
      </header>
      {score !== null && (
        <div className={'quiz-result ' + (score >= 7 ? 'pass' : 'fail')}>
          <div className="big">{score}/10</div>
          <div>
            <div><b>{t(lang, 'attemptNo')} {progress?.scores.length ?? 1}</b> · {score >= 7 ? '✓ ' + t(lang, 'quizPass') : t(lang, 'quizFail')}</div>
            <div className="small">{t(lang, 'attemptsLeft')} {Math.max(0, left)} {t(lang, 'times')}</div>
          </div>
          {left > 0 && <button className="btn" onClick={() => { setAns(lesson.quiz.map(() => null)); setScore(null) }}>{t(lang, 'quizRetry')}</button>}
        </div>
      )}
      {locked && <div className="quiz-result fail"><div>🔒 {t(lang, 'noAttemptsLeft')}</div></div>}
      {!locked && score === null && (progress?.best_score ?? 0) >= 7 && <div className="toast ok">✓ {t(lang, 'quizPassedNote')}</div>}
      {!locked && score === null && (
        <ol className="quiz-list">
          {lesson.quiz.map((q, i) => (
            <li key={i} className="quiz-q">
              <div className="q">{q.q}</div>
              <div className="opts">
                {q.options.map((o, k) => {
                  const chosen = ans[i] === k
                  // ไม่แสดงเฉลย: บอกเฉพาะคะแนนรวม
                  const cls = chosen ? ' chosen' : ''
                  return (
                    <button key={k} disabled={score !== null || busy} className={'opt' + cls} onClick={() => setAns(a => a.map((x, j) => (j === i ? k : x)))}>
                      <span className="letter">{lang === 'th' ? letters[k] : String.fromCharCode(65 + k)}</span>{o}
                    </button>
                  )
                })}
              </div>
            </li>
          ))}
        </ol>
      )}
      {!locked && score === null && (
        <div className="quiz-foot">
          <span className="muted">{t(lang, 'answered')} {count}/10 · {t(lang, 'attemptNo')} {(progress?.attempts ?? 0) + 1}/{MAX_ATTEMPTS}</span>
          {err && <span className="toast bad">{err}</span>}
          <button className="btn primary" disabled={count < 10 || busy} onClick={submit}>{busy ? '…' : t(lang, 'quizSubmit')}</button>
        </div>
      )}
    </div>
  )
}
