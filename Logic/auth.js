let current = 'login';
function mode(m) {
  current = m;
  document.getElementById('signup-only').hidden = m !== 'signup';
  document.getElementById('go').textContent = m === 'login' ? 'Log in' : 'Create account';
  document.getElementById('tab-login').className = 'btn' + (m === 'login' ? '' : ' alt');
  document.getElementById('tab-signup').className = 'btn' + (m === 'signup' ? '' : ' alt');
}
function setMsg(t) { document.getElementById('msg').textContent = t; }

async function submitForm() {
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  if (!email || password.length < 6) return setMsg('Enter an email and a password of at least 6 characters.');
  setMsg('Please wait…');
  if (current === 'signup') {
    const full_name = document.getElementById('name').value.trim();
    if (!full_name) return setMsg('Enter your full name.');
    const { error } = await db.auth.signUp({
      email, password,
      options: { data: { full_name, role: document.getElementById('role').value, prof_code: document.getElementById('code').value } }
    });
    if (error) return setMsg(error.message);
  }
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) return setMsg(error.message);
  redirect();
}
async function redirect() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) return;
  const { data: p } = await db.from('profiles').select('role').eq('id', session.user.id).single();
  if (p) location.href = p.role === 'professor' ? 'professor.html' : 'student.html';
}
redirect(); // already logged in? go straight to dashboard
