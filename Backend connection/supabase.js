// 1) Paste your own values from Supabase > Project Settings > API
const SUPABASE_URL = 'YOUR_SUPABASE_URL';
const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';

const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ---------- shared helpers ----------
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function fmt(d) { return new Date(d).toLocaleString([], {dateStyle:'medium', timeStyle:'short'}); }
function isPast(d) { return new Date(d) <= new Date(); }
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.style.display = 'block';
  setTimeout(() => t.style.display = 'none', 2800);
}
async function requireRole(role) {
  const { data: { session } } = await db.auth.getSession();
  if (!session) { location.href = 'index.html'; return null; }
  const { data: p } = await db.from('profiles').select('*').eq('id', session.user.id).single();
  if (!p || p.role !== role) { location.href = 'index.html'; return null; }
  return { ...p, email: session.user.email };
}
async function logout() { await db.auth.signOut(); location.href = 'index.html'; }
async function uploadFile(file, folder) {
  const safe = file.name.replace(/[^\w.\-]/g, '_');
  const path = `${folder}/${Date.now()}_${safe}`;
  const { error } = await db.storage.from('files').upload(path, file);
  if (error) throw error;
  return db.storage.from('files').getPublicUrl(path).data.publicUrl;
}
