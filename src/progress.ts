// สถานะเขียว/แดงรายส่วนของแต่ละหน่วย — เก็บใน lesson_progress.parts (jsonb)
import { supabase } from './supabase'

export type PartKey = 'book' | 'view3d' | 'practice' | 'guide' | 'quiz'
export const PART_KEYS: PartKey[] = ['book', 'view3d', 'practice', 'guide', 'quiz']
export const MAX_ATTEMPTS = 3
export interface LessonProgress { parts: Partial<Record<PartKey, boolean>>; best_score: number; attempts: number; scores: number[] }
export type ProgressMap = Record<string, LessonProgress>

const empty = (): LessonProgress => ({ parts: {}, best_score: 0, attempts: 0, scores: [] })

export async function loadProgress(userId: string): Promise<ProgressMap> {
  const map: ProgressMap = {}
  if (!supabase) return map
  const { data } = await supabase.from('lesson_progress').select('lesson_id, parts, best_score, attempts, scores').eq('user_id', userId)
  for (const r of data ?? []) map[r.lesson_id] = { parts: r.parts ?? {}, best_score: r.best_score ?? 0, attempts: r.attempts ?? 0, scores: r.scores ?? [] }
  return map
}

export async function saveProgress(userId: string, lessonId: string, p: LessonProgress) {
  if (!supabase) return
  await supabase.from('lesson_progress').upsert(
    // คะแนนสอบส่งผ่าน submitQuiz() เท่านั้น (ฐานข้อมูลไม่ยอมให้แก้จากตรงนี้)
    { user_id: userId, lesson_id: lessonId, parts: p.parts, updated_at: new Date().toISOString() },
    { onConflict: 'user_id,lesson_id' },
  )
}

export function lessonDone(p?: LessonProgress) { return !!p && PART_KEYS.every(k => p.parts[k]) }
export function partCount(p?: LessonProgress) { return p ? PART_KEYS.filter(k => p.parts[k]).length : 0 }
export function withPart(p: LessonProgress | undefined, k: PartKey): LessonProgress {
  const b = p ?? empty()
  return { ...b, parts: { ...b.parts, [k]: true } }
}
/** บันทึกผลสอบ 1 ครั้ง (ฐานข้อมูลตรวจสิทธิ์ 3 ครั้งและเก็บคะแนนทุกครั้ง) */
export async function submitQuiz(lessonId: string, score: number): Promise<LessonProgress | 'no_attempts' | null> {
  if (!supabase) return null
  const { data, error } = await supabase.rpc('submit_quiz', { p_lesson: lessonId, p_score: score })
  if (error) return error.message.includes('no_attempts_left') ? 'no_attempts' : null
  return { parts: data.parts ?? {}, best_score: data.best_score, attempts: data.attempts, scores: data.scores ?? [] }
}
/** โหมดทดสอบในเครื่อง (DEV) ใช้กติกาเดียวกัน */
export function withQuiz(p: LessonProgress | undefined, score: number): LessonProgress {
  const b = p ?? empty()
  if (b.attempts >= MAX_ATTEMPTS) return b
  const best = Math.max(b.best_score, score)
  return { parts: { ...b.parts, quiz: b.parts.quiz || best >= 7 }, best_score: best, attempts: b.attempts + 1, scores: [...b.scores, score] }
}
export const attemptsLeft = (p?: LessonProgress) => MAX_ATTEMPTS - (p?.attempts ?? 0)
