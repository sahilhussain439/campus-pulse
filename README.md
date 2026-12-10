# Campus Pulse

### Academic Performance Analytics & Student Management Portal

Campus Pulse is a full-stack academic analytics platform designed to help students monitor their academic progress and enable faculty members to manage student performance through a centralized dashboard.

The platform brings together attendance tracking, marks management, GPA analytics, academic risk monitoring, leave management, and predictive insights in one place.

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Application Modules](#application-modules)
- [Academic Prediction Engine](#academic-prediction-engine)
- [API Overview](#api-overview)
- [Getting Started](#getting-started)
- [Environment Configuration](#environment-configuration)
- [Running the Application](#running-the-application)
- [Future Improvements](#future-improvements)

---

## Overview

Campus Pulse provides two primary interfaces:

- **Student Portal:** Allows students to monitor attendance, marks, GPA trends, assignments, academic predictions, and leave applications.
- **Faculty Console:** Allows faculty members to view student performance, monitor academic risk, manage academic records, and review leave applications.

The application uses a React-based frontend, an Express backend, and MongoDB for persistent data storage.

---

## Features

### Student Portal

- Student registration and authentication.
- Personalized academic dashboard.
- Subject-wise attendance tracking.
- Attendance session logging.
- Marks and assessment management.
- GPA history and trajectory visualization.
- Academic performance predictions.
- Attendance what-if simulator.
- Assignment and deadline tracking.
- Leave application and status tracking.
- Editable student profile.

### Faculty Console

- Faculty registration with a protected signup code.
- Faculty dashboard with cohort-level statistics.
- Student roster and performance overview.
- Student attendance and marks management.
- Academic risk monitoring.
- Predicted SGPA insights.
- Leave application approval and rejection.
- Automatic attendance updates for approved leave.

### Additional Capabilities

- JWT-based authentication.
- Password hashing using bcrypt.
- MongoDB-backed data persistence.
- Protected API routes.
- Interactive charts and visualizations.
- 3D subject visualization using Three.js.
- Optional AI-powered academic coaching through the Anthropic API.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, Vite |
| Styling | CSS |
| Data Visualization | Charts, Three.js |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JSON Web Tokens (JWT) |
| Password Security | bcryptjs |
| AI Integration | Anthropic API (optional) |
| Development Tools | Git, GitHub, npm |

---

## System Architecture

```text
             STUDENT / FACULTY
                     |
                     v
             REACT FRONTEND
                (Vite)
                     |
                     | HTTP / REST API
                     v
             EXPRESS BACKEND
                     |
          +----------+----------+
          |          |          |
          v          v          v
      AUTHENTI-   ACADEMIC    LEAVE
      CATION      RECORDS     MANAGEMENT
          |          |          |
          +----------+----------+
                     |
                     v
                MONGODB
              (Mongoose)

                     |
                     v
             OPTIONAL AI COACH
              (Anthropic API)
```

---

## Application Modules

### 1. Student Dashboard

The student dashboard provides an overview of academic performance, including attendance, marks, GPA history, assignments, and academic insights.

### 2. Faculty Dashboard

The faculty console provides an overview of the student cohort, academic performance indicators, attendance statistics, and pending leave applications.

### 3. Attendance Management

Students can monitor attendance and simulate how attending upcoming classes affects their attendance percentage.

Faculty members can also update student attendance records.

### 4. Leave Management

Students can submit leave applications, while faculty members can approve or reject pending requests. Approved leave updates the relevant attendance records.

### 5. Academic Analytics

The application provides visual insights into GPA history, subject performance, attendance, and academic risk.

---

## Academic Prediction Engine

Campus Pulse includes an academic prediction module that analyzes available academic records to generate performance insights.

The prediction logic includes:

- Weighted calculations.
- Linear regression-based trend analysis.
- Sigmoid-based risk scoring.
- Rule-based academic insights.
- What-if attendance simulation.

These calculations help estimate academic performance trends and identify potential areas of concern.

**Note:** The current prediction engine uses statistical calculations and predefined logic rather than a separately trained machine-learning model.

---

## API Overview

The backend exposes REST API endpoints for authentication, academic records, student management, leave applications, and optional AI coaching.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Server and database health |
| POST | `/api/auth/signup` | Register an account |
| POST | `/api/auth/register` | Alternative registration route |
| POST | `/api/auth/login` | Authenticate a user |
| GET | `/api/auth/me` | Retrieve current user |
| PUT | `/api/auth/me` | Update user profile |
| GET | `/api/records/me` | Retrieve own academic records |
| PUT | `/api/records/me` | Update own academic records |
| GET | `/api/students` | Retrieve student roster (faculty) |
| PUT | `/api/students/:id/records` | Update student records (faculty) |
| GET | `/api/leaves` | Retrieve leave applications |
| POST | `/api/leaves` | Submit a leave application |
| PATCH | `/api/leaves/:id` | Review a leave application (faculty) |
| POST | `/api/ai-advice` | Request AI-generated advice |

---

## Getting Started

Follow these steps to run Campus Pulse locally.

### Prerequisites

Make sure you have the following installed:

- Node.js 18 or newer
- npm
- MongoDB Atlas account or a local MongoDB installation
- Git

### 1. Clone the repository

```bash
git clone https://github.com/sahilhussain439/campus-pulse.git
cd campus-pulse
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the root directory using `.env.example` as a reference.

Configure the required environment variables before starting the application.

### 4. Start the development server

```bash
npm run dev
```

The frontend runs through Vite, while the Express backend runs separately.

Open:

```text
http://localhost:5173
```

The backend is available at:

```text
http://localhost:3000
```

### 5. Production build

To build the frontend and start the production server:

```bash
npm start
```

Open:

```text
http://localhost:3000
```

---

## Environment Configuration

The application uses environment variables for database connectivity, authentication, faculty registration, and optional AI integration.

| Variable | Description |
|---|---|
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret used for signing JWTs |
| `PORT` | Backend server port (default: 3000) |
| `FACULTY_SIGNUP_CODE` | Private code required for faculty registration |
| `ANTHROPIC_API_KEY` | Optional API key for AI coaching |

Never commit your actual `.env` file or expose database credentials, API keys, or authentication secrets.

---

## Future Improvements

Potential areas for further development include:

- More detailed academic performance analytics.
- Expanded predictive analysis.
- Additional dashboard customization.
- Improved reporting and data export capabilities.

---
## Application Screenshots

### Student Dashboard
![Student Dashboard](screenshots/student-dashboard.png)

### Faculty Dashboard
![Faculty Dashboard](screenshots/faculty-dashboard.webp)

### Academic Risk Monitor
![Academic Risk Monitor](screenshots/faculty-dashboard.webp)

### Leave Management
![Leave Management](screenshots/leave-management.webp)

### Authentication
![Authentication](screenshots/authentication.webp)

## Repository

**GitHub:** https://github.com/sahilhussain439/campus-pulse

