-- ตั้งบัญชีแรกให้เป็นผู้ดูแลระบบ
-- แก้ 'admin' ทั้ง 2 จุดด้านล่างให้ตรงกับชื่อหน้า @ ของอีเมลที่สร้างใน Authentication เช่น admin01@arduinolab.example.com → 'admin01'
update public.profiles set role = 'admin' where username = 'admin';
select username, role from public.profiles where role = 'admin';
