const TOKEN_KEY = 'cp_token';
const api = async (path, options = {}) => {
  const token = localStorage.getItem(TOKEN_KEY);
  const response = await fetch(`/api${path}`, { ...options, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) { if (response.status === 401) localStorage.removeItem(TOKEN_KEY); throw new Error(data.error || 'Something went wrong.'); }
  return data;
};
const persist = data => { localStorage.setItem(TOKEN_KEY, data.token); return data.user; };
export async function login(email, password) { return persist(await api('/auth/login', { method:'POST', body:JSON.stringify({email,password}) })); }
export async function signup(fields) { return persist(await api('/auth/signup', { method:'POST', body:JSON.stringify(fields) })); }
export async function currentUser() { if (!localStorage.getItem(TOKEN_KEY)) return null; try { return (await api('/auth/me')).user; } catch { return null; } }
export const logout = () => localStorage.removeItem(TOKEN_KEY);
export async function getStudents() { return (await api('/students')).students; }
export async function getRecords() { return (await api('/records/me')).records; }
export async function saveRecords(records) { return (await api('/records/me', { method:'PUT', body:JSON.stringify({records}) })).records; }
export async function getLeaves() { return (await api('/leaves')).leaves; }
export async function submitLeave(user, fields) { return (await api('/leaves', { method:'POST', body:JSON.stringify(fields) })).leave; }
export async function reviewLeave(id, status) { return (await api(`/leaves/${id}`, { method:'PATCH', body:JSON.stringify({status}) })).leave; }
export async function toggleAssignment(user, aid) { const rec = await getRecords(); const item = rec.assignments.find(x=>x.id===aid); if(item) item.done=!item.done; return saveRecords(rec); }
