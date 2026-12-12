# PROGRESS

## Done
- Step 1: Auth + roles (login roll/email+bcrypt+JWT, /api/auth/me, logout; role middleware; protected frontend routes; Access Denied; shared layout; student dashboard).

## Pending
- Step 2-10 per prompt (fees/verify, registration+load test, waitlist/slots, admin dashboard, date sheet, online exam, results/CGPA, load handling polish, final submission).

## File map
- backend/: config/db.js, models/*, middleware/{auth,errorHandler}.js, controllers/authController.js, routes/authRoutes.js, utils/generateToken.js, server.js, seed.js
- frontend/: src/{api.js,main.jsx,App.jsx,index.css}, src/auth/AuthContext.jsx, src/components/{Layout,ProtectedRoute}.jsx, src/pages/*

## Known bugs / notes
- Backend uses DNS 8.8.8.8/1.1.1.1 workaround for SRV lookup on this machine.
- Frontend Verify/other module pages are placeholders until their steps.
