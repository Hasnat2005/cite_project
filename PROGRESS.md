# PROGRESS

## Done
- Step 1: Auth + roles (login roll/email+bcrypt+JWT, /api/auth/me, logout; role middleware; protected frontend routes; Access Denied; shared layout; student dashboard).
- Step 2: Fees & fraud prevention (student my-challan, atomic simulated pay with unique 8-char crypto code, idempotent already-paid, reject blocked, 404/400 guards; public verify endpoint with GENUINE_PAID/INVALID_CODE/UNPAID/REJECTED/NOT_FOUND precedence, masked name, no code leak, rate-limited; admin challans list filter/search/pagination + atomic reject clears verificationCode; frontend fee page/dashboard card/verify page/admin challans page; test-fees script).

## Pending
- Step 3-10 per prompt (registration+load test, waitlist/slots, admin dashboard, date sheet, online exam, results/CGPA, load handling polish, final submission).

## File map
- backend/: config/db.js, models/*, middleware/{auth,errorHandler,rateLimit}.js, controllers/{authController,feeController}.js, routes/{authRoutes,feeRoutes,adminRoutes}.js, utils/{generateToken,code}.js, server.js, seed.js, test-fees.js
- frontend/: src/{api.js,main.jsx,App.jsx,index.css}, src/auth/AuthContext.jsx, src/components/{Layout,ProtectedRoute}.jsx, src/pages/* (Login, VerifyChallan, student Dashboard/Fees, admin Challans, etc.)

## Known bugs / notes
- Backend uses DNS 8.8.8.8/1.1.1.1 workaround for SRV lookup on this machine.
- Frontend Verify/other module pages beyond Step 2 are placeholders until their steps.
- Verify endpoint is rate-limited (120/min/IP) to allow scripted checks while still protecting the route.
