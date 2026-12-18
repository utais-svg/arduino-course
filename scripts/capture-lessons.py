#!/usr/bin/env python3
"""จับภาพประกอบประจำบทจากฉาก 3D ของเราเอง → public/img/lessons/NN.webp
ใช้ตอนพัฒนาเท่านั้น: VITE_ALLOW_GUEST=1 npx vite --port 5179  แล้วรัน
  python3 scripts/capture-lessons.py 1 24
ต้องมี playwright (pip) และ Chrome
"""
import asyncio, json, sys
from pathlib import Path
from playwright.async_api import async_playwright
from PIL import Image
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public/img/lessons"; OUT.mkdir(parents=True, exist_ok=True)
TMP = Path("/tmp/lesson-cap"); TMP.mkdir(exist_ok=True)
HIDE = ".practice-card,.sim-panel,.stage-hud,.translate-note,.info-card{display:none!important}"
CHROME = "/usr/bin/google-chrome"

async def shot(pg, n):
    lid = f"{n:02d}"
    model = json.load(open(ROOT / f"src/content/models/lessons/{lid}.json", encoding="utf-8"))
    title = json.load(open(ROOT / f"src/content/text/th/lessons/{lid}.json", encoding="utf-8"))["short"]
    await pg.click(f".card-mini:has(.no:text-is('{n}'))")
    await pg.wait_for_timeout(400)
    if model["mode"] == "wire":
        await pg.click(".tab >> text=ลงมือทำ"); await pg.wait_for_timeout(2500)
        await pg.click("text=ดูตัวอย่าง")
        wires = sum(1 for s in model["steps"] if s["type"] == "wire")
        for _ in range(wires):
            await pg.click("text=ถัดไป ▶"); await pg.wait_for_timeout(250)
        await pg.click("button:has-text('อัปโหลด')"); await pg.wait_for_timeout(2600)
        # ให้วงจรมีอะไรเกิดขึ้นในภาพ
        for sel in [".sim-pulse >> text=แตะบัตร A", ".sim-pulse >> text=คนเดินเข้า"]:
            if await pg.locator(sel).count():
                await pg.click(sel); await pg.wait_for_timeout(500)
        if await pg.locator(".sim-keypad").count():
            for k in "12": await pg.click(f".sim-keypad >> text='{k}'"); await pg.wait_for_timeout(150)
        await pg.wait_for_timeout(700)
    target = ".stage canvas"
    if model["mode"] == "click":      # หน่วย 1: มุมใกล้ของบอร์ด
        await pg.click(".tab >> text=ลงมือทำ"); await pg.wait_for_timeout(3500)
    elif lid == "02":                 # หน่วย 2: หน้าจอ IDE จำลอง
        await pg.click(".tab >> text=ลงมือทำ"); await pg.wait_for_timeout(800)
        for _ in range(2): await pg.click("text=ดูตัวอย่าง") if await pg.locator("text=ดูตัวอย่าง").count() else None; await pg.click("text=ถัดไป ▶"); await pg.wait_for_timeout(300)
        target = ".mock-ide"
    elif model["mode"] == "choose":   # หน่วย 3: โค้ดตัวอย่าง
        await pg.click(".tab >> text=เนื้อหา"); await pg.wait_for_timeout(800)
        target = ".book-sec pre"
    await pg.add_style_tag(content=HIDE)
    await pg.wait_for_timeout(300)
    raw = TMP / f"{lid}.png"
    await pg.locator(target).first.screenshot(path=str(raw))
    im = Image.open(raw).convert("RGB")
    if target != ".stage canvas":  # วางบนพื้นครีมให้ได้สัดส่วน 16:10
        w, h = im.size; W = max(w + 80, int((h + 80) * 1.6)); H = int(W / 1.6)
        bg = Image.new("RGB", (W, H), (247, 241, 234)); bg.paste(im, ((W - w) // 2, max(0, (H - h) // 2))); im = bg
    w, h = im.size  # ตัดเป็น 16:10
    th = int(w * 10 / 16)
    if th < h:
        top = max(0, (h - th) // 2 - int(h * 0.04)); im = im.crop((0, top, w, top + th))
    im.resize((800, 500), Image.LANCZOS).save(OUT / f"{lid}.webp", "WEBP", quality=80)
    print(n, title, "ok", flush=True)

async def main(a, b):
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await br.new_page(viewport={"width": 1440, "height": 900})
        await pg.goto("http://localhost:5179/?capture"); await pg.wait_for_timeout(1500)
        await pg.click("text=รู้จักบอร์ด"); await pg.wait_for_timeout(500)
        for n in range(a, b + 1):
            try:
                await shot(pg, n)
            except Exception as e:
                print(n, "FAIL", str(e)[:200], flush=True)
            await pg.goto("http://localhost:5179/?capture"); await pg.wait_for_timeout(1200)
            await pg.click("text=รู้จักบอร์ด"); await pg.wait_for_timeout(400)
        await br.close()

if __name__ == "__main__":
    asyncio.run(main(int(sys.argv[1]), int(sys.argv[2])))
