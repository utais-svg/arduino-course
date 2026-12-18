#!/usr/bin/env python3
"""ขั้นฝึก "ลงมือทำ" ของแต่ละหน่วย (ข้อมูล ไม่ใช่โค้ด)
ผลลัพธ์: src/content/models/lessons/NN.json  และข้อความ prompts ลงใน text/th/lessons/NN.json (practice)
- parts: อุปกรณ์บนโต๊ะ (kind ต้องมีใน src/parts.ts)
- wires: [ "<partId>.<ขา>", "<ขา Arduino>" ]  ขา Arduino: D0-D13, A0-A5, 5V, 3V3, GND, VIN
- sim: ชื่อโปรแกรมจำลองใน src/sims.ts
- กรณีหน่วย 1-3 ใช้ขั้นแบบ click / choose
รัน: python3 scripts/practice.py  (รัน build_content.py ก่อน)
"""
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
M = ROOT / "src/content/models/lessons"; M.mkdir(parents=True, exist_ok=True)
T = ROOT / "src/content/text/th/lessons"

def P(id, kind, label, x, z=0.0, color=None):
    d = {"id": id, "kind": kind, "label": label, "pos": [x, z]}
    if color: d["color"] = color
    return d

def power(pid):  # VCC + GND
    return [[f"{pid}.VCC", "5V"], [f"{pid}.GND", "GND"]]

U = {}
U[4] = dict(parts=[P("led1","led","LED + R 220Ω",0,0,"red")], wires=[["led1.+","D13"],["led1.-","GND"]], sim="blink")
U[5] = dict(parts=[P(f"led{i}","led",f"LED {i}",-2.1+i*0.6-0.6,0,c) for i,c in zip(range(1,9),["red","yellow","green","blue"]*2)],
            wires=[[f"led{i}.+",f"D{i+1}"] for i in range(1,9)]+[[f"led{i}.-","GND"] for i in range(1,9)], sim="chase")
U[6] = dict(parts=[P("btn","button_pd","สวิตช์ + R 10kΩ",-0.8),P("led1","led","LED + R 220Ω",0.8,0,"red")],
            wires=[["btn.5V","5V"],["btn.OUT","D2"],["btn.GND","GND"],["led1.+","D13"],["led1.-","GND"]], sim="button_toggle")
U[7] = dict(parts=[P("ldr","ldr","LDR + R 10kΩ",-0.8),P("led1","led","LED + R 220Ω",0.8,0,"yellow")],
            wires=[["ldr.VCC","5V"],["ldr.AO","A0"],["ldr.GND","GND"],["led1.+","D13"],["led1.-","GND"]], sim="night_light")
U[8] = dict(parts=[P("vr","pot","ตัวต้านทานปรับค่า 10kΩ",-0.8),P("led1","led","LED + R 220Ω",0.8,0,"blue")],
            wires=[["vr.L","5V"],["vr.SIG","A0"],["vr.R","GND"],["led1.+","D9"],["led1.-","GND"]], sim="pwm_dim")
U[9] = dict(parts=[P("led1","led","LED + R 220Ω",0,0,"green")], wires=[["led1.+","D13"],["led1.-","GND"]], sim="serial_led")
U[10] = dict(parts=[P("bz","buzzer","Buzzer",-0.8),P("btn","button","สวิตช์กดติด",0.8)],
             wires=[["bz.+","D8"],["bz.-","GND"],["btn.S","D2"],["btn.GND","GND"]], sim="doorbell")
U[11] = dict(parts=[P("sv","servo","Servo SG90",-0.9),P("vr","pot","ตัวต้านทานปรับค่า",0.9)],
             wires=[["sv.GND","GND"],["sv.VCC","5V"],["sv.SIG","D9"],["vr.L","5V"],["vr.SIG","A0"],["vr.R","GND"]], sim="servo_knob")
U[12] = dict(parts=[P("us","hcsr04","HC-SR04",-1.0),P("bz","buzzer","Buzzer",0.5),P("led1","led","LED แดง",1.3,0,"red")],
             wires=[["us.VCC","5V"],["us.TRIG","D9"],["us.ECHO","D10"],["us.GND","GND"],["bz.+","D8"],["bz.-","GND"],["led1.+","D6"],["led1.-","GND"]], sim="distance")
U[13] = dict(parts=[P("dht","dht11","DHT11",-0.7),P("led1","led","LED แดง",0.8,0,"red")],
             wires=[["dht.VCC","5V"],["dht.DATA","D2"],["dht.GND","GND"],["led1.+","D13"],["led1.-","GND"]], sim="dht_alarm")
U[14] = dict(parts=[P("lcd","lcd","LCD 16×2 I2C",0)],
             wires=[["lcd.GND","GND"],["lcd.VCC","5V"],["lcd.SDA","A4"],["lcd.SCL","A5"]], sim="lcd_hello")
U[15] = dict(parts=[P("rl","relay","โมดูลรีเลย์ 5V",-0.8),P("btn","button","สวิตช์กดติด",0.9)],
             wires=power("rl")+[["rl.IN","D7"],["btn.S","D2"],["btn.GND","GND"]], sim="relay_toggle")
U[16] = dict(parts=[P("dht","dht11","DHT11",-1.6),P("us","hcsr04","HC-SR04",-0.4),P("g","led","LED เขียว",0.6,0,"green"),
                    P("r","led","LED แดง",1.1,0,"red"),P("bz","buzzer","Buzzer",1.7),P("lcd","lcd","LCD I2C",0,-1.1)],
             wires=[["dht.VCC","5V"],["dht.DATA","D2"],["dht.GND","GND"],["us.VCC","5V"],["us.TRIG","D9"],["us.ECHO","D10"],["us.GND","GND"],
                    ["g.+","D5"],["g.-","GND"],["r.+","D6"],["r.-","GND"],["bz.+","D8"],["bz.-","GND"],
                    ["lcd.GND","GND"],["lcd.VCC","5V"],["lcd.SDA","A4"],["lcd.SCL","A5"]], sim="weather_station")
RFID = [["rf.SDA","D10"],["rf.SCK","D13"],["rf.MOSI","D11"],["rf.MISO","D12"],["rf.RST","D9"],["rf.GND","GND"],["rf.3V3","3V3"]]
U[17] = dict(parts=[P("rf","rc522","RFID RC522",0)], wires=RFID, sim="rfid_read")
U[18] = dict(parts=[P("rf","rc522","RFID RC522",-1.3),P("sv","servo","Servo",0),P("room","led","LED ห้อง",0.7,0,"yellow"),
                    P("ok","led","LED เขียว",1.15,0,"green"),P("no","led","LED แดง",1.6,0,"red"),P("bz","buzzer","Buzzer",2.1)],
             wires=RFID+[["sv.VCC","5V"],["sv.GND","GND"],["sv.SIG","D3"],["room.+","D4"],["room.-","GND"],["ok.+","D5"],["ok.-","GND"],
                         ["no.+","D6"],["no.-","GND"],["bz.+","D8"],["bz.-","GND"]], sim="rfid_access")
U[19] = dict(parts=[P("pir","pir","PIR HC-SR501",-1.2),P("ldr","ldr","LDR + R 10kΩ",0),P("rl","relay","โมดูลรีเลย์",1.2)],
             wires=[["pir.VCC","5V"],["pir.OUT","D2"],["pir.GND","GND"],["ldr.VCC","5V"],["ldr.AO","A0"],["ldr.GND","GND"]]+power("rl")+[["rl.IN","D7"]], sim="auto_light")
U[20] = dict(parts=[P("ira","ir","IR A (ด้านนอก)",-1.3),P("irb","ir","IR B (ด้านใน)",-0.4),P("bz","buzzer","Buzzer",0.6),P("lcd","lcd","LCD I2C",0.3,-1.1)],
             wires=power("ira")+[["ira.OUT","D2"]]+power("irb")+[["irb.OUT","D3"],["bz.+","D8"],["bz.-","GND"],
                    ["lcd.GND","GND"],["lcd.VCC","5V"],["lcd.SDA","A4"],["lcd.SCL","A5"]], sim="people_counter")
U[21] = dict(parts=[P("kp","keypad","Keypad 4×4",-1.0),P("sv","servo","Servo",0.6),P("bz","buzzer","Buzzer",1.4),P("lcd","lcd","LCD I2C",0.6,-1.1)],
             wires=[["kp.R1","D9"],["kp.R2","D8"],["kp.R3","D7"],["kp.R4","D6"],["kp.C1","D5"],["kp.C2","D4"],["kp.C3","D3"],["kp.C4","D2"],
                    ["sv.GND","GND"],["sv.VCC","5V"],["sv.SIG","D10"],["bz.+","D12"],["bz.-","GND"],
                    ["lcd.GND","GND"],["lcd.VCC","5V"],["lcd.SDA","A4"],["lcd.SCL","A5"]], sim="keypad_lock")
U[22] = dict(parts=[P("soil","soil","เซนเซอร์ความชื้นดิน",-0.9),P("rl","relay","รีเลย์ + ปั๊มน้ำ 5V",0.9)],
             wires=power("soil")+[["soil.AO","A0"]]+power("rl")+[["rl.IN","D7"]], sim="smart_farm")
U[23] = dict(parts=[P("mq","mq2","MQ-2",-1.2),P("g","led","LED เขียว",0,0,"green"),P("y","led","LED เหลือง",0.5,0,"yellow"),
                    P("r","led","LED แดง",1.0,0,"red"),P("bz","buzzer","Buzzer",1.6)],
             wires=power("mq")+[["mq.AO","A0"],["g.+","D4"],["g.-","GND"],["y.+","D5"],["y.-","GND"],["r.+","D6"],["r.-","GND"],["bz.+","D8"],["bz.-","GND"]], sim="gas_alarm")
U[24] = dict(parts=[P("bt","hc05","HC-05 + วงจรแบ่งแรงดัน",-1.1),P("led1","led","LED",0.2,0,"blue"),P("rl","relay","รีเลย์ + พัดลม 5V",1.2)],
             wires=power("bt")+[["bt.TXD","D10"],["bt.RXD","D11"],["led1.+","D5"],["led1.-","GND"]]+power("rl")+[["rl.IN","D7"]], sim="bluetooth")

# หน่วย 1-3: ขั้นแบบ click / choose
CLICK1 = [("usb","หัว USB-B: เสียบสายไปคอมพิวเตอร์ เพื่อจ่ายไฟและอัปโหลดโปรแกรม"),
          ("jack","แจ็ก DC: รับไฟจากอะแดปเตอร์ 7–12V"),
          ("mcu","ชิปไมโครคอนโทรลเลอร์ ATmega328P: สมองของบอร์ด"),
          ("reset","ปุ่ม RESET: เริ่มโปรแกรมใหม่ตั้งแต่ต้น"),
          ("hdr_d","แถวขาดิจิทัล D0–D13"),
          ("hdr_a","แถวขาแอนะล็อก A0–A5"),
          ("hdr_p","แถวขาไฟ 3.3V 5V GND VIN"),
          ("led_l","LED L ต่ออยู่กับขา 13")]
CHOOSE2 = [("เลือกบอร์ดในเมนู Tools → Board", ["Arduino UNO","Arduino Mega","ESP32 Dev"], 0),
           ("เลือกพอร์ตในเมนู Tools → Port", ["COM1 (พอร์ตของระบบ)","COM5 (Arduino UNO)","Bluetooth"], 1),
           ("ปุ่มตรวจโค้ด (Verify) คือปุ่มใด", ["✓ เครื่องหมายถูก","→ ลูกศรขวา","🔍 แว่นขยาย"], 0),
           ("ปุ่มอัปโหลดคือปุ่มใด", ["✓ เครื่องหมายถูก","→ ลูกศรขวา","📄 หน้ากระดาษ"], 1),
           ("ข้อความใดแปลว่าอัปโหลดสำเร็จ", ["Done uploading","Compilation error","Port not found"], 0)]
CHOOSE3 = [("ฟังก์ชันใดทำงานครั้งเดียวตอนเปิดเครื่อง", ["setup()","loop()","delay()"], 0),
           ("ฟังก์ชันใดทำงานวนซ้ำไม่รู้จบ", ["setup()","loop()","main()"], 1),
           ("ทุกคำสั่งต้องปิดท้ายด้วยเครื่องหมายใด", [": (โคลอน)","; (เซมิโคลอน)",". (จุด)"], 1),
           ("ตัวแปรเก็บจำนวนเต็มใช้ชนิดใด", ["int","float","char"], 0),
           ("for (int i = 0; i < 5; i++) วนกี่รอบ", ["4 รอบ","5 รอบ","6 รอบ"], 1),
           ("ถ้า x = 7 คำสั่ง if (x > 5) จะเป็นอย่างไร", ["เป็นจริง ทำคำสั่งใน {}","เป็นเท็จ ข้ามไป","เกิดข้อผิดพลาด"], 0)]

PIN_TH = {"+":"+ (ขายาว)","-":"−"}

def run():
    for n in range(1, 25):
        t = json.load(open(T / f"{n:02d}.json", encoding="utf-8"))
        if n == 1:
            model = {"mode": "click", "steps": [{"type": "click", "target": k} for k, _ in CLICK1], "sim": None, "parts": []}
            prompts = [f"คลิกที่ {d.split(':')[0]}" for _, d in CLICK1]
            t["practice"] = {"prompts": prompts, "explain": [d for _, d in CLICK1]}
        elif n in (2, 3):
            src = CHOOSE2 if n == 2 else CHOOSE3
            model = {"mode": "choose", "steps": [{"type": "choose", "answer": a} for _, _, a in src], "sim": None, "parts": []}
            t["practice"] = {"prompts": [q for q, _, _ in src], "options": [o for _, o, _ in src]}
        else:
            u = U[n]
            labels = {p["id"]: p["label"] for p in u["parts"]}
            steps = [{"type": "wire", "from": a, "to": b} for a, b in u["wires"]]
            steps.append({"type": "upload"})
            prompts = []
            for a, b in u["wires"]:
                pid, pin = a.split(".", 1)
                prompts.append(f"ต่อสายจาก {labels[pid]} ขา {PIN_TH.get(pin, pin)} ไปที่ขา {b} ของ Arduino")
            prompts.append("ต่อสายครบแล้ว กดปุ่ม \"อัปโหลด\" แล้วลองใช้งานวงจรจำลอง")
            model = {"mode": "wire", "parts": u["parts"], "steps": steps, "sim": u["sim"]}
            t["practice"] = {"prompts": prompts}
        (M / f"{n:02d}.json").write_text(json.dumps(model, ensure_ascii=False, indent=1), encoding="utf-8")
        (T / f"{n:02d}.json").write_text(json.dumps(t, ensure_ascii=False, indent=1), encoding="utf-8")
        print(n, model["mode"], len(model["steps"]))

if __name__ == "__main__":
    run()
