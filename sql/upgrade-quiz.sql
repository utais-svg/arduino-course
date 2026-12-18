-- =====================================================================
-- อัปเกรดแบบทดสอบ: 4 ตัวเลือก สอบได้ 3 ครั้ง เก็บคะแนนทุกครั้ง
-- ใช้เฉพาะกรณีที่รัน setup.sql รุ่นแรกไปแล้ว (ถ้ายังไม่เคยรัน ให้รัน setup.sql อย่างเดียวพอ)
-- รันซ้ำได้ไม่เสียหาย
-- =====================================================================
alter table public.lesson_progress add column if not exists scores int[] not null default '{}';
-- ผลสอบเดิม (ถ้ามี) ให้นับเป็นประวัติ 1 ครั้งและไม่เกิน 3 ครั้ง
update public.lesson_progress set scores = array[best_score] where attempts > 0 and cardinality(scores) = 0;
update public.lesson_progress set attempts = least(attempts, 3);
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'lesson_progress_attempts_max') then
    alter table public.lesson_progress add constraint lesson_progress_attempts_max check (attempts between 0 and 3);
  end if;
end $$;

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
