# Project: Arduino UNO 3D course (Thai / English / Chinese)

Single Vite app. 24 lessons (16 core + 8 applied). Content is data, not code. Sister site of pc-build-course (same look and rules).

## Stack
Vite · React 19 · TypeScript strict · three + @react-three/fiber + drei · Supabase (auth, progress) · marked · plain CSS

## Layout
src/App.tsx            shell: rail, header (lang + progress), lesson layout (stage / panel tabs / strip), home, catalog, animation, settings
src/Book.tsx           content tab (textbook: intro, objectives, numbered sections with icons, terms, exercises) + narration parts
src/Viewer.tsx         3D tab: board + lesson parts, click to read (hardware.json), explode slider; also the 3D parts catalog
src/Practice.tsx       hands-on: wire mode (click part pin ↔ Arduino pin, wrong = red), demo (Next ▶), hint, upload → simulation;
                       click mode (unit 1), choose mode (units 2–3); SimPanel (sliders/buttons/cards/keypad/phone, Serial Monitor, buzzer sound)
src/sims.ts            simulations that mimic each lesson's sample code (no real compiling)
src/parts.ts           board pin coordinates (logical names: GND, A4=SDA, A5=SCL), part pin lists/sizes, auto layout
src/three/Board.tsx    procedural ARDULAB UNO R3 board (fictional name), silkscreen pin labels, clickable sub-parts
src/three/Parts.tsx    procedural part modules (pins at the back edge, facing the board)
src/Guide.tsx  src/Quiz.tsx  src/Login.tsx  src/Staff.tsx  src/MyResults.tsx  src/speech.ts  src/progress.ts  src/auth.ts
content-src/uNN.md     lesson source text (Thai) — edit here, then run the scripts
scripts/build_content.py   uNN.md → src/content/text/th/lessons/NN.json (+ index.json) and runs practice.py
scripts/practice.py    hands-on steps per lesson (parts, wires, sim) → src/content/models/lessons/NN.json + practice prompts
scripts/hardware.py    3D catalog / board part names in th, en, zh → src/content/text/<lang>/hardware.json
sql/setup.sql + sql/make-admin.sql + sql/upgrade-quiz.sql (for databases created with the first setup.sql)   supabase/functions/admin-users (list/create/bulk/update/reset_password/reset_device/reset_quiz/delete)

## Rules
- Never hard-code lesson content in components; edit content-src/*.md or scripts/*.py and re-run `npm run content`.
- Every lesson: exactly 10 quiz questions, 4 options ก ข ค ง (build_content.py asserts this). Correct answers are spread evenly over the 4 positions.
- Quiz: 3 attempts per lesson, every score kept in lesson_progress.scores; best_score kept; pass ≥ 7. Enforced in the database:
  submit_quiz() RPC + protect_quiz trigger (clients cannot write scores/attempts/best_score/parts.quiz). Teacher reset = admin-users action reset_quiz (attempts → 0, history kept).
  No answer key is ever shown to students (only the total score).
- Wire step ids: "<partId>.<pin>" → Arduino pin name (D0–D13, A0–A5, 5V, 3V3, GND). Part kinds must exist in src/parts.ts.
- Mains / gas lessons (15, 19, 23) keep a visible ⚠️ safety line.
- Fictional model names only, no real brand logos. Book images must be our own renders.
- Login domain: <name>@arduinolab.example.com (LOGIN_DOMAIN in src/auth.ts and the function).
- Never put secret/service_role keys in web code. Vercel env: VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY only.
- Guest mode only in DEV with VITE_ALLOW_GUEST=1 (screenshots/tests); never on the real site.

## Lesson images
public/img/lessons/NN.webp = our own renders (800×500) used on home cards and the book header.
Re-capture after changing a lesson's parts/steps: `VITE_ALLOW_GUEST=1 npx vite --port 5179` then `python3 scripts/capture-lessons.py 1 24` (needs playwright + Chrome).

## Not done yet
- Lesson text in en/zh (UI and 3D catalog are translated; lessons fall back to Thai with a note). Add src/content/text/en|zh/lessons/NN.json.
- Narration MP3 files (browser voice is used until public/audio/<lang>/<lesson>/<n>.mp3 exist).
- Figures inside book sections, teacher/student Word manuals.

## Done check
npx tsc --noEmit && npm run build   (then open the lesson in the browser)

## Commands
npm run dev · npm run build · npm run content (python3) · VITE_ALLOW_GUEST=1 npm run dev (DEV only)
