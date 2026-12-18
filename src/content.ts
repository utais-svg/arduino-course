// โหลดเนื้อหาจากไฟล์ JSON (เขียนด้วย scripts/*.py) — ห้ามเขียนเนื้อหาไว้ในคอมโพเนนต์
import type { Lang } from './i18n'

export interface QuizQ { q: string; options: string[]; answer: number }
export interface Section { title: string; kind: string; md: string }
export interface LessonText {
  id: string; no: number; title: string; short: string; safety: boolean
  intro: string; objectives: string[]; sections: Section[]
  steps?: string[]; code?: string; summary?: string
  terms?: string[][]; exercises?: string[]; quiz: QuizQ[]
  practice: { prompts: string[]; explain?: string[]; options?: string[][] }
}
export interface PartPlace { id: string; kind: string; label: string; pos: [number, number]; color?: string }
export type Step =
  | { type: 'wire'; from: string; to: string }
  | { type: 'upload' }
  | { type: 'click'; target: string }
  | { type: 'choose'; answer: number }
export interface LessonModel { mode: 'wire' | 'click' | 'choose'; parts: PartPlace[]; steps: Step[]; sim: string | null }
export interface LessonIndex { id: string; no: number; short: string; safety: boolean }

const texts = import.meta.glob('./content/text/*/lessons/*.json', { eager: true, import: 'default' }) as Record<string, LessonText>
const models = import.meta.glob('./content/models/lessons/*.json', { eager: true, import: 'default' }) as Record<string, LessonModel>
const hw = import.meta.glob('./content/text/*/hardware.json', { eager: true, import: 'default' }) as Record<string, Record<string, HardwareText>>
import indexJson from './content/text/index.json'

export interface HardwareText { name: string; desc: string; pins?: string; catalog?: boolean }
export const LESSONS: LessonIndex[] = indexJson as LessonIndex[]

/** ข้อความบทเรียน: ถ้ายังไม่มีภาษาที่เลือก ใช้ภาษาไทยแทน (translated=false) */
export function lessonText(lang: Lang, id: string): { text: LessonText; translated: boolean } {
  const own = texts[`./content/text/${lang}/lessons/${id}.json`]
  if (own) return { text: own, translated: true }
  return { text: texts[`./content/text/th/lessons/${id}.json`], translated: lang === 'th' }
}
export function lessonModel(id: string): LessonModel {
  return models[`./content/models/lessons/${id}.json`]
}
export function hardwareText(lang: Lang, kind: string): HardwareText | undefined {
  return hw[`./content/text/${lang}/hardware.json`]?.[kind] ?? hw['./content/text/th/hardware.json']?.[kind]
}
export function hardwareKinds(): string[] {
  const all = hw['./content/text/th/hardware.json'] ?? {}
  return Object.keys(all).filter(k => all[k].catalog)
}
