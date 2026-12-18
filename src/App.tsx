import { useCallback, useEffect, useMemo, useState } from 'react'
import { LANGS, t, type Lang, type UIKey } from './i18n'
import { LESSONS, hardwareKinds, lessonModel, lessonText } from './content'
import { checkSession, loadProfile, logout, type Profile } from './auth'
import { supabase } from './supabase'
import { loadProgress, saveProgress, submitQuiz, withPart, withQuiz, lessonDone, partCount, PART_KEYS, type PartKey, type ProgressMap } from './progress'
import { Book, bookToc, narrationParts } from './Book'
import { Viewer } from './Viewer'
import { Practice } from './Practice'
import { Guide } from './Guide'
import { Quiz } from './Quiz'
import { Login } from './Login'
import { Staff } from './Staff'
import { MyResults, PART_LABEL } from './MyResults'
import { narrate, stopSpeech } from './speech'
import { IconBook, IconChart, IconChip, IconGear, IconHome, IconOut, IconPlay, IconShield, IconSpeaker, IconUsers, IconWarn } from './icons'

type View = 'home' | 'lesson' | 'catalog' | 'animation' | 'settings' | 'results' | 'staff'
type Tab = 'book' | 'view3d' | 'practice' | 'guide' | 'quiz'
const TABS: { id: Tab; key: UIKey }[] = [
  { id: 'book', key: 'tabBook' }, { id: 'view3d', key: 'tab3d' }, { id: 'practice', key: 'tabPractice' }, { id: 'guide', key: 'tabGuide' }, { id: 'quiz', key: 'tabQuiz' },
]
// โหมด guest มีเฉพาะตอนพัฒนา/จับภาพหน้าจอ (npm run dev + VITE_ALLOW_GUEST=1) ห้ามใช้บนเว็บจริง
const GUEST = import.meta.env.DEV && import.meta.env.VITE_ALLOW_GUEST === '1'

function useStored<T>(key: string, init: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => { try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : init } catch { return init } })
  const set = useCallback((x: T) => { setV(x); localStorage.setItem(key, JSON.stringify(x)) }, [key])
  return [v, set]
}

export default function App() {
  const [lang, setLang] = useStored<Lang>('ac-lang', 'th')
  const [rate, setRate] = useStored<number>('ac-rate', 1)
  const [lite, setLite] = useStored<boolean>('ac-lite', false)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [ready, setReady] = useState(false)
  const [notice, setNotice] = useState('')
  const [progress, setProgress] = useState<ProgressMap>({})
  const [view, setView] = useState<View>('home')
  const [lessonId, setLessonId] = useState('01')
  const [tab, setTab] = useState<Tab>('book')
  const [speaking, setSpeaking] = useState(-1)
  const [animId, setAnimId] = useState('04')

  useEffect(() => { document.documentElement.lang = lang }, [lang])

  // เริ่มต้น: โหลด session เดิม
  useEffect(() => {
    if (GUEST) {
      setProfile({ id: 'guest', username: 'guest', full_name: 'Guest (DEV)', role: 'student', group_name: null })
      try { setProgress(JSON.parse(localStorage.getItem('ac-guest-progress') ?? '{}')) } catch { /* ignore */ }
      setReady(true); return
    }
    (async () => {
      if (supabase) {
        const { data } = await supabase.auth.getSession()
        if (data.session && (await checkSession())) {
          const p = await loadProfile()
          if (p) setProfile(p)
        } else if (data.session) await supabase.auth.signOut()
      }
      setReady(true)
    })()
  }, [])

  useEffect(() => {
    if (!profile || GUEST) return
    void loadProgress(profile.id).then(setProgress)
    const id = setInterval(async () => {
      if (!(await checkSession())) { await supabase?.auth.signOut(); setProfile(null); setNotice(t(lang, 'kicked')) }
    }, 60000)
    return () => clearInterval(id)
  }, [profile]) // eslint-disable-line react-hooks/exhaustive-deps

  const update = useCallback((id: string, fn: (p: ProgressMap[string] | undefined) => ProgressMap[string]) => {
    setProgress(prev => {
      const next = fn(prev[id])
      if (JSON.stringify(next) === JSON.stringify(prev[id])) return prev
      const map = { ...prev, [id]: next }
      if (GUEST) localStorage.setItem('ac-guest-progress', JSON.stringify(map))
      else if (profile) void saveProgress(profile.id, id, next)
      return map
    })
  }, [profile])
  // ส่งผลสอบ: ฐานข้อมูลตรวจสิทธิ์ 3 ครั้งและคืนผลล่าสุดกลับมา
  const sendQuiz = useCallback(async (id: string, score: number): Promise<boolean> => {
    if (GUEST) {
      setProgress(prev => { const map = { ...prev, [id]: withQuiz(prev[id], score) }; localStorage.setItem('ac-guest-progress', JSON.stringify(map)); return map })
      return true
    }
    const r = await submitQuiz(id, score)
    if (r === 'no_attempts' && profile) { setProgress(await loadProgress(profile.id)); return false }
    if (!r || r === 'no_attempts') return false
    setProgress(prev => ({ ...prev, [id]: r }))
    return true
  }, [profile])
  const mark = useCallback((k: PartKey) => update(lessonId, p => withPart(p, k)), [lessonId, update])
  const markBook = useCallback(() => mark('book'), [mark])
  const markGuide = useCallback(() => mark('guide'), [mark])
  const mark3d = useCallback(() => mark('view3d'), [mark])
  const markPractice = useCallback(() => mark('practice'), [mark])

  const { text: lesson, translated } = useMemo(() => lessonText(lang, lessonId), [lang, lessonId])
  const model = useMemo(() => lessonModel(lessonId), [lessonId])

  const openLesson = (id: string, tb: Tab = 'book') => { stopSpeech(); setSpeaking(-1); setLessonId(id); setTab(tb); setView('lesson') }
  useEffect(() => { stopSpeech(); setSpeaking(-1) }, [tab, view])

  if (!ready) return <div className="splash"><div className="spin" /></div>
  if (!profile) return <Login lang={lang} setLang={setLang} onLogin={p => { setNotice(''); setProfile(p) }} notice={notice} />

  const doneCount = LESSONS.filter(l => lessonDone(progress[l.id])).length
  const staff = profile.role === 'admin' || profile.role === 'teacher'
  const listen = () => {
    if (speaking >= 0) { stopSpeech(); setSpeaking(-1); return }
    const parts = narrationParts(lesson)
    void narrate(lang, lesson.id, parts, rate, i => {
      setSpeaking(i)
      if (i === -1) markBook()
    })
  }

  const rail: { id: View; key: UIKey; icon: React.ReactElement; show?: boolean }[] = [
    { id: 'home', key: 'home', icon: <IconHome /> },
    { id: 'lesson', key: 'lessons', icon: <IconBook /> },
    { id: 'catalog', key: 'catalog', icon: <IconChip /> },
    { id: 'animation', key: 'animation', icon: <IconPlay /> },
    { id: 'results', key: 'myResults', icon: <IconChart />, show: profile.role === 'student' },
    { id: 'staff', key: profile.role === 'admin' ? 'admin' : 'classroom', icon: profile.role === 'admin' ? <IconShield /> : <IconUsers />, show: staff },
    { id: 'settings', key: 'settings', icon: <IconGear /> },
  ]

  return (
    <div className={'app view-' + view}>
      <nav className="rail">
        <div className="rail-logo" title={t(lang, 'appName')}>
          <svg viewBox="0 0 64 64" width="38" height="38"><rect width="64" height="64" rx="14" fill="#e8622a" /><rect x="12" y="18" width="40" height="28" rx="4" fill="#1b7f86" /><rect x="24" y="30" width="18" height="8" rx="1" fill="#f7f1ea" /></svg>
        </div>
        {rail.filter(r => r.show !== false).map(r => (
          <button key={r.id} className={'rail-btn' + (view === r.id ? ' on' : '')} onClick={() => setView(r.id)}>
            {r.icon}<span>{t(lang, r.key)}</span>
          </button>
        ))}
        <div className="rail-space" />
        <button className="rail-btn" onClick={async () => { await logout(); setProfile(null) }}><IconOut /><span>{t(lang, 'logout')}</span></button>
      </nav>

      <header className="top">
        <div className="brand">
          <b>{t(lang, 'appName')}</b>
          <span className="muted">{view === 'lesson' ? `${t(lang, 'unit')} ${lesson.no} · ${lesson.title}` : t(lang, 'appSub')}</span>
        </div>
        <div className="top-right">
          <div className="lang-switch">
            {LANGS.map(l => <button key={l.id} className={l.id === lang ? 'on' : ''} onClick={() => setLang(l.id)}>{l.label}</button>)}
          </div>
          <div className="progress-box">
            <div className="muted small">{profile.full_name || profile.username} · {t(lang, 'progress')}</div>
            <div className="bar"><div style={{ width: `${(doneCount / LESSONS.length) * 100}%` }} /></div>
            <b>{doneCount}/{LESSONS.length}</b>
          </div>
        </div>
      </header>

      <main className="main">
        {view === 'home' && <Home lang={lang} progress={progress} open={openLesson} name={profile.full_name || profile.username} />}
        {view === 'lesson' && (
          <div className="lesson-layout">
            <section className="stage">
              {!translated && <div className="translate-note">{t(lang, 'translationNote')}</div>}
              {tab === 'book' && <Book lesson={lesson} lang={lang} onDone={markBook} speaking={speaking} />}
              {tab === 'view3d' && <Viewer model={lessonId === '01' ? undefined : model} lang={lang} lite={lite} onDone={mark3d} />}
              {tab === 'practice' && <Practice key={lessonId} lesson={lesson} model={model} lang={lang} lite={lite} onDone={markPractice} />}
              {tab === 'guide' && <Guide lesson={lesson} lang={lang} onDone={markGuide} />}
              {tab === 'quiz' && <Quiz lesson={lesson} lang={lang} progress={progress[lessonId]} onSubmit={s => sendQuiz(lessonId, s)} />}
            </section>
            <aside className="panel">
              <div className="tabs">
                {TABS.map(tb => (
                  <button key={tb.id} className={'tab' + (tab === tb.id ? ' on' : '')} onClick={() => setTab(tb.id)}>
                    <span className={'dot ' + (progress[lessonId]?.parts[tb.id] ? 'g' : 'r')} />{t(lang, tb.key)}
                  </button>
                ))}
              </div>
              <div className="panel-body">
                <div className="panel-title">{t(lang, 'unit')} {lesson.no}</div>
                <h2>{lesson.title}</h2>
                {lesson.safety && <div className="safety-line small"><IconWarn size={18} /> {t(lang, 'safety')} ⚠️</div>}
                {tab === 'book' && (
                  <>
                    <button className="btn primary wide" onClick={listen}><IconSpeaker size={18} /> {speaking >= 0 ? t(lang, 'stop') : t(lang, 'listen')}</button>
                    <div className="toc-title">{t(lang, 'contents')}</div>
                    <ul className="toc">
                      {bookToc(lesson, lang).map(it => (
                        <li key={it.id}><a href={'#' + it.id} onClick={e => { e.preventDefault(); document.getElementById(it.id)?.scrollIntoView({ behavior: 'smooth' }) }}>{it.title}</a></li>
                      ))}
                    </ul>
                  </>
                )}
                {tab !== 'book' && (
                  <ul className="part-status">
                    {PART_KEYS.map(k => <li key={k}><span className={'dot ' + (progress[lessonId]?.parts[k] ? 'g' : 'r')} />{t(lang, PART_LABEL[k])}</li>)}
                  </ul>
                )}
                {tab === 'quiz' && <p className="muted small">{t(lang, 'quizRule')}</p>}
              </div>
            </aside>
            <footer className="strip">
              {LESSONS.map(l => {
                const p = progress[l.id]
                return (
                  <button key={l.id} className={'card-mini' + (l.id === lessonId ? ' on' : '')} onClick={() => openLesson(l.id, tab)}>
                    <span className="no">{l.no}</span>
                    <span className="nm">{l.short}</span>
                    <span className="seg5">{PART_KEYS.map(k => <i key={k} className={p?.parts[k] ? 'g' : ''} />)}</span>
                  </button>
                )
              })}
            </footer>
          </div>
        )}
        {view === 'catalog' && (
          <div className="full-stage"><Viewer lang={lang} lite={lite} kinds={hardwareKinds().filter(k => k !== 'uno')} /></div>
        )}
        {view === 'animation' && (
          <div className="anim-layout">
            <div className="anim-bar">
              <b>{t(lang, 'animation')}</b>
              <select value={animId} onChange={e => setAnimId(e.target.value)}>
                {LESSONS.filter(l => l.no >= 4).map(l => <option key={l.id} value={l.id}>{t(lang, 'unit')} {l.no} · {l.short}</option>)}
              </select>
            </div>
            <div className="full-stage">
              <Practice key={'anim' + animId} autoplay lesson={lessonText(lang, animId).text} model={lessonModel(animId)} lang={lang} lite={lite} onDone={() => {}} />
            </div>
          </div>
        )}
        {view === 'results' && <MyResults progress={progress} lang={lang} open={id => openLesson(id)} />}
        {view === 'staff' && staff && <Staff me={profile} lang={lang} />}
        {view === 'settings' && (
          <div className="page settings">
            <h1>{t(lang, 'settings')}</h1>
            <label>{t(lang, 'language')}
              <select value={lang} onChange={e => setLang(e.target.value as Lang)}>{LANGS.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}</select>
            </label>
            <label>{t(lang, 'speed')} <b>{rate.toFixed(1)}×</b>
              <input type="range" min={0.6} max={1.4} step={0.1} value={rate} onChange={e => setRate(+e.target.value)} />
            </label>
            <label>{t(lang, 'quality')}
              <select value={lite ? 'low' : 'high'} onChange={e => setLite(e.target.value === 'low')}>
                <option value="high">{t(lang, 'high')}</option><option value="low">{t(lang, 'low')}</option>
              </select>
            </label>
          </div>
        )}
      </main>
    </div>
  )
}

function Home({ lang, progress, open, name }: { lang: Lang; progress: ProgressMap; open: (id: string) => void; name: string }) {
  return (
    <div className="page home">
      <div className="hero">
        <div>
          <div className="muted">👋 {name}</div>
          <h1>{t(lang, 'appName')}</h1>
          <p>{t(lang, 'appSub')} · 24 {t(lang, 'lessons')}</p>
        </div>
      </div>
      <div className="cards">
        {LESSONS.map(l => {
          const p = progress[l.id]
          const n = partCount(p)
          return (
            <button key={l.id} className="lesson-card" onClick={() => open(l.id)}>
              <div className="lc-img"><img src={`/img/lessons/${l.id}.webp`} alt="" loading="lazy" onError={e => { (e.target as HTMLImageElement).style.visibility = 'hidden' }} /></div>
              <div className="lc-top"><span className="lc-no">{l.no}</span>{l.safety && <span title="⚠️">⚠️</span>}</div>
              <div className="lc-name">{l.short.replace(' ⚠️', '')}</div>
              <div className="lc-bar">{PART_KEYS.map(k => <i key={k} className={p?.parts[k] ? 'g' : 'r'} />)}</div>
              <div className="muted small">{n}/5 · {t(lang, 'best')} {p?.best_score ?? 0}/10 · {p?.attempts ?? 0}/3</div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
