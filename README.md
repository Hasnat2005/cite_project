# University Chaos — Smart Registration & Fee Portal (CITE 2026)

Full-stack portal: Express + Mongoose (MongoDB Atlas) API, React + Vite frontend. All data is synthetic.

## Setup and run

Requirements: Node 18+ and a MongoDB connection string (Atlas free tier or local `mongod`).

```bash
# 1. Backend
cd backend
cp .env.example .env          # then set MONGODB_URI and JWT_SECRET
npm install
npm run seed                  # repeatable: drops and reloads all collections from backend/seed-data
npm start                     # API on http://localhost:5000

# 2. Frontend (new terminal)
cd frontend
npm install
npm run dev                   # http://localhost:5173 (proxies /api to :5000)
```

Single-service production build (used for deployment): from the repo root run `npm run build`, then `npm start`. The backend serves `frontend/dist`.

Extra scripts (in `backend/`): `npm run load-test`, `npm run test-api` (judge edge cases), `npm run test-fees` (needs the server running; checks the 22 verify cases).

## Demo accounts

All students: password `Student@123`. Log in with roll number or email.

| Role | Roll number | Password | Situation |
|---|---|---|---|
| Admin | ADMIN-001 | Admin@123 | Full access |
| Teacher | TCH-001 | Teacher@123 | Creates online exams, enters marks |
| Student | FA24-BCS-001 | Student@123 | Sem 6, paid, happy path, in CSC361/CSC362 (quiz open) |
| Student | FA24-BCS-002 | Student@123 | Sem 6, paid, races for last CSC363 seat |
| Student | FA24-BCS-003 | Student@123 | Sem 6, **unpaid**: registration and exam blocked |
| Student | FA24-BSE-001 | Student@123 | Already in CSC363 (duplicate test) |
| Student | FA24-BAI-002 | Student@123 | 17 credits: adding CSC363 fails credit limit |
| Student | FA25-BCS-001 | Student@123 | Sem 4, window closed |
| Student | FA25-BCS-002 | Student@123 | Sem 4, unpaid + defaulter |
| Student | FA23-BCS-001 | Student@123 | Sem 8, CGPA 3.68 |
| Student | FA26-BCS-001 | Student@123 | Sem 2, fresh student |

Seed gives 200 students (42 unpaid, 7 rejected, defaulters), 24 courses (CSC363 = 3 seats, CSC366 = 5, CSC485 = 4), 24 date sheet exams with a deliberate room clash (CSC241/CSC361 in LH-2) and student clash (CSC362/CSC365), and 3 MCQ quizzes of 10 questions (CSC361 open for 4 hours after seeding).

## Load test

```bash
cd backend && npm run load-test
```

Empties the 5-seat course CSC366, fires 50 simultaneous `POST /api/registrations` from 50 different paid semester-6 students against an in-process server, prints the result and restores the data. Expected output:

```
Rejected: {"COURSE_FULL":45}
DB check: enrolledCount=5, registered rows=5, totalSeats=5
SUCCESSFUL REGISTRATIONS: 5 / 50  (expected exactly 5) -> PASS
Data restored.
```

## Key design choices

- **Seats (no overbooking):** one atomic MongoDB update `findOneAndUpdate({_id, $expr: {$lt: ['$enrolledCount','$totalSeats']}}, {$inc: {enrolledCount: 1}})`. The check and the increment happen inside the database in one operation, so 50 parallel requests cannot all see "1 seat left". No read-then-write.
- **Credit limit:** same idea on the user: `findOneAndUpdate({_id, registeredCredits: {$lte: 18 - ch}}, {$inc: {registeredCredits: ch}})`. If the seat step then fails, the credits are released (compensation).
- **Double click:** unique index on (student, course) in `registrations`; the losing request rolls back its seat and credits and returns "already registered".
- **Waitlist:** when full, the student can join the waitlist (FIFO by createdAt). On drop, the seat is handed directly to the first eligible waitlisted student (paid, within credits) and they get an in-app notification; otherwise the seat is released.
- **Payment:** `findOneAndUpdate({_id, student: me, status: 'generated'}, {status: 'paid', paidAt, verificationCode})`. Only one request can flip `generated -> paid`; repeats return the existing paid challan. Codes are 8 random characters from `crypto.randomBytes`, unique index.
- **Exam timer:** the server stores `startedAt`; deadline = min(startedAt + duration, closesAt). The browser only displays a countdown computed from the server deadline, so refresh resumes the same attempt with saved answers (autosaved per click). A background sweeper auto-submits expired attempts even if the browser is closed; submissions after the deadline (+5 s grace) are rejected and only answers saved in time count. `correctIndex` is never sent to the browser.
- **Security:** bcrypt password hashes, JWT (8 h), role middleware on every API route, students' data always filtered by the token's user id (no student id in URLs), friendly JSON errors (no stack traces), rate limits.

## Load-handling techniques

1. Staggered registration slots per student (shown on the Registration page; early access blocked on the server with `SLOT_NOT_STARTED`).
2. Atomic seat/credit updates (correctness under concurrency).
3. Pagination and filtering on courses, students and challans.
4. Indexes: rollNumber, email, challanNumber, verificationCode, course code, (student, course), (course, status, createdAt), slots by student.
5. 3-second in-memory cache of the course list per semester.
6. Rate limiting: login 30/min per IP, registration 20/min per student, verify 120/min per IP.
7. Lightweight responses (`select`/`lean`, only needed fields).
8. Loading, retry and optimistic UI states in the frontend.

## Grading scale (CGPA = Σ(grade points × credit hours) / Σ credit hours)

| Marks % | Grade | Points |
|---|---|---|
| 85+ | A | 4.00 |
| 80-84 | A- | 3.67 |
| 75-79 | B+ | 3.33 |
| 70-74 | B | 3.00 |
| 65-69 | B- | 2.67 |
| 60-64 | C+ | 2.33 |
| 55-59 | C | 2.00 |
| 50-54 | D | 1.00 |
| <50 | F | 0.00 |

Several published exams in the same course and semester are combined (sum of marks / sum of totals) before grading. History results use their recorded grade points. The calculation matches `expected_cgpa` for all students.

## Known limitations / improvements

- Rate limiter and course cache are in-memory (single instance). With more time: Redis for both, and a queue for registration-day bursts.
- Teacher is not linked to specific courses in the dataset, so the teacher can create online exams / enter marks for any course.
- Student clash detection groups students by semester.
- Notifications are in-app only (no email). Optional extras (QR, PDF, Socket.IO) not implemented.

## Deployment (Render, free)

`render.yaml` defines one Node web service: build `npm run build` (installs both apps and builds the frontend), start `npm start` (Express serves the API and `frontend/dist`). In Render: New > Blueprint > this repo, then set `MONGODB_URI`. In Atlas allow network access from 0.0.0.0/0. Seed the database once from a local machine with `npm run seed`.

## UI design

Design system in `frontend/src/ui` (see `DESIGN.md`): light and dark themes (WCAG AA), Bricolage Grotesque + Figtree (self-hosted via @fontsource), Lucide icons, collapsible sidebar on desktop, bottom tab bar on phones, Ctrl+K command palette, notifications drawer, toasts, skeleton/empty/error-with-retry states, lazy-loaded pages.
Two signature pieces: the **seat meter** (segments per seat, amber when nearly full, red when full, waitlist position) and the **verified challan** (document with seal, copyable code and a QR that opens the Verify page prefilled).
Campus photos go in `frontend/public/campus-1.jpg` (login), `campus-2.jpg` (dashboard banner), `campus-3.webp` (campus card); a plain color shows if missing. The campus map is a free OpenStreetMap embed (no key).

Live: https://university-chaos.vercel.app (Vercel). Deploy: `npx vercel --prod`; needs MONGODB_URI and JWT_SECRET env vars and Atlas network access 0.0.0.0/0.
