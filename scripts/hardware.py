#!/usr/bin/env python3
"""แคตตาล็อกอุปกรณ์ 3D + ชื่อชิ้นส่วนบนบอร์ด (3 ภาษา)
ผลลัพธ์: src/content/text/<th|en|zh>/hardware.json
"""
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
def L(th, en, zh): return {"th": th, "en": en, "zh": zh}

HW = {
 # ---- ชิ้นส่วนบนบอร์ด (หน่วยที่ 1 และภาพ 3D) ----
 "usb": (L("หัว USB-B","USB-B port","USB-B 接口"), L("เสียบสายไปคอมพิวเตอร์ ใช้จ่ายไฟ 5V และอัปโหลดโปรแกรม","Connects to the computer for 5 V power and uploading programs","连接电脑，提供 5V 电源并上传程序"), None),
 "jack": (L("แจ็ก DC","DC power jack","DC 电源插座"), L("รับไฟจากอะแดปเตอร์ 7–12V เมื่อใช้งานโดยไม่ต่อคอมพิวเตอร์","Takes 7–12 V from an adapter when not on USB","不接电脑时接 7–12V 适配器"), None),
 "mcu": (L("ชิป ATmega328P","ATmega328P chip","ATmega328P 芯片"), L("ไมโครคอนโทรลเลอร์ = สมองของบอร์ด เก็บและรันโปรแกรมของเรา (หน่วยความจำโปรแกรม 32KB)","The microcontroller – the board's brain that stores and runs our program (32 KB flash)","微控制器，板子的大脑，存储并运行程序 (32KB 闪存)"), None),
 "reset": (L("ปุ่ม RESET","RESET button","复位按钮"), L("กดเพื่อเริ่มโปรแกรมใหม่ตั้งแต่ต้น โปรแกรมไม่หายไป","Restarts the program from the beginning; the program is not erased","重新从头运行程序，程序不会被删除"), None),
 "hdr_d": (L("ขาดิจิทัล D0–D13","Digital pins D0–D13","数字引脚 D0–D13"), L("รับ/ส่งสัญญาณ HIGH (5V) หรือ LOW (0V) ขาที่มี ~ (3,5,6,9,10,11) ทำ PWM ได้ D0/D1 ใช้กับ Serial","Read/write HIGH (5 V) or LOW (0 V). Pins with ~ (3,5,6,9,10,11) can do PWM; D0/D1 are used by Serial","读写 HIGH(5V)/LOW(0V)，带 ~ 的引脚 (3,5,6,9,10,11) 可输出 PWM，D0/D1 用于串口"), None),
 "hdr_a": (L("ขาแอนะล็อก A0–A5","Analog pins A0–A5","模拟引脚 A0–A5"), L("อ่านแรงดัน 0–5V เป็นตัวเลข 0–1023 ด้วย analogRead() ขา A4/A5 ใช้เป็น SDA/SCL ของ I2C","Read 0–5 V as 0–1023 with analogRead(). A4/A5 double as I2C SDA/SCL","用 analogRead() 把 0–5V 读成 0–1023，A4/A5 兼作 I2C 的 SDA/SCL"), None),
 "hdr_p": (L("ขาไฟเลี้ยง","Power pins","电源引脚"), L("3.3V และ 5V จ่ายไฟให้อุปกรณ์ GND คือกราวด์ (0V) VIN รับไฟเข้าบอร์ด","3.3 V and 5 V power the parts, GND is ground (0 V), VIN feeds the board","3.3V 和 5V 给元件供电，GND 为地 (0V)，VIN 为板子输入电源"), None),
 "led_l": (L("LED L","LED L","LED L"), L("LED บนบอร์ด ต่ออยู่กับขา 13 ใช้ทดสอบโปรแกรม Blink ได้โดยไม่ต้องต่ออุปกรณ์","On-board LED wired to pin 13 – test Blink without any parts","板载 LED，接在 13 脚，无需外接元件即可测试 Blink"), None),
 "usbchip": (L("ชิปแปลง USB","USB-serial chip","USB 转串口芯片"), L("แปลงสัญญาณ USB เป็น Serial ให้ชิปหลักคุยกับคอมพิวเตอร์ได้","Converts USB to serial so the main chip can talk to the computer","把 USB 转换成串口，让主芯片与电脑通信"), None),
 "regulator": (L("ตัวควบคุมแรงดัน","Voltage regulator","稳压器"), L("ลดแรงดันจากแจ็ก DC ให้เหลือ 5V คงที่","Steps the DC jack voltage down to a steady 5 V","把 DC 插座电压降到稳定的 5V"), None),
 "crystal": (L("คริสตัล 16MHz","16 MHz crystal","16MHz 晶振"), L("สร้างจังหวะนาฬิกา 16 ล้านครั้งต่อวินาทีให้ชิปทำงาน","Gives the chip a 16-million-ticks-per-second clock","为芯片提供每秒 1600 万次的时钟"), None),
 "txrx": (L("LED TX/RX","TX/RX LEDs","TX/RX 指示灯"), L("กะพริบเมื่อมีการรับส่งข้อมูลผ่าน USB เช่น ตอนอัปโหลด","Blink while data moves over USB, e.g. while uploading","通过 USB 收发数据（如上传）时闪烁"), None),
 # ---- อุปกรณ์ ----
 "uno": (L("บอร์ด ARDULAB UNO R3 (เทียบเท่า Arduino UNO)","ARDULAB UNO R3 board (Arduino UNO compatible)","ARDULAB UNO R3 板 (兼容 Arduino UNO)"), L("บอร์ดไมโครคอนโทรลเลอร์ 5V มีขาดิจิทัล 14 ขา แอนะล็อก 6 ขา ใช้เรียนและทำโปรเจกต์","5 V microcontroller board with 14 digital and 6 analog pins","5V 微控制器板，14 个数字引脚、6 个模拟引脚"), "D0–D13, A0–A5, 5V, 3.3V, GND, VIN"),
 "led": (L("LED + ตัวต้านทาน 220Ω","LED + 220 Ω resistor","LED + 220Ω 电阻"), L("หลอดไฟเล็กที่ให้แสงเมื่อกระแสไหลจากขายาว (+) ไปขาสั้น (−) ต้องมีตัวต้านทานจำกัดกระแส","Lights when current flows from the long leg (+) to the short leg (−); needs a resistor to limit current","电流从长脚(+)流向短脚(−)时发光，需要限流电阻"), "+ , −"),
 "button": (L("สวิตช์กดติดปล่อยดับ","Push button","按键开关"), L("ใช้กับ INPUT_PULLUP: ปล่อย = HIGH, กด = LOW","Used with INPUT_PULLUP: released = HIGH, pressed = LOW","配合 INPUT_PULLUP：松开=HIGH，按下=LOW"), "S, GND"),
 "button_pd": (L("สวิตช์ + R 10kΩ (pull-down)","Button + 10 kΩ pull-down","按键 + 10kΩ 下拉电阻"), L("ตัวต้านทานดึงขาให้เป็น LOW ตอนปล่อย กดแล้วได้ HIGH จาก 5V","The resistor holds the pin LOW when released; pressing gives HIGH from 5 V","电阻在松开时把引脚拉低，按下得到 5V 的 HIGH"), "5V, OUT, GND"),
 "pot": (L("ตัวต้านทานปรับค่า 10kΩ","10 kΩ potentiometer","10kΩ 电位器"), L("หมุนแล้วแรงดันขากลางเปลี่ยน 0–5V อ่านด้วย analogRead ได้ 0–1023","Turning it changes the middle pin from 0 to 5 V (0–1023 with analogRead)","旋转时中间脚电压在 0–5V 变化 (analogRead 0–1023)"), "L, SIG, R"),
 "ldr": (L("ตัวรับแสง LDR + R 10kΩ","LDR + 10 kΩ divider","光敏电阻 + 10kΩ 分压"), L("ความต้านทานลดลงเมื่อแสงมาก ต่อเป็นวงจรแบ่งแรงดันเข้า A0","Resistance drops in bright light; wired as a divider into A0","光越强电阻越小，组成分压电路接 A0"), "VCC, AO, GND"),
 "buzzer": (L("Buzzer","Buzzer","蜂鸣器"), L("ลำโพงเล็ก สร้างเสียงด้วยคำสั่ง tone(ขา, ความถี่)","Small speaker driven with tone(pin, frequency)","小喇叭，用 tone(引脚, 频率) 发声"), "+ , −"),
 "servo": (L("Servo SG90","SG90 servo","SG90 舵机"), L("มอเตอร์หมุนไปมุม 0–180° ตามสัญญาณ PWM สายน้ำตาล GND แดง 5V ส้มสัญญาณ","Turns to 0–180° from a PWM signal. Brown GND, red 5 V, orange signal","根据 PWM 转到 0–180°，棕=GND 红=5V 橙=信号"), "GND, VCC, SIG"),
 "hcsr04": (L("อัลตราโซนิก HC-SR04","HC-SR04 ultrasonic","HC-SR04 超声波"), L("ส่งคลื่นเสียง 40kHz แล้วจับเวลาเสียงสะท้อน ระยะ = เวลา × 0.0343 ÷ 2","Sends 40 kHz sound and times the echo: distance = time × 0.0343 ÷ 2","发射 40kHz 声波并计时回波：距离 = 时间 × 0.0343 ÷ 2"), "VCC, TRIG, ECHO, GND"),
 "dht11": (L("DHT11 อุณหภูมิ/ความชื้น","DHT11 temp/humidity","DHT11 温湿度"), L("วัด 0–50°C และความชื้น 20–90% ส่งข้อมูลทางสายเดียว อ่านได้ทุก 2 วินาที","Measures 0–50 °C and 20–90 % RH over one data wire, every 2 s","单线测量 0–50°C、20–90%RH，每 2 秒读一次"), "VCC, DATA, GND"),
 "lcd": (L("จอ LCD 16×2 I2C","16×2 I2C LCD","16×2 I2C 液晶屏"), L("แสดงตัวอักษร 2 บรรทัด บรรทัดละ 16 ตัว ใช้สายสัญญาณแค่ SDA (A4) และ SCL (A5) ที่อยู่ 0x27","Shows 2 lines × 16 characters using only SDA (A4) and SCL (A5), address 0x27","显示 2 行×16 字符，只用 SDA(A4)、SCL(A5)，地址 0x27"), "GND, VCC, SDA, SCL"),
 "relay": (L("โมดูลรีเลย์ 5V","5 V relay module","5V 继电器模块"), L("สวิตช์ที่สั่งด้วยไฟฟ้า ใช้ไฟน้อยจาก Arduino ควบคุมโหลดแยกวงจร ขั้ว COM/NO/NC ⚠️ ไฟบ้านต้องมีครูดูแล","An electrically controlled switch: a small Arduino signal switches a separate load (COM/NO/NC) ⚠️ mains only with a teacher","电控开关，用 Arduino 小信号控制独立负载 (COM/NO/NC) ⚠️ 市电须老师指导"), "VCC, GND, IN"),
 "rc522": (L("RFID RC522","RC522 RFID reader","RC522 RFID 读卡器"), L("อ่านบัตร/พวงกุญแจ 13.56MHz ผ่าน SPI ใช้ไฟ 3.3V เท่านั้น","Reads 13.56 MHz cards/tags over SPI – 3.3 V only","通过 SPI 读取 13.56MHz 卡片，只能用 3.3V"), "SDA, SCK, MOSI, MISO, IRQ, GND, RST, 3.3V"),
 "pir": (L("PIR HC-SR501","HC-SR501 PIR","HC-SR501 人体感应"), L("ตรวจจับคนเคลื่อนไหวจากรังสีอินฟราเรดของร่างกาย ส่ง HIGH เมื่อพบ ต้องรออุ่นเครื่องประมาณ 1 นาที","Detects moving people by body heat; outputs HIGH; needs ~1 min warm-up","检测人体红外移动，输出 HIGH，需预热约 1 分钟"), "VCC, OUT, GND"),
 "ir": (L("เซนเซอร์ IR หลบสิ่งกีดขวาง","IR obstacle sensor","红外避障传感器"), L("ส่งแสงอินฟราเรดแล้วรับแสงสะท้อน มีวัตถุบัง = OUT เป็น LOW","Sends IR light and senses the reflection; object present = OUT LOW","发射红外并接收反射，有物体时 OUT=LOW"), "VCC, GND, OUT"),
 "keypad": (L("Keypad 4×4","4×4 keypad","4×4 键盘"), L("ปุ่ม 16 ปุ่มจัดเป็นแถวและคอลัมน์ ใช้สาย 8 เส้น อ่านด้วยการสแกนแถว","16 keys in rows and columns on 8 wires, read by scanning","16 个按键按行列排列，8 根线，扫描读取"), "R1–R4, C1–C4"),
 "soil": (L("เซนเซอร์ความชื้นดิน","Soil moisture sensor","土壤湿度传感器"), L("ปักลงดิน ดินแห้งได้ค่าสูง ดินเปียกได้ค่าต่ำ ต้องสอบเทียบก่อนใช้","Push into the soil: dry reads high, wet reads low; calibrate first","插入土壤：干时读数高，湿时低，需先校准"), "VCC, GND, AO"),
 "mq2": (L("เซนเซอร์แก๊ส MQ-2","MQ-2 gas sensor","MQ-2 气体传感器"), L("ตรวจแก๊สที่ติดไฟได้และควัน มีขดลวดความร้อน ต้องอุ่นเครื่อง ⚠️ ใช้เพื่อการเรียนรู้เท่านั้น","Senses flammable gas and smoke; has a heater and needs warm-up ⚠️ for learning only","检测可燃气体和烟雾，内有加热丝需预热 ⚠️ 仅供学习"), "VCC, GND, DO, AO"),
 "hc05": (L("Bluetooth HC-05","HC-05 Bluetooth","HC-05 蓝牙"), L("สื่อสารกับมือถือแบบ Serial ไร้สาย ขา RXD รับ 3.3V ต้องผ่านวงจรแบ่งแรงดัน","Wireless serial link to a phone; RXD is 3.3 V so it needs a voltage divider","与手机无线串口通信，RXD 为 3.3V 需分压"), "VCC, GND, TXD, RXD"),
 "breadboard": (L("เบรดบอร์ด","Breadboard","面包板"), L("แผงต่อวงจรไม่ต้องบัดกรี รู 5 รูในแถวตั้งเดียวกันต่อถึงกัน แถว + − ด้านข้างใช้จ่ายไฟ","Solderless board: 5 holes in a column are connected; side rails carry power","免焊电路板：同一列 5 个孔相通，两侧 +/− 轨供电"), None),
}
CATALOG = ["uno","led","button","pot","ldr","buzzer","servo","hcsr04","dht11","lcd","relay","rc522","pir","ir","keypad","soil","mq2","hc05"]

for lang in ("th","en","zh"):
    out = {}
    for k,(name,desc,pins) in HW.items():
        d = {"name": name[lang], "desc": desc[lang]}
        if pins: d["pins"] = pins
        if k in CATALOG: d["catalog"] = True
        out[k] = d
    p = ROOT / f"src/content/text/{lang}/hardware.json"; p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print("hardware ok", len(HW))
