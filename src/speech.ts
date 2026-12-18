// เสียงบรรยาย: ใช้ไฟล์ public/audio/<lang>/<lesson>/<n>.mp3 ถ้ามี ไม่งั้นใช้เสียงของเบราว์เซอร์
import type { Lang } from './i18n'

const LOCALE: Record<Lang, string> = { th: 'th-TH', en: 'en-US', zh: 'zh-CN' }
let audio: HTMLAudioElement | null = null
let stopFlag = 0

export function stopSpeech() {
  stopFlag++
  if (audio) { audio.pause(); audio = null }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
}

function pickVoice(lang: Lang): SpeechSynthesisVoice | undefined {
  const vs = window.speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith(LOCALE[lang].slice(0, 2)))
  return vs.find(v => /natural|online|neural/i.test(v.name)) ?? vs[0]
}

function speakTTS(text: string, lang: Lang, rate: number): Promise<void> {
  return new Promise(res => {
    if (!('speechSynthesis' in window)) return res()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = LOCALE[lang]
    const v = pickVoice(lang); if (v) u.voice = v
    u.rate = rate
    u.onend = () => res(); u.onerror = () => res()
    window.speechSynthesis.speak(u)
  })
}

function playFile(src: string): Promise<boolean> {
  return new Promise(res => {
    const a = new Audio(src)
    audio = a
    a.onended = () => res(true)
    a.onerror = () => res(false)
    a.play().catch(() => res(false))
  })
}

/** อ่านเป็นตอน ๆ (ตอน n ใช้ไฟล์ n.mp3 ถ้ามี) onPart บอกว่ากำลังอ่านตอนไหน */
export async function narrate(lang: Lang, lessonId: string, parts: string[], rate: number, onPart?: (i: number) => void) {
  stopSpeech()
  const my = stopFlag
  for (let i = 0; i < parts.length; i++) {
    if (my !== stopFlag) return
    onPart?.(i)
    const ok = await playFile(`/audio/${lang}/${lessonId}/${i + 1}.mp3`)
    if (my !== stopFlag) return
    if (!ok) await speakTTS(parts[i], lang, rate)
  }
  onPart?.(-1)
}

export function sayOnce(text: string, lang: Lang, rate = 1) {
  stopSpeech()
  void speakTTS(text, lang, rate)
}

/** ทำข้อความ markdown ให้อ่านออกเสียงได้ (ตัดสัญลักษณ์/โค้ด/ตาราง) */
export function plain(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, '')
    .replace(/^\|.*\|$/gm, '')
    .replace(/[*_`>#|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}
