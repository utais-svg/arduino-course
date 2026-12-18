import { supabase } from './supabase'

/** ชื่อผู้ใช้ที่ไม่มี @ จะต่อท้ายด้วยโดเมนนี้ (ต้องตรงกับ supabase/functions/admin-users) */
export const LOGIN_DOMAIN = 'arduinolab.example.com'
export type Role = 'admin' | 'teacher' | 'student'
export interface Profile { id: string; username: string; full_name: string | null; role: Role; group_name: string | null }

export function toEmail(username: string) {
  const u = username.trim().toLowerCase()
  return u.includes('@') ? u : `${u}@${LOGIN_DOMAIN}`
}

export function deviceId(): string {
  let id = localStorage.getItem('ac-device')
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem('ac-device', id)
  }
  return id
}

export type LoginResult = { ok: true; profile: Profile } | { ok: false; reason: 'fail' | 'device' | 'backend' }

export async function login(username: string, password: string): Promise<LoginResult> {
  if (!supabase) return { ok: false, reason: 'backend' }
  const { error } = await supabase.auth.signInWithPassword({ email: toEmail(username), password })
  if (error) return { ok: false, reason: 'fail' }
  const { data: claimed, error: e2 } = await supabase.rpc('claim_session', { p_device: deviceId() })
  if (e2 || claimed !== true) {
    await supabase.auth.signOut()
    return { ok: false, reason: e2 ? 'backend' : 'device' }
  }
  const p = await loadProfile()
  if (!p) { await supabase.auth.signOut(); return { ok: false, reason: 'backend' } }
  return { ok: true, profile: p }
}

export async function loadProfile(): Promise<Profile | null> {
  if (!supabase) return null
  const { data: u } = await supabase.auth.getUser()
  if (!u.user) return null
  const { data } = await supabase.from('profiles').select('id, username, full_name, role, group_name').eq('id', u.user.id).single()
  return (data as Profile) ?? null
}

/** true = ยังเป็นเครื่องที่ถือสิทธิ์อยู่ */
export async function checkSession(): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.rpc('check_session', { p_device: deviceId() })
  if (error) return true // เครือข่ายมีปัญหาชั่วคราว ไม่บังคับออก
  return data === true
}

export async function logout() {
  if (!supabase) return
  await supabase.rpc('release_session', { p_device: deviceId() })
  await supabase.auth.signOut()
}
