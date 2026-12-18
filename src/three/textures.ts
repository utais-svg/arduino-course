import * as THREE from 'three'

const cache = new Map<string, THREE.CanvasTexture>()

/** สร้าง texture จาก canvas (เก็บแคชตาม key) */
export function canvasTexture(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const hit = cache.get(key)
  if (hit) return hit
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const g = c.getContext('2d')!
  draw(g, w, h)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  cache.set(key, tex)
  return tex
}

export const FONT = '"IBM Plex Sans Thai", "Prompt", sans-serif'

/** ป้ายข้อความบนแผ่น PCB ของโมดูล: ชื่อขาด้านล่าง ชื่อรุ่นด้านบน */
export function moduleSilk(key: string, wCm: number, dCm: number, color: string, title: string, pins: string[], pinX: (i: number) => number) {
  const ppc = 120
  return canvasTexture('silk:' + key, Math.round(wCm * ppc), Math.round(dCm * ppc), (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h)
    g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 3
    g.strokeRect(6, 6, w - 12, h - 12)
    g.fillStyle = '#f4f1e8'
    g.textAlign = 'center'
    g.font = `600 ${Math.round(ppc * 0.2)}px ${FONT}`
    g.fillText(title, w / 2, h - ppc * 0.18)
    g.font = `700 ${Math.round(ppc * 0.17)}px ${FONT}`
    pins.forEach((p, i) => {
      const x = (pinX(i) + wCm / 2) * ppc
      g.fillText(p === '-' ? '−' : p, x, ppc * 0.58)
    })
  })
}
