let me, timerId = null;

(async () => {
  me = await requireRole('student');
  if (!me) return;
  document.getElementById('who').textContent = me.full_name;
  show('notes');
})();

function show(tab) {
  clearInterval(timerId);
  document.querySelectorAll('.tab').forEach(t => t.hidden = t.id !== 'tab-' + tab);
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  ({ notes: loadNotes, assignments: loadAssignments, quizzes: loadQuizzes, announcements: loadAnnouncements, profile: loadProfile })[tab]();
}
const box = id => document.getElementById('tab-' + id);

// ---------- Notes ----------
async function loadNotes() {
  const { data, error } = await db.from('notes').select('*').order('created_at', { ascending: false });
  if (error) return toast(error.message);
  box('notes').innerHTML = '<h2>Notes</h2>' + (data.length ? data.map(n => `
    <div class="card row"><div><strong>${esc(n.title)}</strong><div class="muted">${esc(n.description)} · ${fmt(n.created_at)}</div></div>
    <a class="btn" href="${esc(n.file_url)}" target="_blank" download>Download</a></div>`).join('')
    : '<p class="muted">No notes yet. Your professor will upload them here.</p>');
}

// ---------- Assignments ----------
async function loadAssignments() {
  const [a, s] = await Promise.all([
    db.from('assignments').select('*').order('due_date'),
    db.from('submissions').select('*').eq('student_id', me.id)
  ]);
  if (a.error) return toast(a.error.message);
  const mine = Object.fromEntries((s.data || []).map(x => [x.assignment_id, x]));
  box('assignments').innerHTML = '<h2>Assignments</h2>' + (a.data.length ? a.data.map(x => {
    const sub = mine[x.id], late = isPast(x.due_date);
    let status = sub ? (sub.marks != null ? `<span class="tag ok">Graded ${sub.marks}/${x.max_marks}</span>` : '<span class="tag info">Submitted</span>')
                     : late ? '<span class="tag bad">Missed – deadline passed</span>' : '<span class="tag warn">Pending</span>';
    let action = '';
    if (sub) action += `<div class="muted">Your file: <a href="${esc(sub.file_url)}" target="_blank">view</a>${sub.feedback ? ' · Feedback: ' + esc(sub.feedback) : ''}</div>`;
    if (!late && !(sub && sub.marks != null)) action += `
      <input type="file" id="f-${x.id}"><input id="c-${x.id}" placeholder="Comment (optional)">
      <button class="btn" onclick="submitAssignment('${x.id}')">${sub ? 'Re-submit' : 'Submit'}</button>`;
    return `<div class="card"><div class="row"><strong>${esc(x.title)}</strong>${status}</div>
      <p>${esc(x.description)}</p><div class="muted">Due ${fmt(x.due_date)} · ${x.max_marks} marks</div>${action}</div>`;
  }).join('') : '<p class="muted">No assignments yet.</p>');
}
async function submitAssignment(id) {
  const f = document.getElementById('f-' + id).files[0];
  if (!f) return toast('Choose a file first.');
  try {
    toast('Uploading…');
    const url = await uploadFile(f, 'submissions/' + me.id);
    const { error } = await db.from('submissions').upsert(
      { assignment_id: id, student_id: me.id, file_url: url, comment: document.getElementById('c-' + id).value, submitted_at: new Date().toISOString() },
      { onConflict: 'assignment_id,student_id' });
    if (error) throw error;
    toast('Submitted!'); loadAssignments();
  } catch (e) { toast('Failed: ' + (e.message || 'deadline may have passed')); }
}

// ---------- Quizzes ----------
async function loadQuizzes() {
  const [q, at] = await Promise.all([
    db.from('quizzes').select('*').order('due_date'),
    db.from('quiz_attempts').select('*').eq('student_id', me.id)
  ]);
  if (q.error) return toast(q.error.message);
  const done = Object.fromEntries((at.data || []).map(x => [x.quiz_id, x]));
  box('quizzes').innerHTML = '<h2>Quizzes</h2><div id="quiz-area"></div>' + (q.data.length ? q.data.map(x => {
    const a = done[x.id], late = isPast(x.due_date);
    return `<div class="card row"><div><strong>${esc(x.title)}</strong>
      <div class="muted">Due ${fmt(x.due_date)} · ${x.duration_minutes} min</div></div>
      ${a ? `<span class="tag ok">Score ${a.score}/${a.total}</span>`
        : late ? '<span class="tag bad">Closed</span>'
        : `<button class="btn" onclick="startQuiz('${x.id}',${x.duration_minutes})">Start quiz</button>`}</div>`;
  }).join('') : '<p class="muted">No quizzes yet.</p>');
}
async function startQuiz(id, mins) {
  if (!confirm('Start now? The timer begins and you can only attempt once.')) return;
  const { data, error } = await db.from('quiz_questions').select('*').eq('quiz_id', id);
  if (error || !data.length) return toast('This quiz has no questions.');
  window._qs = data; window._qid = id;
  box('quizzes').innerHTML = `<div id="timer"></div><h2>Quiz</h2><form id="quizform">` + data.map((q, i) => `
    <div class="card"><strong>${i + 1}. ${esc(q.question)}</strong>` +
    ['a', 'b', 'c', 'd'].map(o => `<label class="opt"><input type="radio" name="q${i}" value="${o}">${esc(q['option_' + o])}</label>`).join('') +
    `</div>`).join('') + `<button type="button" class="btn" onclick="submitQuiz()">Submit quiz</button></form>`;
  let left = mins * 60; const t = document.getElementById('timer');
  const tick = () => { t.textContent = `Time left ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; if (left-- <= 0) submitQuiz(); };
  tick(); timerId = setInterval(tick, 1000);
  document.onvisibilitychange = () => { if (document.hidden && timerId) toast('Please stay on this tab during the quiz.'); };
}
async function submitQuiz() {
  clearInterval(timerId); timerId = null; document.onvisibilitychange = null;
  let score = 0;
  window._qs.forEach((q, i) => {
    const c = document.querySelector(`input[name="q${i}"]:checked`);
    if (c && c.value === q.correct_option) score++;
  });
  const { error } = await db.from('quiz_attempts').insert({ quiz_id: window._qid, student_id: me.id, score, total: window._qs.length });
  if (error) toast('Could not save: ' + error.message);
  else toast(`You scored ${score}/${window._qs.length}`);
  show('quizzes');
}

// ---------- Announcements ----------
async function loadAnnouncements() {
  const { data } = await db.from('announcements').select('*').order('created_at', { ascending: false });
  box('announcements').innerHTML = '<h2>Announcements</h2>' + ((data || []).length ? data.map(a => `
    <div class="card"><strong>${esc(a.title)}</strong><p>${esc(a.body)}</p><div class="muted">${fmt(a.created_at)}</div></div>`).join('')
    : '<p class="muted">Nothing posted yet.</p>');
}

// ---------- Profile & progress ----------
async function loadProfile() {
  const [a, s, q, at] = await Promise.all([
    db.from('assignments').select('id', { count: 'exact', head: true }),
    db.from('submissions').select('marks').eq('student_id', me.id),
    db.from('quizzes').select('id', { count: 'exact', head: true }),
    db.from('quiz_attempts').select('score,total').eq('student_id', me.id)
  ]);
  const graded = (s.data || []).filter(x => x.marks != null);
  box('profile').innerHTML = `<h2>Profile</h2><div class="card">
    <p><strong>${esc(me.full_name)}</strong><br><span class="muted">${esc(me.email)}</span></p>
    <p>Assignments submitted: <strong>${(s.data || []).length}</strong> of ${a.count ?? 0}<br>
    Quizzes attempted: <strong>${(at.data || []).length}</strong> of ${q.count ?? 0}<br>
    Average assignment marks: <strong>${graded.length ? (graded.reduce((t, x) => t + x.marks, 0) / graded.length).toFixed(1) : '–'}</strong></p></div>`;
}
