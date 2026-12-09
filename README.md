<<<<<<< HEAD
# Campus Pulse v3

A React + Vite student portal with an Express API, MongoDB persistence, JWT sessions, secure password hashing, faculty leave approvals, and academic performance predictions.

## Requirements
- Node.js 18 or newer
- MongoDB Atlas database (or local MongoDB)

## 1. Install
Open this folder in VS Code / terminal and run:

```bash
npm install
```

## 2. Configure MongoDB and secrets
1. Copy `.env.example` to a new file named `.env` in the project root.
2. Set `MONGODB_URI` to your MongoDB connection string. In MongoDB Atlas, create a database user and allow your current IP in Network Access.
3. Change `JWT_SECRET` to a long random secret (32+ characters).
4. Set your own `FACULTY_SIGNUP_CODE`. Give this code only to authorized faculty.
5. Save `.env`. Never upload it to GitHub or share it publicly.

Example Windows PowerShell copy command:

```powershell
Copy-Item .env.example .env
```

## 3. Run in development

```bash
npm run dev
```

Open http://localhost:5173. The React development server proxies `/api` requests to the Express server on port 3000. Both MongoDB and the `.env` configuration must be available before starting.

## 4. Build and run production

```bash
npm start
```

Open http://localhost:3000.

## Accounts
- Create a student account from the sign-up screen.
- Faculty can choose **Faculty** as account type but must enter the `FACULTY_SIGNUP_CODE` configured in `.env`.
- The old browser-only demo account is intentionally not retained. Create the first faculty account using your private signup code.

## Features
- Student dashboard: attendance, marks, GPA history, assignments, leave applications, profile.
- On-device academic estimates: predicted SGPA, attendance projection, subject risk, and what-if attendance simulation.
- Faculty dashboard: student risk overview, pending leave approvals, approval history.
- MongoDB stores accounts, student records and leave requests.
- Passwords are hashed with bcrypt; sessions use signed JWTs.
- Optional AI coach: configure `ANTHROPIC_API_KEY` in `.env`. Core predictions do not require an AI key.

## API overview
- `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/records/me`, `PUT /api/records/me`
- `GET /api/students` (faculty)
- `GET /api/leaves`, `POST /api/leaves`, `PATCH /api/leaves/:id` (faculty for decisions)
- `GET /api/health`

## Important notes
- First login creates a sample academic record for the student. These are illustrative sample values; replace them with verified institutional data before using this for real academic decisions.
- Predictions are estimates for guidance, not official grades or placement/academic decisions.
- Keep `.env` private. Use HTTPS and set secure deployment secrets before deploying publicly. For a production university deployment, add institutional SSO, audit logging, rate limiting, backups and role provisioning.
=======
# campus-pulse
Student portal for attendance, academic performance and campus management.
>>>>>>> 4fd9cb0df101049149538328aaaadfa4d13b5e7e
