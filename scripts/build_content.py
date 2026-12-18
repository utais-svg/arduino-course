#!/usr/bin/env python3
"""แปลงเนื้อหาหน่วยการเรียน (markdown ใน content-src/uNN.md) เป็น JSON ที่เว็บใช้
ผลลัพธ์: src/content/text/th/lessons/NN.json
รัน: python3 scripts/build_content.py
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "content-src"
OUT = ROOT / "src/content/text/th/lessons"
OUT.mkdir(parents=True, exist_ok=True)

SHORT = {1:"รู้จักบอร์ด",2:"ติดตั้ง IDE",3:"โครงสร้างโปรแกรม",4:"LED กะพริบ",5:"ไฟวิ่ง",6:"สวิตช์",
 7:"VR และ LDR",8:"PWM หรี่ไฟ",9:"Serial Monitor",10:"Buzzer",11:"Servo",12:"อัลตราโซนิก",13:"DHT11",
 14:"LCD I2C",15:"Relay ⚠️",16:"โปรเจกต์รวม",17:"RFID อ่านบัตร",18:"RFID เปิดปิดไฟ",19:"ไฟอัตโนมัติ ⚠️",
 20:"นับคนเข้าออก",21:"Keypad",22:"Smart Farm",23:"แก๊ส/ควัน ⚠️",24:"Bluetooth"}

KINDS = [("จุดประสงค์","objectives"),("อุปกรณ์ที่ใช้","parts"),("การต่อวงจร","wiring"),("โค้ด","code"),
 ("ขั้นตอนลงมือทำ","steps"),("ปัญหาที่พบ","trouble"),("ข้อควรระวัง","caution"),("เกร็ด","tip"),
 ("สรุป","summary"),("คำศัพท์","terms"),("แบบทดสอบ","quiz"),("แบบฝึกหัด","exercise"),("ติดตั้งไลบรารี","install")]

def unesc(t):
    """ตัดเครื่องหมาย \\ ของ markdown ออก สำหรับข้อความที่แสดงเป็นตัวอักษรธรรมดา"""
    return re.sub(r"\\([\\`*_{}\[\]()#+\-.!~<>|])", r"\1", t)

def kind_of(title):
    for k, v in KINDS:
        if title.startswith(k):
            return v
    return "topic"

def parse_quiz(md):
    qs = []
    for line in md.splitlines():
        m = re.match(r"^\d+\.\s+(.*?)\s+—\s+(.*)$", line.strip())
        if not m:
            continue
        q, rest = m.group(1), m.group(2)
        opts, ans = [], -1
        for i, part in enumerate(rest.split(" · ")):
            p = part.strip()
            if "✔" in p:
                ans = i
            p = p.replace("**", "").replace("✔", "").strip()
            p = re.sub(r"^[กขคง]\.\s*", "", p)
            opts.append(p)
        if len(opts) != 4 or ans < 0:
            raise SystemExit(f"quiz parse error: {line}")
        qs.append({"q": unesc(q), "options": [unesc(o) for o in opts], "answer": ans})
    return qs

def parse_table(md):
    rows = [l for l in md.splitlines() if l.strip().startswith("|")]
    out = []
    for r in rows:
        cells = [c.strip() for c in r.strip().strip("|").split("|")]
        if all(re.fullmatch(r"-{3,}", c) for c in cells):
            continue
        out.append([unesc(c) for c in cells])
    return out

def list_items(md):
    return [unesc(re.sub(r"^(\d+\.|-)\s+", "", l.strip())) for l in md.splitlines() if re.match(r"^\s*(\d+\.|-)\s+", l)]

def build(n):
    text = (SRC / f"u{n:02d}.md").read_text(encoding="utf-8")
    lines = text.splitlines()
    title = re.sub(r"^#\s+หน่วยที่\s+\d+\s+", "", lines[0]).strip()
    body = "\n".join(lines[1:])
    parts = re.split(r"^## (.+)$", body, flags=re.M)
    head, rest = parts[0], parts[1:]
    intro = unesc(re.sub(r"\*\*บทนำ:\*\*\s*", "", head).strip())
    lesson = {"id": f"{n:02d}", "no": n, "title": title, "short": SHORT[n],
              "safety": "⚠️" in lines[0], "intro": intro, "sections": []}
    for i in range(0, len(rest), 2):
        t, md = rest[i].strip(), rest[i + 1].strip()
        k = kind_of(t)
        if k == "objectives":
            lesson["objectives"] = list_items(md)
        elif k == "quiz":
            lesson["quiz"] = parse_quiz(md)
        elif k == "terms":
            lesson["terms"] = parse_table(md)[1:]
        elif k == "exercise":
            lesson["exercises"] = list_items(md)
        else:
            sec = {"title": t, "kind": k, "md": md}
            if k == "steps":
                lesson["steps"] = list_items(md)
            if k == "code":
                m = re.search(r"```(\w*)\n(.*?)```", md, re.S)
                if m:
                    lesson["code"] = m.group(2).rstrip()
            if k == "summary":
                lesson["summary"] = md
            lesson["sections"].append(sec)
    # ตรวจความครบ
    assert len(lesson.get("quiz", [])) == 10, f"unit {n}: quiz {len(lesson.get('quiz', []))}"
    assert lesson.get("objectives"), f"unit {n}: no objectives"
    if lesson["safety"]:
        assert "⚠️" in text.split("## จุดประสงค์")[0] + "".join(s["md"] for s in lesson["sections"]), f"unit {n}: safety line"
    (OUT / f"{n:02d}.json").write_text(json.dumps(lesson, ensure_ascii=False, indent=1), encoding="utf-8")
    return lesson

if __name__ == "__main__":
    idx = []
    for n in range(1, 25):
        l = build(n)
        idx.append({"id": l["id"], "no": n, "short": l["short"], "safety": l["safety"]})
        print(n, l["short"], len(l["sections"]), "sections,", len(l.get("steps", [])), "steps")
    (OUT.parent.parent / "index.json").write_text(json.dumps(idx, ensure_ascii=False, indent=1), encoding="utf-8")
    import subprocess
    subprocess.run([sys.executable, str(ROOT / "scripts/practice.py")], check=True)
