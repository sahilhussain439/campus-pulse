require('dotenv').config();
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
app.use(express.json({ limit: '200kb' }));

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['student', 'teacher'], default: 'student' },
  program: { type: String, default: 'B.Tech' }, semester: { type: Number, default: 4 },
  studentId: String, joined: String
}, { timestamps: true });
const recordSchema = new mongoose.Schema({ userId: { type: mongoose.Schema.Types.ObjectId, unique: true, index: true }, data: mongoose.Schema.Types.Mixed }, { timestamps: true });
const leaveSchema = new mongoose.Schema({ studentId: String, studentName: String, subjectCode: String, from: String, to: String, days: Number, reason: String, status: { type: String, default: 'pending' }, createdAt: String, reviewedAt: String });
const User = mongoose.model('User', userSchema);
const Record = mongoose.model('Record', recordSchema);
const Leave = mongoose.model('Leave', leaveSchema);

const safeUser = u => ({ id: String(u._id), role: u.role, name: u.name, email: u.email, program: u.program, semester: u.semester, studentId: u.studentId, joined: u.joined });
const tokenFor = u => jwt.sign({ sub: String(u._id), role: u.role }, JWT_SECRET, { expiresIn: '7d' });
const auth = async (req, res, next) => {
  try {
    const raw = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!raw) return res.status(401).json({ error: 'Please log in.' });
    const payload = jwt.verify(raw, JWT_SECRET);
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ error: 'Session is no longer valid.' });
    req.user = user; next();
  } catch { return res.status(401).json({ error: 'Your session expired. Please log in again.' }); }
};
const teacherOnly = (req, res, next) => req.user.role === 'teacher' ? next() : res.status(403).json({ error: 'Faculty access required.' });

app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'campus-pulse', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected', aiCoach: Boolean(process.env.ANTHROPIC_API_KEY) }));
app.post('/api/auth/signup', async (req, res) => {
  try {
    const { name, email, password, program, semester, role = 'student', facultyCode } = req.body || {};
    if (!name?.trim() || !email?.trim() || !password) return res.status(400).json({ error: 'Name, email and password are required.' });
    if (password.length < 8) return res.status(400).json({ error: 'Use a password with at least 8 characters.' });
    if (!['student', 'teacher'].includes(role)) return res.status(400).json({ error: 'Invalid account role.' });
    if (role === 'teacher' && (!process.env.FACULTY_SIGNUP_CODE || facultyCode !== process.env.FACULTY_SIGNUP_CODE)) return res.status(403).json({ error: 'The faculty signup code is incorrect.' });
    const mail = email.trim().toLowerCase();
    if (await User.exists({ email: mail })) return res.status(409).json({ error: 'An account with this email already exists.' });
    const u = await User.create({ name: name.trim(), email: mail, passwordHash: await bcrypt.hash(password, 12), role, program: role === 'teacher' ? 'Faculty' : (program?.trim() || 'B.Tech'), semester: Math.min(10, Math.max(1, Number(semester) || 4)), studentId: role === 'student' ? 'CP' + Math.floor(100000 + Math.random() * 900000) : undefined, joined: new Date().toISOString().slice(0, 10) });
    res.status(201).json({ user: safeUser(u), token: tokenFor(u) });
  } catch (e) { res.status(500).json({ error: e.code === 11000 ? 'Email already registered.' : 'Could not create account.' }); }
});
app.post('/api/auth/login', async (req, res) => {
  const u = await User.findOne({ email: String(req.body?.email || '').trim().toLowerCase() });
  if (!u || !(await bcrypt.compare(String(req.body?.password || ''), u.passwordHash))) return res.status(401).json({ error: 'Email or password is incorrect.' });
  res.json({ user: safeUser(u), token: tokenFor(u) });
});
app.get('/api/auth/me', auth, (req, res) => res.json({ user: safeUser(req.user) }));
app.get('/api/students', auth, teacherOnly, async (req, res) => { const users = await User.find({ role: 'student' }).sort({ name: 1 }); const students = await Promise.all(users.map(async u => { let doc = await Record.findOne({ userId: u._id }); if (!doc) doc = await Record.create({ userId: u._id, data: defaultRecords() }); return { ...safeUser(u), records: doc.data }; })); res.json({ students }); });

const defaultRecords = () => ({ subjects: [
  { code:'CS301', name:'Data Structures', credits:4, present:29, total:36, authorized:0, recent:[1,1,0,1,1,1,0,1], marks:[{label:'Quiz 1',max:20,score:16},{label:'Midterm',max:50,score:38},{label:'Assignment',max:30,score:25}] },
  { code:'CS305', name:'Database Systems', credits:4, present:31, total:36, authorized:0, recent:[1,1,1,1,0,1,1,1], marks:[{label:'Quiz 1',max:20,score:17},{label:'Midterm',max:50,score:40},{label:'Assignment',max:30,score:26}] },
  { code:'MA201', name:'Linear Algebra', credits:3, present:25, total:36, authorized:0, recent:[1,0,1,1,0,1,0,1], marks:[{label:'Quiz 1',max:20,score:13},{label:'Midterm',max:50,score:31},{label:'Assignment',max:30,score:22}] },
  { code:'PH110', name:'Applied Physics', credits:3, present:30, total:36, authorized:0, recent:[1,1,1,0,1,1,1,1], marks:[{label:'Quiz 1',max:20,score:15},{label:'Midterm',max:50,score:36},{label:'Assignment',max:30,score:24}] },
  { code:'EN102', name:'Technical Writing', credits:2, present:33, total:36, authorized:0, recent:[1,1,1,1,1,1,1,0], marks:[{label:'Quiz 1',max:20,score:18},{label:'Midterm',max:50,score:42},{label:'Assignment',max:30,score:27}] },
  { code:'CS320', name:'Machine Learning', credits:4, present:28, total:36, authorized:0, recent:[1,1,0,1,1,0,1,1], marks:[{label:'Quiz 1',max:20,score:16},{label:'Midterm',max:50,score:39},{label:'Assignment',max:30,score:26}] }
], gpaHistory:[{sem:'Sem 1',gpa:7.2},{sem:'Sem 2',gpa:7.5},{sem:'Sem 3',gpa:7.7}], assignments:[{id:'a1',title:'Binary tree implementation',subject:'CS301',due:'2026-12-15',done:false},{id:'a2',title:'ER diagram for library system',subject:'CS305',due:'2026-12-18',done:false},{id:'a3',title:'Eigenvalue problem set',subject:'MA201',due:'2026-12-20',done:false},{id:'a4',title:'Lab report: optics',subject:'PH110',due:'2026-12-22',done:false},{id:'a5',title:'Regression mini-project',subject:'CS320',due:'2026-12-25',done:false}] });
app.get('/api/records/me', auth, async (req, res) => {
  let doc = await Record.findOne({ userId: req.user._id });
  if (!doc) doc = await Record.create({ userId: req.user._id, data: defaultRecords() });
  res.json({ records: doc.data });
});
app.put('/api/records/me', auth, async (req, res) => {
  if (!req.body?.records || !Array.isArray(req.body.records.subjects) || !Array.isArray(req.body.records.assignments)) return res.status(400).json({ error: 'Invalid student records.' });
  const doc = await Record.findOneAndUpdate({ userId: req.user._id }, { $set: { data: req.body.records } }, { upsert: true, new: true, runValidators: true });
  res.json({ records: doc.data });
});
app.get('/api/leaves', auth, async (req, res) => {
  const q = req.user.role === 'teacher' ? {} : { studentId: String(req.user._id) };
  res.json({ leaves: await Leave.find(q).sort({ createdAt: -1 }).lean().then(xs => xs.map(x => ({ ...x, id: String(x._id) }))) });
});
app.post('/api/leaves', auth, async (req, res) => {
  const { subjectCode, from, to, reason } = req.body || {};
  if (!subjectCode || !from || !to || !reason?.trim()) return res.status(400).json({ error: 'Choose a subject, both dates and enter a reason.' });
  if (new Date(to) < new Date(from)) return res.status(400).json({ error: 'The end date cannot be before the start date.' });
  const days = Math.max(1, Math.round((new Date(to) - new Date(from)) / 86400000) + 1);
  const l = await Leave.create({ studentId: String(req.user._id), studentName: req.user.name, subjectCode, from, to, days, reason: reason.trim(), status: 'pending', createdAt: new Date().toISOString() });
  res.status(201).json({ leave: { ...l.toObject(), id: String(l._id) } });
});
app.patch('/api/leaves/:id', auth, teacherOnly, async (req, res) => {
  const { status } = req.body || {};
  if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ error: 'Invalid leave decision.' });
  const l = await Leave.findOne({ _id: req.params.id, status: 'pending' });
  if (!l) return res.status(404).json({ error: 'Pending leave request not found.' });
  l.status = status; l.reviewedAt = new Date().toISOString(); await l.save();
  if (status === 'approved') {
    const doc = await Record.findOne({ userId: l.studentId });
    const s = doc?.data?.subjects?.find(x => x.code === l.subjectCode);
    if (s) { s.total += l.days; s.present += l.days; s.authorized = (s.authorized || 0) + l.days; await doc.save(); }
  }
  res.json({ leave: { ...l.toObject(), id: String(l._id) } });
});
app.post('/api/ai-advice', async (req, res) => {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(503).json({ error: 'Set ANTHROPIC_API_KEY in .env to enable the optional AI coach. Predictions work without it.' });
  const summary = String(req.body?.summary || '').slice(0, 4000);
  if (!summary) return res.status(400).json({ error: 'Missing summary.' });
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', { method:'POST', headers:{'content-type':'application/json','x-api-key':key,'anthropic-version':'2023-06-01'}, body:JSON.stringify({ model:process.env.ANTHROPIC_MODEL || 'claude-3-5-sonnet-latest', max_tokens:600, system:'You are a supportive academic coach. Give 4-5 short, specific, actionable suggestions. Be encouraging and state predictions are estimates.', messages:[{role:'user',content:summary}] }) });
    const data = await r.json(); if (!r.ok) return res.status(502).json({ error: data.error?.message || 'AI request failed.' });
    res.json({ advice:(data.content || []).filter(c=>c.type==='text').map(c=>c.text).join('\n') });
  } catch { res.status(502).json({ error:'Could not reach the AI service.' }); }
});
if (fs.existsSync(DIST)) { app.use(express.static(DIST)); app.get('*', (req,res)=>res.sendFile(path.join(DIST,'index.html'))); }
else app.get('/', (req,res)=>res.status(200).send('Campus Pulse API is running. Run npm run dev for the frontend.'));

if (!JWT_SECRET) { console.error('Missing JWT_SECRET. Copy .env.example to .env and set secrets.'); process.exit(1); }
if (!process.env.MONGODB_URI) { console.error('Missing MONGODB_URI. Configure MongoDB in .env.'); process.exit(1); }
mongoose.connect(process.env.MONGODB_URI).then(()=>{ console.log('MongoDB connected'); app.listen(PORT,()=>console.log(`Campus Pulse running at http://localhost:${PORT}`)); }).catch(err=>{ console.error('MongoDB connection failed:',err.message); process.exit(1); });
