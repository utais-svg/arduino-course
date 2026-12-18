import { useState } from 'react'
import { login, type Profile } from './auth'
import { supabase } from './supabase'
import { LANGS, t, type Lang } from './i18n'

export function Login({ lang, setLang, onLogin, notice }: { lang: Lang; setLang: (l: Lang) => void; onLogin: (p: Profile) => void; notice?: string }) {
  const [u, setU] = useState('')
  const [p, setP] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(notice ?? '')
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setErr('')
    const r = await login(u, p)
    setBusy(false)
    if (r.ok) onLogin(r.profile)
    else setErr(t(lang, r.reason === 'device' ? 'deviceTaken' : r.reason === 'backend' ? 'noBackend' : 'loginFail'))
  }
  return (
    <div className="login-page">
      <div className="lang-switch top-right">
        {LANGS.map(l => <button key={l.id} className={l.id === lang ? 'on' : ''} onClick={() => setLang(l.id)}>{l.label}</button>)}
      </div>
      <form className="login-card" onSubmit={submit}>
        <img src="/img/logo-bs.webp" alt="BS Multimedia" className="login-logo" onError={e => { (e.target as HTMLImageElement).style.display = 'none' }} />
        <div className="login-mark">
          <svg viewBox="0 0 64 64" width="56" height="56"><rect width="64" height="64" rx="14" fill="#e8622a" /><rect x="12" y="18" width="40" height="28" rx="4" fill="#1b7f86" /><rect x="24" y="30" width="18" height="8" rx="1" fill="#f7f1ea" /></svg>
        </div>
        <h1>{t(lang, 'appName')}</h1>
        <p className="muted">{t(lang, 'appSub')}</p>
        {!supabase && <div className="toast bad">{t(lang, 'noBackend')}</div>}
        <label>{t(lang, 'username')}<input value={u} onChange={e => setU(e.target.value)} autoComplete="username" autoCapitalize="none" required /></label>
        <label>{t(lang, 'password')}<input type="password" value={p} onChange={e => setP(e.target.value)} autoComplete="current-password" required /></label>
        {err && <div className="toast bad">{err}</div>}
        <button className="btn primary big" disabled={busy || !supabase}>{busy ? '…' : t(lang, 'login')}</button>
        <p className="muted small">{t(lang, 'closedSystem')}</p>
      </form>
      <footer className="login-foot">ห้างหุ้นส่วนจำกัด บีเอส มัลติมีเดีย 300 หมู่ 5 ตำบลไผ่ขวาง อำเภอเมือง จังหวัดสุพรรณบุรี 72000</footer>
    </div>
  )
}
