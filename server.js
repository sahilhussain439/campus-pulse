require('dotenv').config();
const crypto = require('crypto');
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const DIST = path.join(__dirname, 'client', 'dist');
const JWT_SECRET = process.env.JWT_SECRET;

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.json({ limit: '250kb' }));

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['student', 'teacher'], default: 'student' },
  program: { type: String, default: 'B.Tech' },
  semester: { type: Number, default: 4 },
  studentId: { type: String, trim: true },
  joined: String
}, { timestamps: true });

const recordSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, unique: true, index: true },
  data: mongoose.Schema.Types.Mixed
}, { timestamps: true });

const leaveSchema = new mongoose.Schema({
  studentId: String,
  studentRollNo: String,
  studentName: String,
  subjectCode: String,
  from: String,
  to: String,
  days: Number,
  reason: String,
  status: { type: String, default: 'pending' },
  createdAt: String,
  reviewedAt: String,
  reviewedBy: String
});

const User = mongoose.model('User', userSchema);
const Record = mongoose.model('Record', recordSchema);
const Leave = mongoose.model('Leave', leaveSchema);

const safeUser = (u) => ({
  id: String(u._id),
  role: u.role,
  name: u.name,
  email: u.email,
  program: u.program,
  semester: u.semester,
  studentId: u.studentId || null,
  rollNo: u.studentId || null,
  joined: u.joined
});

const tokenFor = (u) => jwt.sign({ sub: String(u._id), role: u.role }, JWT_SECRET, { expiresIn: '7d' });

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const safeCompare = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
};

const auth = asyncHandler(async (req, res, next) => {
  const raw = (req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (!raw) return res.status(401).json({ error: 'Please log in.' });
  let payload;
  try {
    payload = jwt.verify(raw, JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Your session expired. Please log in again.' });
  }
  const user = await User.findById(payload.sub);
  if (!user) return res.status(401).json({ error: 'Session is no longer valid.' });
  req.user = user;
  next();
});

const teacherOnly = (req, res, next) =>
  req.user.role === 'teacher'
    ? next()
    : res.status(403).json({ error: 'Faculty access required.' });

const defaultRecords = () => ({
  subjects: [
    {
      code: 'CS301',
      name: 'Data Structures',
      credits: 4,
      present: 29,
      total: 36,
      authorized: 0,
      recent: [1, 1, 0, 1, 1, 1, 0, 1],
      marks: [
        { label: 'Quiz 1', max: 20, score: 16 },
        { label: 'Midterm', max: 50, score: 38 },
        { label: 'Assignment', max: 30, score: 25 }
      ]
    },
    {
      code: 'CS305',
      name: 'Database Systems',
      credits: 4,
      present: 31,
      total: 36,
      authorized: 0,
      recent: [1, 1, 1, 1, 0, 1, 1, 1],
      marks: [
        { label: 'Quiz 1', max: 20, score: 17 },
        { label: 'Midterm', max: 50, score: 40 },
        { label: 'Assignment', max: 30, score: 26 }
      ]
    },
    {
      code: 'MA201',
      name: 'Linear Algebra',
      credits: 3,
      present: 25,
      total: 36,
      authorized: 0,
      recent: [1, 0, 1, 1, 0, 1, 0, 1],
      marks: [
        { label: 'Quiz 1', max: 20, score: 13 },
        { label: 'Midterm', max: 50, score: 31 },
        { label: 'Assignment', max: 30, score: 22 }
      ]
    },
    {
      code: 'PH110',
      name: 'Applied Physics',
      credits: 3,
      present: 30,
      total: 36,
      authorized: 0,
      recent: [1, 1, 1, 0, 1, 1, 1, 1],
      marks: [
        { label: 'Quiz 1', max: 20, score: 15 },
        { label: 'Midterm', max: 50, score: 36 },
        { label: 'Assignment', max: 30, score: 24 }
      ]
    },
    {
      code: 'EN102',
      name: 'Technical Writing',
      credits: 2,
      present: 33,
      total: 36,
      authorized: 0,
      recent: [1, 1, 1, 1, 1, 1, 1, 0],
      marks: [
        { label: 'Quiz 1', max: 20, score: 18 },
        { label: 'Midterm', max: 50, score: 42 },
        { label: 'Assignment', max: 30, score: 27 }
      ]
    },
    {
      code: 'CS320',
      name: 'Machine Learning',
      credits: 4,
      present: 28,
      total: 36,
      authorized: 0,
      recent: [1, 1, 0, 1, 1, 0, 1, 1],
      marks: [
        { label: 'Quiz 1', max: 20, score: 16 },
        { label: 'Midterm', max: 50, score: 39 },
        { label: 'Assignment', max: 30, score: 26 }
      ]
    }
  ],
  gpaHistory: [
    { sem: 'Sem 1', gpa: 7.2 },
    { sem: 'Sem 2', gpa: 7.5 },
    { sem: 'Sem 3', gpa: 7.7 }
  ],
  assignments: [
    { id: 'a1', title: 'Binary tree implementation', subject: 'CS301', due: '2026-12-15', done: false },
    { id: 'a2', title: 'ER diagram for library system', subject: 'CS305', due: '2026-12-18', done: false },
    { id: 'a3', title: 'Eigenvalue problem set', subject: 'MA201', due: '2026-12-20', done: false },
    { id: 'a4', title: 'Lab report: optics', subject: 'PH110', due: '2026-12-22', done: false },
    { id: 'a5', title: 'Regression mini-project', subject: 'CS320', due: '2026-12-25', done: false }
  ]
});

const sanitizeRecords = (raw) => {
  if (!raw || !Array.isArray(raw.subjects) || !Array.isArray(raw.assignments)) {
    return null;
  }
  const subjects = raw.subjects.map((s, idx) => {
    const total = Math.max(0, Math.round(Number(s.total) || 0));
    const present = Math.min(total, Math.max(0, Math.round(Number(s.present) || 0)));
    const authorized = Math.min(present, Math.max(0, Math.round(Number(s.authorized) || 0)));
    const credits = Math.min(10, Math.max(1, Number(s.credits) || 3));
    const recent = Array.isArray(s.recent)
      ? s.recent.slice(-12).map((v) => (v ? 1 : 0))
      : [];
    const marks = Array.isArray(s.marks)
      ? s.marks.map((m) => {
          const max = Math.max(1, Number(m.max) || 100);
          const score = Math.min(max, Math.max(0, Number(m.score) || 0));
          return {
            label: String(m.label || 'Assessment').trim().slice(0, 60),
            max,
            score
          };
        })
      : [];
    return {
      code: String(s.code || `SUB${idx + 1}`).trim().slice(0, 20),
      name: String(s.name || 'Subject').trim().slice(0, 100),
      credits,
      present,
      total,
      authorized,
      recent,
      marks
    };
  });

  const gpaHistory = Array.isArray(raw.gpaHistory)
    ? raw.gpaHistory.map((g, i) => ({
        sem: String(g.sem || `Sem ${i + 1}`).trim().slice(0, 30),
        gpa: Math.min(10, Math.max(0, Number(g.gpa) || 0))
      }))
    : [];

  const assignments = raw.assignments.map((a, i) => ({
    id: String(a.id || `a_${Date.now()}_${i}`).slice(0, 60),
    title: String(a.title || 'Untitled Task').trim().slice(0, 140),
    subject: String(a.subject || 'General').trim().slice(0, 40),
    due: String(a.due || '').trim().slice(0, 40),
    done: Boolean(a.done)
  }));

  return { subjects, gpaHistory, assignments };
};

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'campus-pulse',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    aiCoach: Boolean(process.env.ANTHROPIC_API_KEY)
  });
});

const handleSignup = asyncHandler(async (req, res) => {
  const {
    name,
    email,
    password,
    program,
    department,
    semester,
    role = 'student',
    rollNo,
    studentId,
    facultyCode
  } = req.body || {};

  if (!name?.trim() || !email?.trim() || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }
  const mail = String(email).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (String(password).length < 8) {
    return res.status(400).json({ error: 'Use a password with at least 8 characters.' });
  }
  if (!['student', 'teacher'].includes(role)) {
    return res.status(400).json({ error: 'Invalid account role.' });
  }

  let cleanRoll;
  if (role === 'student') {
    const rawRoll = String(rollNo || studentId || '').trim();
    if (!rawRoll) {
      return res.status(400).json({ error: 'University roll number is required for student registration.' });
    }
    if (rawRoll.length < 2 || rawRoll.length > 32) {
      return res.status(400).json({ error: 'Roll number must be between 2 and 32 characters.' });
    }
    cleanRoll = rawRoll.toUpperCase();
    const rollExists = await User.exists({
      role: 'student',
      studentId: { $regex: new RegExp(`^${cleanRoll.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
    });
    if (rollExists) {
      return res.status(409).json({ error: 'A student with this university roll number is already registered.' });
    }
  } else {
    const expectedCode = process.env.FACULTY_SIGNUP_CODE;
    if (!expectedCode || !safeCompare(String(facultyCode || '').trim(), expectedCode.trim())) {
      return res.status(403).json({ error: 'The faculty signup code is incorrect.' });
    }
  }

  if (await User.exists({ email: mail })) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const u = await User.create({
    name: String(name).trim(),
    email: mail,
    passwordHash: await bcrypt.hash(String(password), 12),
    role,
    program: role === 'teacher'
      ? (String(program || department || '').trim() || 'Faculty')
      : (String(program || department || '').trim() || 'B.Tech'),
    semester: role === 'teacher' ? 0 : Math.min(10, Math.max(1, Number(semester) || 4)),
    studentId: role === 'student' ? cleanRoll : undefined,
    joined: new Date().toISOString().slice(0, 10)
  });

  if (role === 'student') {
    await Record.create({ userId: u._id, data: defaultRecords() });
  }

  res.status(201).json({ user: safeUser(u), token: tokenFor(u) });
});

app.post('/api/auth/signup', handleSignup);
app.post('/api/auth/register', handleSignup);

app.post('/api/auth/login', asyncHandler(async (req, res) => {
  const mail = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!mail || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  const u = await User.findOne({ email: mail });
  if (!u || !(await bcrypt.compare(password, u.passwordHash))) {
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  }
  res.json({ user: safeUser(u), token: tokenFor(u) });
}));

app.get('/api/auth/me', auth, (req, res) => {
  res.json({ user: safeUser(req.user) });
});

app.put('/api/auth/me', auth, asyncHandler(async (req, res) => {
  const { name, program, semester, rollNo, studentId, currentPassword, newPassword } = req.body || {};
  const user = req.user;

  if (name !== undefined) {
    const cleanName = String(name).trim();
    if (!cleanName) return res.status(400).json({ error: 'Name cannot be empty.' });
    user.name = cleanName;
  }
  if (program !== undefined) {
    const cleanProg = String(program).trim();
    if (cleanProg) user.program = cleanProg;
  }
  if (user.role === 'student' && semester !== undefined) {
    user.semester = Math.min(10, Math.max(1, Number(semester) || user.semester || 4));
  }
  if (user.role === 'student' && (rollNo !== undefined || studentId !== undefined)) {
    const rawRoll = String(rollNo ?? studentId ?? '').trim().toUpperCase();
    if (!rawRoll || rawRoll.length < 2 || rawRoll.length > 32) {
      return res.status(400).json({ error: 'University roll number must be 2–32 characters.' });
    }
    if (rawRoll !== (user.studentId || '').toUpperCase()) {
      const taken = await User.exists({
        _id: { $ne: user._id },
        role: 'student',
        studentId: { $regex: new RegExp(`^${rawRoll.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
      });
      if (taken) {
        return res.status(409).json({ error: 'Another student already uses that roll number.' });
      }
      user.studentId = rawRoll;
    }
  }

  if (newPassword) {
    if (!currentPassword) {
      return res.status(400).json({ error: 'Enter your current password to set a new password.' });
    }
    const ok = await bcrypt.compare(String(currentPassword), user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
    if (String(newPassword).length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters.' });
    }
    user.passwordHash = await bcrypt.hash(String(newPassword), 12);
  }

  await user.save();
  res.json({ user: safeUser(user) });
}));

app.get('/api/students', auth, teacherOnly, asyncHandler(async (req, res) => {
  const users = await User.find({ role: 'student' }).sort({ name: 1 });
  const students = await Promise.all(users.map(async (u) => {
    let doc = await Record.findOne({ userId: u._id });
    if (!doc) doc = await Record.create({ userId: u._id, data: defaultRecords() });
    return { ...safeUser(u), records: doc.data };
  }));
  res.json({ students });
}));

app.put('/api/students/:id/records', auth, teacherOnly, asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid student ID.' });
  }
  const student = await User.findOne({ _id: req.params.id, role: 'student' });
  if (!student) {
    return res.status(404).json({ error: 'Student not found.' });
  }
  const cleaned = sanitizeRecords(req.body?.records);
  if (!cleaned) {
    return res.status(400).json({ error: 'Invalid student records payload.' });
  }
  const doc = await Record.findOneAndUpdate(
    { userId: student._id },
    { $set: { data: cleaned } },
    { upsert: true, new: true }
  );
  res.json({ student: { ...safeUser(student), records: doc.data } });
}));

app.get('/api/records/me', auth, asyncHandler(async (req, res) => {
  let doc = await Record.findOne({ userId: req.user._id });
  if (!doc) doc = await Record.create({ userId: req.user._id, data: defaultRecords() });
  res.json({ records: doc.data });
}));

app.put('/api/records/me', auth, asyncHandler(async (req, res) => {
  const cleaned = sanitizeRecords(req.body?.records);
  if (!cleaned) {
    return res.status(400).json({ error: 'Invalid student records.' });
  }
  const doc = await Record.findOneAndUpdate(
    { userId: req.user._id },
    { $set: { data: cleaned } },
    { upsert: true, new: true }
  );
  res.json({ records: doc.data });
}));

app.get('/api/leaves', auth, asyncHandler(async (req, res) => {
  const q = req.user.role === 'teacher' ? {} : { studentId: String(req.user._id) };
  const rows = await Leave.find(q).sort({ createdAt: -1 }).lean();
  res.json({ leaves: rows.map((x) => ({ ...x, id: String(x._id) })) });
}));

app.post('/api/leaves', auth, asyncHandler(async (req, res) => {
  const { subjectCode, from, to, reason } = req.body || {};
  if (!subjectCode?.trim() || !from || !to || !reason?.trim()) {
    return res.status(400).json({ error: 'Choose a subject, both dates, and enter a reason.' });
  }
  const start = new Date(from);
  const end = new Date(to);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return res.status(400).json({ error: 'Invalid leave dates.' });
  }
  if (end < start) {
    return res.status(400).json({ error: 'The end date cannot be before the start date.' });
  }
  const days = Math.max(1, Math.round((end - start) / 86400000) + 1);
  if (days > 60) {
    return res.status(400).json({ error: 'Single leave request cannot exceed 60 days.' });
  }

  const l = await Leave.create({
    studentId: String(req.user._id),
    studentRollNo: req.user.studentId || '',
    studentName: req.user.name,
    subjectCode: String(subjectCode).trim(),
    from: String(from),
    to: String(to),
    days,
    reason: String(reason).trim(),
    status: 'pending',
    createdAt: new Date().toISOString()
  });
  res.status(201).json({ leave: { ...l.toObject(), id: String(l._id) } });
}));

app.patch('/api/leaves/:id', auth, teacherOnly, asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid leave request ID.' });
  }
  const { status } = req.body || {};
  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'Invalid leave decision.' });
  }
  const l = await Leave.findOne({ _id: req.params.id, status: 'pending' });
  if (!l) {
    return res.status(404).json({ error: 'Pending leave request not found.' });
  }
  l.status = status;
  l.reviewedAt = new Date().toISOString();
  l.reviewedBy = req.user.name;
  await l.save();

  if (status === 'approved' && mongoose.Types.ObjectId.isValid(l.studentId)) {
    let doc = await Record.findOne({ userId: new mongoose.Types.ObjectId(l.studentId) });
    if (!doc) {
      doc = await Record.create({ userId: new mongoose.Types.ObjectId(l.studentId), data: defaultRecords() });
    }
    const targetCode = String(l.subjectCode || '').trim().toLowerCase();
    const s = doc?.data?.subjects?.find(
      (x) =>
        String(x.code || '').trim().toLowerCase() === targetCode ||
        String(x.name || '').trim().toLowerCase() === targetCode
    );
    if (s) {
      s.total = (Number(s.total) || 0) + l.days;
      s.present = (Number(s.present) || 0) + l.days;
      s.authorized = (Number(s.authorized) || 0) + l.days;
      const recent = Array.isArray(s.recent) ? [...s.recent] : [];
      for (let i = 0; i < Math.min(l.days, 4); i++) recent.push(1);
      s.recent = recent.slice(-8);
      doc.markModified('data');
      await doc.save();
    }
  }

  res.json({ leave: { ...l.toObject(), id: String(l._id) } });
}));

app.post('/api/ai-advice', auth, asyncHandler(async (req, res) => {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    return res.status(503).json({
      error: 'Set ANTHROPIC_API_KEY in .env to enable the external Claude AI coach. On-device predictive analytics work without it.'
    });
  }
  const summary = String(req.body?.summary || '').slice(0, 4000);
  if (!summary) {
    return res.status(400).json({ error: 'Missing summary.' });
  }
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-3-5-sonnet-latest',
        max_tokens: 600,
        system: 'You are a supportive academic coach. Give 4-5 short, specific, actionable suggestions. Be encouraging and state predictions are estimates.',
        messages: [{ role: 'user', content: summary }]
      })
    });
    const data = await r.json();
    if (!r.ok) {
      return res.status(502).json({ error: data.error?.message || 'AI request failed.' });
    }
    res.json({ advice: (data.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n') });
  } catch {
    res.status(502).json({ error: 'Could not reach the AI service.' });
  }
}));

// Always return JSON for unknown /api routes (never HTML)
app.use('/api', (req, res) => {
  res.status(404).json({ error: `API route not found: ${req.method} ${req.originalUrl}` });
});

if (fs.existsSync(DIST)) {
  app.use(express.static(DIST));
  app.get('*', (req, res) => res.sendFile(path.join(DIST, 'index.html')));
} else {
  app.get('/', (req, res) => res.status(200).send('Campus Pulse API is running. Run npm run dev for the frontend.'));
}

// Global JSON error handler
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }
  if (err && err.code === 11000) {
    return res.status(409).json({ error: 'A duplicate record already exists.' });
  }
  if (err && (err.name === 'ValidationError' || err.name === 'CastError')) {
    return res.status(400).json({ error: err.message || 'Invalid request data.' });
  }
  console.error('Unhandled server error:', err);
  if (req.path.startsWith('/api')) {
    return res.status(err?.status || 500).json({ error: err?.message || 'Internal server error.' });
  }
  res.status(500).send('Internal server error.');
});

if (!JWT_SECRET) {
  console.error('Missing JWT_SECRET. Copy .env.example to .env and set secrets.');
  process.exit(1);
}
if (!process.env.MONGODB_URI) {
  console.error('Missing MONGODB_URI. Configure MongoDB in .env.');
  process.exit(1);
}

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('MongoDB connected');
    app.listen(PORT, () => console.log(`Campus Pulse running at http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });
