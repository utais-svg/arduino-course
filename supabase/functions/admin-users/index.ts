// Edge Function: admin-users — จัดการบัญชีผู้ใช้ (ระบบปิด)
// admin = จัดการได้ทุกบัญชี, teacher = จัดการได้เฉพาะนักเรียน
// actions: list, create, bulk, update, reset_password, reset_device, reset_quiz, delete
// คีย์ฝั่งเซิร์ฟเวอร์อ่านจากตัวแปรที่ Supabase ใส่ให้อัตโนมัติ — ห้ามนำคีย์นี้ไปไว้ในโค้ดเว็บ
import { createClient } from 'npm:@supabase/supabase-js@2'

const LOGIN_DOMAIN = 'arduinolab.example.com' // ต้องตรงกับ src/auth.ts
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

function serviceKey(): string {
  const k = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (k) return k
  const multi = Deno.env.get('SUPABASE_SECRET_KEYS')
  if (multi) {
    try {
      const obj = JSON.parse(multi)
      return obj.default ?? Object.values(obj)[0]
    } catch { /* ignore */ }
  }
  throw new Error('missing service key')
}

function randomPassword(len = 8) {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789'
  const buf = new Uint32Array(len)
  crypto.getRandomValues(buf)
  return Array.from(buf, n => abc[n % abc.length]).join('')
}
const USER_RE = /^[a-z0-9._-]{3,32}$/
type Role = 'admin' | 'teacher' | 'student'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const url = Deno.env.get('SUPABASE_URL')!
    const auth = req.headers.get('Authorization') ?? ''
    const token = auth.replace(/^Bearer\s+/i, '')
    const admin = createClient(url, serviceKey(), { auth: { persistSession: false } })
    const { data: who, error: whoErr } = await admin.auth.getUser(token)
    if (whoErr || !who.user) return json({ error: 'unauthorized' }, 401)
    const { data: me } = await admin.from('profiles').select('id, role').eq('id', who.user.id).single()
    const myRole = me?.role as Role | undefined
    if (myRole !== 'admin' && myRole !== 'teacher') return json({ error: 'forbidden' }, 403)

    const body = await req.json().catch(() => ({}))
    const action = body.action as string

    // ตรวจว่าผู้เรียกจัดการบัญชีเป้าหมายได้ไหม
    async function canManage(id: string) {
      if (!id || id === me!.id) return false
      const { data: t } = await admin.from('profiles').select('role').eq('id', id).single()
      if (!t) return false
      return myRole === 'admin' || t.role === 'student'
    }
    async function createOne(u: { username: string; full_name?: string; group_name?: string; role?: Role; password?: string }) {
      const username = String(u.username ?? '').trim().toLowerCase()
      if (!USER_RE.test(username)) return { username, error: 'invalid_username' }
      const role: Role = myRole === 'admin' && (u.role === 'teacher' || u.role === 'admin') ? u.role : 'student'
      const password = u.password && String(u.password).length >= 6 ? String(u.password) : randomPassword()
      const { data, error } = await admin.auth.admin.createUser({
        email: `${username}@${LOGIN_DOMAIN}`, password, email_confirm: true, user_metadata: { full_name: u.full_name ?? null },
      })
      if (error || !data.user) return { username, error: error?.message ?? 'create_failed' }
      await admin.from('profiles').upsert({ id: data.user.id, username, full_name: u.full_name ?? null, group_name: u.group_name ?? null, role })
      return { username, password, id: data.user.id }
    }

    switch (action) {
      case 'list': {
        const { data, error } = await admin.from('profiles')
          .select('id, username, full_name, role, group_name, device_id, device_seen, created_at').order('username')
        if (error) return json({ error: error.message }, 500)
        return json({ users: data })
      }
      case 'create':
        return json(await createOne(body))
      case 'bulk': {
        const rows = Array.isArray(body.rows) ? body.rows.slice(0, 200) : []
        const out = []
        for (const r of rows) out.push(await createOne({ ...r, role: 'student' }))
        return json({ results: out })
      }
      case 'update': {
        if (!(await canManage(body.id))) return json({ error: 'forbidden' }, 403)
        const patch: Record<string, unknown> = { full_name: body.full_name ?? null, group_name: body.group_name ?? null }
        if (myRole === 'admin' && ['admin', 'teacher', 'student'].includes(body.role)) patch.role = body.role
        const { error } = await admin.from('profiles').update(patch).eq('id', body.id)
        return error ? json({ error: error.message }, 500) : json({ ok: true })
      }
      case 'reset_password': {
        if (!(await canManage(body.id))) return json({ error: 'forbidden' }, 403)
        const password = randomPassword()
        const { error } = await admin.auth.admin.updateUserById(body.id, { password })
        return error ? json({ error: error.message }, 500) : json({ password })
      }
      case 'reset_device': {
        if (!(await canManage(body.id))) return json({ error: 'forbidden' }, 403)
        const { error } = await admin.from('profiles').update({ device_id: null }).eq('id', body.id)
        return error ? json({ error: error.message }, 500) : json({ ok: true })
      }
      case 'reset_quiz': {
        // คืนสิทธิ์สอบ 3 ครั้งของหน่วยนั้น (ประวัติคะแนนและคะแนนดีที่สุดยังอยู่)
        if (!(await canManage(body.id))) return json({ error: 'forbidden' }, 403)
        if (!/^[0-9]{2}$/.test(String(body.lesson_id))) return json({ error: 'bad_lesson' }, 400)
        const { error } = await admin.from('lesson_progress').update({ attempts: 0 }).eq('user_id', body.id).eq('lesson_id', body.lesson_id)
        return error ? json({ error: error.message }, 500) : json({ ok: true })
      }
      case 'delete': {
        if (!(await canManage(body.id))) return json({ error: 'forbidden' }, 403)
        const { error } = await admin.auth.admin.deleteUser(body.id)
        return error ? json({ error: error.message }, 500) : json({ ok: true })
      }
      default:
        return json({ error: 'unknown_action' }, 400)
    }
  } catch (e) {
    return json({ error: String((e as Error).message ?? e) }, 500)
  }
})
