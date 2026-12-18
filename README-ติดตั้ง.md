# คู่มือติดตั้งเว็บ arduino-course (เรียน Arduino UNO 3D)

ทำตามลำดับ 1 → 6 ครั้งเดียว หลังจากนั้นแก้ไขเว็บแล้วใช้แค่ขั้นที่ 4 (git push) Vercel จะอัปเดตให้เอง

---

## 1. แตกไฟล์และเปิดโปรเจกต์
1. แตกไฟล์ `arduino-course.zip` ไว้ที่ เช่น `D:\web\arduino-course`
2. เปิด VS Code → เมนู **File → Open Folder…** → เลือกโฟลเดอร์ `arduino-course`
3. เปิด Terminal: เมนูด้านบน **Terminal → New Terminal** (แถบจะขึ้นด้านล่างจอ)
4. พิมพ์ `npm install` แล้วกด Enter → รอจนขึ้น `found 0 vulnerabilities` หรือข้อความจบ

## 2. สร้างโปรเจกต์ Supabase ใหม่ (แยกจากเว็บประกอบคอมพิวเตอร์)
1. เข้า https://supabase.com/dashboard → ปุ่มเขียว **New project** (มุมขวาบน)
2. ตั้งชื่อ `arduino-course` · Region เลือก **Southeast Asia (Singapore)** · ตั้ง Database Password (จดเก็บเอง ไม่ต้องใส่ในเว็บ) → **Create new project** รอ 1–2 นาที
3. **รันฐานข้อมูล**: เมนูซ้าย **SQL Editor** → **New query** → เปิดไฟล์ `sql/setup.sql` ใน VS Code คัดลอกทั้งหมดมาวาง → ปุ่ม **Run** (มุมขวาล่าง) → ควรขึ้น `Success. No rows returned`
4. **ปิดการสมัครเอง**: เมนูซ้าย **Authentication → Sign In / Providers** → ปิดสวิตช์ **Allow new users to sign up** → Save
5. **สร้างบัญชีแอดมินคนแรก**: **Authentication → Users** → ปุ่ม **Add user → Create new user**
   - Email: `admin@arduinolab.example.com` · ตั้งรหัสผ่านเอง · ติ๊ก **Auto Confirm User** → Create user
6. **ตั้งเป็นแอดมิน**: SQL Editor → New query → วางเนื้อหาไฟล์ `sql/make-admin.sql` → Run → ตารางผลลัพธ์ต้องมีแถว `admin | admin`
7. **ติดตั้งฟังก์ชันจัดการผู้ใช้**: เมนูซ้าย **Edge Functions** → **Deploy a new function** → **Via Editor**
   - ช่อง Function name (**มุมล่างขวา**) พิมพ์ `admin-users`
   - ลบโค้ดตัวอย่างออก วางโค้ดจากไฟล์ `supabase/functions/admin-users/index.ts` → **Deploy function**
   - ไม่ต้องใส่คีย์ใด ๆ เพิ่ม Supabase ใส่ให้ฟังก์ชันเองอัตโนมัติ

## 3. ใส่ค่าเชื่อมต่อในเครื่อง (.env)
1. Supabase → **Project Settings** (ไอคอนเฟือง ซ้ายล่าง) → **API Keys** / **Data API**
2. คัดลอก **Project URL** และ **Publishable key** (ขึ้นต้น `sb_publishable_`) — **ห้ามใช้ secret / service_role key**
3. ใน VS Code คัดลอกไฟล์ `.env.example` เป็นไฟล์ใหม่ชื่อ `.env` แล้วใส่ค่าทั้งสอง
4. Terminal: `npm run dev` → กด Ctrl + คลิกลิงก์ `http://localhost:5173` → ล็อกอินด้วย `admin` และรหัสที่ตั้งไว้

> ไฟล์ `.env` อยู่ใน `.gitignore` แล้ว จะไม่ขึ้น GitHub · ถ้าส่งภาพหน้าจอให้ใครดู ระวังอย่าให้เห็นคีย์/รหัสผ่าน

## 4. ขึ้น GitHub (repo ใหม่ชื่อ arduino-course)
1. https://github.com/new → Repository name `arduino-course` → Private หรือ Public ก็ได้ → **ไม่ต้อง**ติ๊ก Add README → **Create repository**
2. Terminal ใน VS Code พิมพ์ทีละบรรทัด:
```
git init
git add .
git commit -m "เริ่มเว็บ arduino-course 24 หน่วย"
git branch -M main
git remote add origin https://github.com/utais-svg/arduino-course.git
git push -u origin main
```
3. ครั้งต่อไปที่แก้ไข ใช้แค่ `git add .` → `git commit -m "ข้อความ"` → `git push` (หรือใช้แท็บ Source Control ด้านซ้ายของ VS Code)

## 5. Deploy บน Vercel
1. https://vercel.com/new → เลือก repo `arduino-course` → **Import**
2. Framework Preset: **Vite** (เลือกให้อัตโนมัติ)
3. เปิด **Environment Variables** ใส่ 2 ตัวเท่านั้น:
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = Publishable key
4. **Deploy** → ได้ลิงก์ `https://arduino-course-xxxx.vercel.app`
> แผน Hobby ฟรีใช้เพื่อการเรียนการสอนเท่านั้น ห้ามใช้เชิงพาณิชย์

## 6. สร้างบัญชีครู/นักเรียน
- ล็อกอินเป็น admin → เมนูซ้าย **ผู้ดูแลระบบ** → แท็บ **บัญชีผู้ใช้**
- **+ เพิ่มบัญชี** (เลือกบทบาท teacher ได้) หรือ **+ เพิ่มหลายบัญชี** วางบรรทัดละคน `s6601,สมชาย ใจดี,ปวช.2/1`
- รหัสผ่านที่ระบบสุ่มให้ **แสดงครั้งเดียว** ให้จด/พิมพ์แจกทันที (ลืมแล้วใช้ปุ่ม **รีเซ็ตรหัส**)
- 1 บัญชีใช้ได้ 1 เครื่อง ถ้านักเรียนเปลี่ยนเครื่อง ครูกด **รีเซ็ตเครื่อง**

---

## ถ้าเคยรัน setup.sql รุ่นแรกไปแล้ว (ก่อนอัปเดตข้อสอบ 4 ตัวเลือก / สอบ 3 ครั้ง)
1. Supabase → **SQL Editor** → **New query** → วางเนื้อหาไฟล์ `sql/upgrade-quiz.sql` → **Run**
2. **Edge Functions** → คลิก `admin-users` → แท็บ **Code** → วางโค้ดใหม่จาก `supabase/functions/admin-users/index.ts` ทับทั้งหมด → **Deploy**
(ถ้ายังไม่เคยรัน setup.sql เลย ให้รัน `sql/setup.sql` ตามขั้นที่ 2 อย่างเดียวพอ)

## กติกาแบบทดสอบ
- 10 ข้อ 4 ตัวเลือก ผ่านเมื่อได้ 7/10 ขึ้นไป
- สอบได้หน่วยละ 3 ครั้ง ระบบเก็บคะแนนทุกครั้งและคะแนนดีที่สุด (ฐานข้อมูลเป็นตัวบังคับ นักเรียนแก้เองไม่ได้)
- ไม่แสดงเฉลย นักเรียนเห็นเฉพาะคะแนนรวมของแต่ละครั้ง
- ครูดูคะแนนแต่ละครั้งได้ที่ **ห้องเรียน → ผลการเรียน** คลิกช่องคะแนนของนักเรียน → ปุ่ม **ให้สอบใหม่** = คืนสิทธิ์ 3 ครั้ง (ประวัติเดิมยังอยู่)

## ปัญหาที่เจอบ่อย
| อาการ | วิธีแก้ |
| --- | --- |
| `relation "public.profiles" does not exist` | ยังไม่ได้รัน `sql/setup.sql` |
| หน้าผู้ดูแลขึ้น "เรียก Edge Function admin-users ไม่ได้" | ยังไม่ได้ deploy ฟังก์ชัน หรือชื่อไม่ตรง `admin-users` |
| สอบแล้วขึ้น "บันทึกผลไม่สำเร็จ" ทุกครั้ง | ยังไม่ได้รัน `sql/upgrade-quiz.sql` (กรณีใช้ฐานข้อมูลรุ่นแรก) |
| `forbidden` ทั้งที่เป็นแอดมิน | รัน `setup.sql` ใหม่อีกรอบ (ส่วน grant) และตรวจว่ารัน `make-admin.sql` แล้ว |
| ล็อกอินแล้วขึ้น "ยังไม่ได้ตั้งค่า Supabase" | ไฟล์ `.env` ผิดชื่อ/ค่าผิด หรือบน Vercel ยังไม่ใส่ Environment Variables แล้วกด Redeploy |
| เว็บเข้าไม่ได้หลังหยุดใช้นาน | Supabase ฟรีหยุดชั่วคราวเมื่อไม่ใช้ 1 สัปดาห์ เข้า Dashboard กด **Restore** ข้อมูลไม่หาย |

## แก้เนื้อหาบทเรียน
- ข้อความแต่ละหน่วยอยู่ที่ `content-src/u01.md … u24.md` (ภาษาไทย)
- ขั้นต่อสายของ "ลงมือทำ" อยู่ใน `scripts/practice.py`
- แก้แล้วรัน `npm run content` (ต้องมี Python 3) แล้ว `npm run build` เพื่อตรวจ
