# PROGRESS

## Done
- Auth + roles (step 1), fees + verify + admin challans (step 2) — `npm run test-fees` 22/22 verify cases PASS.
- Security: .gitignore covers .env, SECRETS.local.md, HANDOFF.md, dataset/, backend/seed-data/, *.zip. DB password never in git history (checked).
- Seed fixed (partial unique index on verificationCode), reads backend/seed-data (fallback ../dataset).
- Backend: registration (atomic seats + credits, waitlist, auto-promotion, drop, slots, window), course cache, rate limits, admin (stats, courses, windows, students, CSV), date sheet (clash detection, publish, revised + notifications), online exams (server timer, autosave, sweeper auto-submit, late reject, auto-grade), results (GPA/CGPA, publish, marks correction, stats, CSV).
- `npm run load-test`: 5/50 PASS.

## Done (frontend)
- Student + admin + teacher pages built (2 agents), browser-checked: registration, exam timer at 360px, admin date sheet clashes, dashboard, challans, verify. 8 screenshots in screenshots/.

## In progress
- Deploy on Render (render.yaml ready; user deploys).
- Deployment: backend serves frontend/dist; root `npm run build` / `npm start`. Not deployed yet.

## Next
- Run test-api, browser check 360/768/1366, screenshots/, ZIP (needs TeamID).

## Commands
- backend: `npm install`, `npm run seed`, `npm start`, `npm run load-test`, `npm run test-api`, `npm run test-fees` (server running)
- frontend: `npm install`, `npm run dev`

## File map
- backend/controllers: auth, fee, registration, exam, result, admin; routes/*; models/*; utils/{rules,grading,code,generateToken}; loadTest.js; test-api.js; seed.js
- frontend/src: api.js, auth/, components/, pages/{student,admin,teacher}

## Decisions
- Compensating atomic updates instead of transactions (no write-conflict retries under contention).
- Seat transferred directly to waitlist head on drop.
- Student clash = same semester, overlapping time.

## How to resume
Read this file, `git log`, run `npm run test-api` in backend.
