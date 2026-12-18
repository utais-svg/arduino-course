// ห้องเรียน (ครู) / ผู้ดูแลระบบ (แอดมิน): จัดการบัญชี + ดูผลการเรียน
import { useCallback, useEffect, useMemo, useState } from 'react'
import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Profile, Role } from './auth'
import { LESSONS } from './content'
import { lessonDone, partCount, MAX_ATTEMPTS, type LessonProgress } from './progress'
import { AttemptChips } from './Quiz'
import type { Lang } from './i18n'

interface UserRow { id: string; username: string; full_name: string | null; role: Role; group_name: string | null; device_id: string | null; device_seen: string | null }
type Res = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

async function call(body: Record<string, unknown>): Promise<Res> {
  if (!supabase) throw new Error('ยังไม่ได้ตั้งค่า Supabase')
  const { data, error } = await supabase.functions.invoke('admin-users', { body })
  if (error) {
    if (error instanceof FunctionsFetchError) throw new Error('เรียก Edge Function "admin-users" ไม่ได้ — ยังไม่ได้ deploy ฟังก์ชัน หรือชื่อไม่ตรง')
    if (error instanceof FunctionsHttpError) {
      const ctx = error.context as Response | undefined
      let detail = ''
      try { detail = ctx && typeof ctx.json === 'function' ? (await ctx.json()).error : '' } catch { /* ignore */ }
      throw new Error(detail === 'forbidden' ? 'ไม่มีสิทธิ์ (forbidden) — ตรวจว่ารัน grant ใน setup.sql แล้ว และบัญชีนี้เป็น admin/teacher' : detail || error.message)
    }
    throw new Error(error.message)
  }
  if (data?.error) throw new Error(data.error)
  return data
}

const TH = {
  users: 'บัญชีผู้ใช้', results: 'ผลการเรียน', add: 'เพิ่มบัญชี', bulk: 'เพิ่มหลายบัญชี', search: 'ค้นหา', group: 'กลุ่ม/ห้อง', all: 'ทั้งหมด',
  name: 'ชื่อ-สกุล', role: 'บทบาท', device: 'เครื่อง', actions: 'จัดการ', save: 'บันทึก', cancel: 'ยกเลิก', resetPw: 'รีเซ็ตรหัส',
  resetDev: 'รีเซ็ตเครื่อง', del: 'ลบ', edit: 'แก้ไข', pwOnce: 'รหัสผ่าน (แสดงครั้งเดียว จดหรือพิมพ์แจกนักเรียน)', close: 'ปิด',
  bulkHelp: 'บรรทัดละ 1 คน: ชื่อผู้ใช้,ชื่อ-สกุล,กลุ่ม  เช่น  s6601,สมชาย ใจดี,ปวช.2/1  (ชื่อผู้ใช้ a-z 0-9 . _ - ยาว 3-32 ตัว)',
  csv: 'ดาวน์โหลด CSV', inUse: 'ใช้อยู่', free: 'ว่าง', confirmDel: 'ลบบัญชีนี้ถาวร? ผลการเรียนจะหายด้วย', units: 'หน่วยที่ผ่าน',
  passwordOpt: 'รหัสผ่าน (เว้นว่าง = สุ่มให้)', loading: 'กำลังโหลด…',
  scores: 'คะแนนแต่ละครั้ง', best: 'ดีที่สุด', left: 'สิทธิ์สอบเหลือ', resetQuiz: 'ให้สอบใหม่ (คืนสิทธิ์ 3 ครั้ง)',
  resetQuizNote: 'ประวัติคะแนนเดิมยังเก็บไว้ คะแนนดีที่สุดไม่ลดลง', clickCell: 'คลิกช่องคะแนนเพื่อดูคะแนนแต่ละครั้งและให้สอบใหม่',
}

export function Staff({ me }: { me: Profile; lang: Lang }) {
  const [tab, setTab] = useState<'users' | 'results'>('results')
  const [users, setUsers] = useState<UserRow[]>([])
  const [prog, setProg] = useState<Record<string, Record<string, LessonProgress>>>({})
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [q, setQ] = useState('')
  const [group, setGroup] = useState('')
  const [secret, setSecret] = useState<{ username: string; password: string }[] | null>(null)
  const [editing, setEditing] = useState<UserRow | null>(null)
  const [adding, setAdding] = useState<'one' | 'bulk' | null>(null)
  const [cell, setCell] = useState<{ u: UserRow; lessonId: string } | null>(null)

  const load = useCallback(async () => {
    setBusy(true); setErr('')
    try {
      const r = await call({ action: 'list' })
      setUsers(r.users)
      const { data, error } = await supabase!.from('lesson_progress').select('user_id, lesson_id, parts, best_score, attempts, scores')
      if (error) throw new Error(error.message)
      const m: Record<string, Record<string, LessonProgress>> = {}
      for (const x of data ?? []) (m[x.user_id] ??= {})[x.lesson_id] = { parts: x.parts ?? {}, best_score: x.best_score, attempts: x.attempts, scores: x.scores ?? [] }
      setProg(m)
    } catch (e) { setErr((e as Error).message) }
    setBusy(false)
  }, [])
  useEffect(() => { void load() }, [load])

  const groups = useMemo(() => [...new Set(users.map(u => u.group_name).filter(Boolean) as string[])].sort(), [users])
  const shown = users.filter(u => (!group || u.group_name === group) && (!q || (u.username + ' ' + (u.full_name ?? '')).toLowerCase().includes(q.toLowerCase())))
  const students = shown.filter(u => u.role === 'student')
  const canManage = (u: UserRow) => u.id !== me.id && (me.role === 'admin' || u.role === 'student')

  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(''); try { await fn() } catch (e) { setErr((e as Error).message) } setBusy(false) }

  const exportCsv = () => {
    const head = ['username', 'full_name', 'group', ...LESSONS.flatMap(l => [`U${l.no}_best`, `U${l.no}_attempts`]), 'units_done']
    const rows = students.map(u => {
      const p = prog[u.id] ?? {}
      return [u.username, u.full_name ?? '', u.group_name ?? '', ...LESSONS.flatMap(l => [String(p[l.id]?.best_score ?? 0), (p[l.id]?.scores ?? []).join(' | ')]), String(LESSONS.filter(l => lessonDone(p[l.id])).length)]
    })
    const csv = '\ufeff' + [head, ...rows].map(r => r.map(c => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    a.download = `arduino-results-${group || 'all'}.csv`; a.click()
  }

  return (
    <div className="page staff">
      <h1>{me.role === 'admin' ? 'ผู้ดูแลระบบ' : 'ห้องเรียน'}</h1>
      <div className="seg">
        <button className={tab === 'results' ? 'on' : ''} onClick={() => setTab('results')}>{TH.results}</button>
        <button className={tab === 'users' ? 'on' : ''} onClick={() => setTab('users')}>{TH.users}</button>
      </div>
      <div className="toolbar">
        <input placeholder={TH.search} value={q} onChange={e => setQ(e.target.value)} />
        <select value={group} onChange={e => setGroup(e.target.value)}>
          <option value="">{TH.group}: {TH.all}</option>
          {groups.map(g => <option key={g}>{g}</option>)}
        </select>
        {tab === 'users' && <><button className="btn" onClick={() => setAdding('one')}>+ {TH.add}</button><button className="btn ghost" onClick={() => setAdding('bulk')}>+ {TH.bulk}</button></>}
        {tab === 'results' && <button className="btn ghost" onClick={exportCsv}>{TH.csv}</button>}
        {busy && <span className="muted">{TH.loading}</span>}
      </div>
      {err && <div className="toast bad">{err}</div>}

      {tab === 'results' && <p className="muted small">{TH.clickCell}</p>}
      {tab === 'results' && (
        <div className="table-wrap">
          <table className="grid results">
            <thead><tr><th>{TH.name}</th><th>{TH.group}</th>{LESSONS.map(l => <th key={l.id} title={l.short}>{l.no}</th>)}<th>{TH.units}</th></tr></thead>
            <tbody>
              {students.map(u => {
                const p = prog[u.id] ?? {}
                return (
                  <tr key={u.id}>
                    <td><b>{u.full_name || u.username}</b><div className="muted small">{u.username}</div></td>
                    <td>{u.group_name}</td>
                    {LESSONS.map(l => {
                      const x = p[l.id]; const n = partCount(x)
                      return (
                        <td key={l.id} className={'cell click ' + (lessonDone(x) ? 'g' : n > 0 ? 'y' : 'r')} onClick={() => setCell({ u, lessonId: l.id })}
                          title={`${l.short}: ${n}/5 · ${TH.scores} ${(x?.scores ?? []).join(', ') || '–'}`}>
                          {x?.best_score ?? '–'}{x && x.attempts >= MAX_ATTEMPTS && <sup>🔒</sup>}
                        </td>
                      )
                    })}
                    <td><b>{LESSONS.filter(l => lessonDone(p[l.id])).length}</b>/{LESSONS.length}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'users' && (
        <div className="table-wrap">
          <table className="grid">
            <thead><tr><th>ชื่อผู้ใช้</th><th>{TH.name}</th><th>{TH.group}</th><th>{TH.role}</th><th>{TH.device}</th><th>{TH.actions}</th></tr></thead>
            <tbody>
              {shown.map(u => (
                <tr key={u.id}>
                  <td>{u.username}</td><td>{u.full_name}</td><td>{u.group_name}</td><td>{u.role}</td>
                  <td>{u.device_id ? <span className="chip">{TH.inUse}</span> : <span className="muted">{TH.free}</span>}</td>
                  <td className="acts">
                    {canManage(u) && <>
                      <button className="btn small ghost" onClick={() => setEditing(u)}>{TH.edit}</button>
                      <button className="btn small ghost" onClick={() => run(async () => { const r = await call({ action: 'reset_password', id: u.id }); setSecret([{ username: u.username, password: r.password }]) })}>{TH.resetPw}</button>
                      <button className="btn small ghost" disabled={!u.device_id} onClick={() => run(async () => { await call({ action: 'reset_device', id: u.id }); await load() })}>{TH.resetDev}</button>
                      <button className="btn small danger" onClick={() => confirm(TH.confirmDel) && run(async () => { await call({ action: 'delete', id: u.id }); await load() })}>{TH.del}</button>
                    </>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {adding === 'one' && <AddOne isAdmin={me.role === 'admin'} onClose={() => setAdding(null)} onSave={(f) => run(async () => {
        const r = await call({ action: 'create', ...f }); if (r.error) throw new Error(r.error)
        setSecret([{ username: r.username, password: r.password }]); setAdding(null); await load()
      })} />}
      {adding === 'bulk' && <AddBulk onClose={() => setAdding(null)} onSave={(rows) => run(async () => {
        const r = await call({ action: 'bulk', rows })
        setSecret(r.results.map((x: Res) => ({ username: x.username, password: x.error ? '✗ ' + x.error : x.password }))); setAdding(null); await load()
      })} />}
      {editing && <EditUser u={editing} isAdmin={me.role === 'admin'} onClose={() => setEditing(null)} onSave={(f) => run(async () => {
        await call({ action: 'update', id: editing.id, ...f }); setEditing(null); await load()
      })} />}
      {cell && (() => {
        const x = prog[cell.u.id]?.[cell.lessonId]
        const l = LESSONS.find(k => k.id === cell.lessonId)!
        return (
          <div className="modal" onClick={() => setCell(null)}><div className="modal-card" onClick={e => e.stopPropagation()}>
            <h3>{cell.u.full_name || cell.u.username} · หน่วย {l.no} {l.short}</h3>
            <div>{TH.scores}: <AttemptChips scores={x?.scores ?? []} lang="th" /></div>
            <div>{TH.best}: <b>{x?.best_score ?? 0}/10</b> · {TH.left}: <b>{MAX_ATTEMPTS - (x?.attempts ?? 0)}/{MAX_ATTEMPTS}</b></div>
            {canManage(cell.u) && (
              <>
                <button className="btn primary" disabled={!x || x.attempts === 0} onClick={() => run(async () => { await call({ action: 'reset_quiz', id: cell.u.id, lesson_id: cell.lessonId }); setCell(null); await load() })}>{TH.resetQuiz}</button>
                <p className="muted small">{TH.resetQuizNote}</p>
              </>
            )}
            <button className="btn ghost" onClick={() => setCell(null)}>{TH.close}</button>
          </div></div>
        )
      })()}
      {secret && (
        <div className="modal"><div className="modal-card">
          <h3>{TH.pwOnce}</h3>
          <table className="grid"><tbody>{secret.map(s => <tr key={s.username}><td>{s.username}</td><td><code>{s.password}</code></td></tr>)}</tbody></table>
          <button className="btn primary" onClick={() => setSecret(null)}>{TH.close}</button>
        </div></div>
      )}
    </div>
  )
}

function AddOne({ isAdmin, onClose, onSave }: { isAdmin: boolean; onClose: () => void; onSave: (f: Res) => void }) {
  const [f, setF] = useState({ username: '', full_name: '', group_name: '', role: 'student', password: '' })
  return (
    <div className="modal"><form className="modal-card" onSubmit={e => { e.preventDefault(); onSave(f) }}>
      <h3>{TH.add}</h3>
      <label>ชื่อผู้ใช้<input required pattern="[a-z0-9._\-]{3,32}" value={f.username} onChange={e => setF({ ...f, username: e.target.value.toLowerCase() })} /></label>
      <label>{TH.name}<input value={f.full_name} onChange={e => setF({ ...f, full_name: e.target.value })} /></label>
      <label>{TH.group}<input value={f.group_name} onChange={e => setF({ ...f, group_name: e.target.value })} /></label>
      {isAdmin && <label>{TH.role}<select value={f.role} onChange={e => setF({ ...f, role: e.target.value })}><option value="student">student</option><option value="teacher">teacher</option><option value="admin">admin</option></select></label>}
      <label>{TH.passwordOpt}<input type="text" minLength={6} value={f.password} onChange={e => setF({ ...f, password: e.target.value })} /></label>
      <div className="row"><button className="btn primary">{TH.save}</button><button type="button" className="btn ghost" onClick={onClose}>{TH.cancel}</button></div>
    </form></div>
  )
}

function AddBulk({ onClose, onSave }: { onClose: () => void; onSave: (rows: Res[]) => void }) {
  const [txt, setTxt] = useState('')
  const rows = txt.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const [username, full_name, group_name] = l.split(/[,\t]/).map(s => s?.trim()); return { username, full_name, group_name } })
  return (
    <div className="modal"><form className="modal-card wide" onSubmit={e => { e.preventDefault(); onSave(rows) }}>
      <h3>{TH.bulk}</h3>
      <p className="muted small">{TH.bulkHelp}</p>
      <textarea rows={10} value={txt} onChange={e => setTxt(e.target.value)} />
      <div className="row"><button className="btn primary" disabled={!rows.length}>{TH.save} ({rows.length})</button><button type="button" className="btn ghost" onClick={onClose}>{TH.cancel}</button></div>
    </form></div>
  )
}

function EditUser({ u, isAdmin, onClose, onSave }: { u: UserRow; isAdmin: boolean; onClose: () => void; onSave: (f: Res) => void }) {
  const [f, setF] = useState({ full_name: u.full_name ?? '', group_name: u.group_name ?? '', role: u.role })
  return (
    <div className="modal"><form className="modal-card" onSubmit={e => { e.preventDefault(); onSave(f) }}>
      <h3>{TH.edit}: {u.username}</h3>
      <label>{TH.name}<input value={f.full_name} onChange={e => setF({ ...f, full_name: e.target.value })} /></label>
      <label>{TH.group}<input value={f.group_name} onChange={e => setF({ ...f, group_name: e.target.value })} /></label>
      {isAdmin && <label>{TH.role}<select value={f.role} onChange={e => setF({ ...f, role: e.target.value as Role })}><option value="student">student</option><option value="teacher">teacher</option><option value="admin">admin</option></select></label>}
      <div className="row"><button className="btn primary">{TH.save}</button><button type="button" className="btn ghost" onClick={onClose}>{TH.cancel}</button></div>
    </form></div>
  )
}
