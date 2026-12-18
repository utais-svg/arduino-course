-- =====================================================================
-- arduino-course : ตั้งค่าฐานข้อมูล Supabase (รันครั้งเดียวใน SQL Editor)
-- ระบบปิด: สร้างบัญชีผ่านหน้า "ผู้ดูแลระบบ" ในเว็บ (Edge Function admin-users)
-- =====================================================================

-- 1) ตารางโปรไฟล์ผู้ใช้
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  full_name text,
  role text not null default 'student' check (role in ('admin','teacher','student')),
  group_name text,
  device_id text,
  device_seen timestamptz,
  created_at timestamptz not null default now()
);

-- 2) ตารางผลการเรียนรายหน่วย
create table if not exists public.lesson_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id text not null,
  parts jsonb not null default '{}'::jsonb,
  best_score int not null default 0 check (best_score between 0 and 10),
  attempts int not null default 0 check (attempts between 0 and 3),
  scores int[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

-- 3) สร้างโปรไฟล์อัตโนมัติเมื่อมีบัญชีใหม่ (ชื่อผู้ใช้ = ส่วนหน้า @ ของอีเมล)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username, full_name)
  values (new.id, split_part(new.email, '@', 1), coalesce(new.raw_user_meta_data->>'full_name', null))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4) ตัวช่วยตรวจบทบาท
create or replace function public.my_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('admin','teacher') from public.profiles where id = auth.uid()), false)
$$;

-- 5) Row Level Security
alter table public.profiles enable row level security;
alter table public.lesson_progress enable row level security;

drop policy if exists "profiles read own or staff" on public.profiles;
create policy "profiles read own or staff" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_staff());
-- ไม่มี policy update/insert/delete สำหรับผู้ใช้ทั่วไป: แก้ไขได้ผ่าน Edge Function เท่านั้น (กันนักเรียนเปลี่ยน role ตัวเอง)

drop policy if exists "progress read own or staff" on public.lesson_progress;
create policy "progress read own or staff" on public.lesson_progress
  for select to authenticated using (user_id = auth.uid() or public.is_staff());
drop policy if exists "progress insert own" on public.lesson_progress;
create policy "progress insert own" on public.lesson_progress
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "progress update own" on public.lesson_progress;
create policy "progress update own" on public.lesson_progress
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- แบบทดสอบ: สอบได้ไม่เกิน 3 ครั้ง เก็บคะแนนทุกครั้งใน scores
-- ผู้ใช้แก้ scores / attempts / best_score / parts.quiz เองไม่ได้ ต้องผ่าน submit_quiz() เท่านั้น
create or replace function public.protect_quiz()
returns trigger language plpgsql as $$
begin
  if current_user = 'service_role' or coalesce(current_setting('app.quiz_ok', true), '') = '1' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.scores := '{}'; new.attempts := 0; new.best_score := 0;
    new.parts := coalesce(new.parts, '{}'::jsonb) - 'quiz';
  else
    new.scores := old.scores; new.attempts := old.attempts; new.best_score := old.best_score;
    new.parts := old.parts || (coalesce(new.parts, '{}'::jsonb) - 'quiz'); -- สถานะที่ผ่านแล้วไม่หาย
  end if;
  return new;
end $$;
drop trigger if exists lesson_progress_keep_best on public.lesson_progress;
drop function if exists public.keep_best();
drop trigger if exists lesson_progress_protect_quiz on public.lesson_progress;
create trigger lesson_progress_protect_quiz before insert or update on public.lesson_progress
  for each row execute function public.protect_quiz();

create or replace function public.submit_quiz(p_lesson text, p_score int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.lesson_progress;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_lesson !~ '^[0-9]{2}$' or p_score < 0 or p_score > 10 then raise exception 'bad_input'; end if;
  perform set_config('app.quiz_ok', '1', true);
  insert into public.lesson_progress (user_id, lesson_id) values (auth.uid(), p_lesson) on conflict do nothing;
  select * into r from public.lesson_progress where user_id = auth.uid() and lesson_id = p_lesson for update;
  if r.attempts >= 3 then
    perform set_config('app.quiz_ok', '', true);
    raise exception 'no_attempts_left';
  end if;
  update public.lesson_progress
     set scores = scores || p_score,
         attempts = attempts + 1,
         best_score = greatest(best_score, p_score),
         parts = case when greatest(best_score, p_score) >= 7 then parts || '{"quiz": true}'::jsonb else parts end,
         updated_at = now()
   where user_id = auth.uid() and lesson_id = p_lesson
   returning * into r;
  perform set_config('app.quiz_ok', '', true);
  return jsonb_build_object('parts', r.parts, 'best_score', r.best_score, 'attempts', r.attempts, 'scores', r.scores);
end $$;
revoke execute on function public.submit_quiz(text, int) from anon, public;
grant execute on function public.submit_quiz(text, int) to authenticated;

-- 6) 1 บัญชี = 1 เครื่อง
create or replace function public.claim_session(p_device text)
returns boolean language plpgsql security definer set search_path = public as $$
declare ok boolean;
begin
  update public.profiles set device_id = p_device, device_seen = now()
   where id = auth.uid() and (device_id is null or device_id = p_device or role = 'admin')
   returning true into ok;
  return coalesce(ok, false);
end $$;

create or replace function public.check_session(p_device text)
returns boolean language plpgsql security definer set search_path = public as $$
declare ok boolean;
begin
  update public.profiles set device_seen = now()
   where id = auth.uid() and (device_id = p_device or role = 'admin')
   returning true into ok;
  return coalesce(ok, false);
end $$;

create or replace function public.release_session(p_device text)
returns void language sql security definer set search_path = public as $$
  update public.profiles set device_id = null where id = auth.uid() and device_id = p_device
$$;

-- 7) สิทธิ์ (โปรเจกต์ Supabase รุ่นใหม่ไม่ให้สิทธิ์อัตโนมัติ)
revoke all on public.profiles, public.lesson_progress from anon;
grant select on public.profiles to authenticated;
grant select, insert, update on public.lesson_progress to authenticated;
grant all on public.profiles, public.lesson_progress to service_role;
revoke execute on function public.claim_session(text), public.check_session(text), public.release_session(text), public.my_role(), public.is_staff() from anon, public;
grant execute on function public.claim_session(text), public.check_session(text), public.release_session(text), public.my_role(), public.is_staff() to authenticated;
