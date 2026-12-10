# Campus Pulse

A full-stack academic analytics portal built with React + Vite, Express, Three.js, MongoDB, JWT authentication, bcrypt password hashing, faculty leave approvals, and on-device academic risk & GPA predictions.

## Requirements
- Node.js 18 or newer
- MongoDB Atlas database (or local MongoDB)

## 1. Install
```bash
npm install
```

## 2. Configure `.env`
1. Copy `.env.example` to `.env` (already configured in this workspace).
2. Set `MONGODB_URI` to your MongoDB connection string.
3. Set `JWT_SECRET` to a strong random secret (32+ characters).
4. Set `FACULTY_SIGNUP_CODE` to a private code shared only with authorized faculty.
5. Optional: set `ANTHROPIC_API_KEY` to enable the external Claude AI coach. On-device predictive analytics work without an API key.

## 3. Run in development
```bash
npm run dev
```
Open http://localhost:5173 (Vite proxies `/api` requests to Express on port 3000).

## 4. Build and run production
```bash
npm start
```
Open http://localhost:3000.

## Features
- **Authentication & Security**: Student and Faculty registration/login with bcrypt-hashed passwords, signed 7-day JWTs, timing-safe faculty signup code validation, and real university roll number persistence (`studentId` / `rollNo`).
- **Student Dashboard**: Attendance tracking & live session logger, marks & assessment editor, GPA history & trajectory analytics, 3D WebGL subject skyline, assignments & deadlines, on-device AI predictions & what-if simulator, leave application system, and editable profile.
- **Faculty Console**: Student roster & performance management (with live attendance/marks editing in MongoDB), cohort attendance analytics, academic risk monitoring queue, leave approval/rejection with automatic authorized attendance credit, and faculty profile settings.

## API Overview
- `GET /api/health`
- `POST /api/auth/signup` & `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`, `PUT /api/auth/me`
- `GET /api/records/me`, `PUT /api/records/me`
- `GET /api/students` (faculty), `PUT /api/students/:id/records` (faculty)
- `GET /api/leaves`, `POST /api/leaves`, `PATCH /api/leaves/:id` (faculty)
- `POST /api/ai-advice` (authenticated, optional)
