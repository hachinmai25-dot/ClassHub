let me;
(async () => {
  me = await requireRole('professor');
  if (!me) return;
  document.getElementById('who').textContent = me.full_name;
  show('notes');
})();

function show(tab) {
  document.querySelectorAll('.tab').forEach(t => t.hidden = t.id !== 'tab-' + tab);
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  ({ notes: loadNotes, assignments: loadAssignments, quizzes: loadQuizzes, students: loadStudents, announcements: loadAnnouncements })[tab]();
}
const box = id => document.getElementById('tab-' + id);
const val = id => document.getElementById(id).value;
async function del(table, id, reload) {
  if (!confirm('Delete this? This cannot be undone.')) return;
  const { error } = await db.from(table).delete().eq('id', id);
  error ? toast(error.message) : (toast('Deleted'), reload());
}

// ---------- Notes ----------
async function loadNotes() {
  const { data } = await db.from('notes').select('*').order('created_at', { ascending: false });
  box('notes').innerHTML = `<h2>Notes</h2><div class="card">
    <label>Title</label><input id="n-title"><label>Description</label><input id="n-desc">
    <label>File</label><input type="file" id="n-file">
    <button class="btn" onclick="addNote()">Upload note</button></div>` +
    (data || []).map(n => `<div class="card row"><div><strong>${esc(n.title)}</strong><div class="muted">${esc(n.description)} · ${fmt(n.created_at)}</div></div>
      <span><a class="btn alt" href="${esc(n.file_url)}" target="_blank">Open</a> <button class="btn danger" onclick="del('notes','${n.id}',loadNotes)">Delete</button></span></div>`).join('');
}
async function addNote() {
  const f = document.getElementById('n-file').files[0];
  if (!val('n-title') || !f) return toast('Add a title and choose a file.');
  try {
    toast('Uploading…');
    const url = await uploadFile(f, 'notes');
    const { error } = await db.from('notes').insert({ title: val('n-title'), description: val('n-desc'), file_url: url, created_by: me.id });
    if (error) throw error;
    toast('Note uploaded'); loadNotes();
  } catch (e) { toast(e.message); }
}

// ---------- Assignments ----------
async function loadAssignments() {
  const { data } = await db.from('assignments').select('*').order('due_date', { ascending: false });
  box('assignments').innerHTML = `<h2>Assignments</h2><div class="card">
    <label>Title</label><input id="a-title"><label>Instructions</label><textarea id="a-desc" rows="3"></textarea>
    <label>Deadline</label><input type="datetime-local" id="a-due">
    <label>Max marks</label><input type="number" id="a-max" value="100">
    <button class="btn" onclick="addAssignment()">Publish assignment</button></div><div id="sub-area"></div>` +
    (data || []).map(a => `<div class="card"><div class="row"><div><strong>${esc(a.title)}</strong>
      <div class="muted">Due ${fmt(a.due_date)} · ${a.max_marks} marks ${isPast(a.due_date) ? '· <span class="tag bad">Closed</span>' : ''}</div></div>
      <span><button class="btn alt" onclick="viewSubs('${a.id}','${esc(a.title)}',${a.max_marks})">Submissions</button>
      <button class="btn danger" onclick="del('assignments','${a.id}',loadAssignments)">Delete</button></span></div></div>`).join('');
}
async function addAssignment() {
  if (!val('a-title') || !val('a-due')) return toast('Title and deadline are required.');
  const { error } = await db.from('assignments').insert({ title: val('a-title'), description: val('a-desc'),
    due_date: new Date(val('a-due')).toISOString(), max_marks: +val('a-max') || 100, created_by: me.id });
  error ? toast(error.message) : (toast('Assignment published'), loadAssignments());
}
async function viewSubs(id, title, max) {
  const { data, error } = await db.from('submissions').select('*, profiles(full_name)').eq('assignment_id', id);
  if (error) return toast(error.message);
  document.getElementById('sub-area').innerHTML = `<div class="card"><h3>Submissions – ${esc(title)}</h3>` + (data.length ? `<table>
    <tr><th>Student</th><th>Submitted</th><th>File</th><th>Marks</th><th>Feedback</th><th></th></tr>` + data.map(s => `
    <tr><td>${esc(s.profiles?.full_name)}</td><td>${fmt(s.submitted_at)}</td><td><a href="${esc(s.file_url)}" target="_blank">open</a></td>
    <td><input type="number" id="m-${s.id}" value="${s.marks ?? ''}" max="${max}" style="width:80px"></td>
    <td><input id="fb-${s.id}" value="${esc(s.feedback)}"></td>
    <td><button class="btn" onclick="grade('${s.id}','${id}','${esc(title)}',${max})">Save</button></td></tr>`).join('') + '</table>'
    : '<p class="muted">No submissions yet.</p>') + '</div>';
  document.getElementById('sub-area').scrollIntoView({ behavior: 'smooth' });
}
async function grade(sid, aid, title, max) {
  const marks = +document.getElementById('m-' + sid).value;
  if (marks < 0 || marks > max) return toast('Marks must be between 0 and ' + max);
  const { error } = await db.from('submissions').update({ marks, feedback: document.getElementById('fb-' + sid).value }).eq('id', sid);
  error ? toast(error.message) : toast('Grade saved');
}

// ---------- Quizzes ----------
async function loadQuizzes() {
  const { data } = await db.from('quizzes').select('*').order('due_date', { ascending: false });
  box('quizzes').innerHTML = `<h2>Quizzes</h2><div class="card">
    <label>Quiz title</label><input id="qz-title">
    <label>Deadline</label><input type="datetime-local" id="qz-due">
    <label>Time limit (minutes)</label><input type="number" id="qz-min" value="10">
    <div id="qlist"></div>
    <button class="btn alt" onclick="addQBlock()">+ Add question</button>
    <button class="btn" onclick="saveQuiz()">Publish quiz</button></div><div id="res-area"></div>` +
    (data || []).map(q => `<div class="card row"><div><strong>${esc(q.title)}</strong>
      <div class="muted">Due ${fmt(q.due_date)} · ${q.duration_minutes} min</div></div>
      <span><button class="btn alt" onclick="quizResults('${q.id}','${esc(q.title)}')">Results</button>
      <button class="btn danger" onclick="del('quizzes','${q.id}',loadQuizzes)">Delete</button></span></div>`).join('');
  addQBlock();
}
function addQBlock() {
  const d = document.createElement('div'); d.className = 'q';
  d.innerHTML = `<label>Question</label><input class="qq">
    <input class="oa" placeholder="Option A"><input class="ob" placeholder="Option B">
    <input class="oc" placeholder="Option C"><input class="od" placeholder="Option D">
    <label>Correct answer</label><select class="co"><option value="a">A</option><option value="b">B</option><option value="c">C</option><option value="d">D</option></select>`;
  document.getElementById('qlist').appendChild(d);
}
async function saveQuiz() {
  const blocks = [...document.querySelectorAll('#qlist .q')].map(b => ({
    question: b.querySelector('.qq').value.trim(), option_a: b.querySelector('.oa').value.trim(), option_b: b.querySelector('.ob').value.trim(),
    option_c: b.querySelector('.oc').value.trim(), option_d: b.querySelector('.od').value.trim(), correct_option: b.querySelector('.co').value
  })).filter(q => q.question);
  if (!val('qz-title') || !val('qz-due') || !blocks.length) return toast('Add a title, deadline and at least one question.');
  if (blocks.some(q => !q.option_a || !q.option_b || !q.option_c || !q.option_d)) return toast('Fill all four options for every question.');
  const { data, error } = await db.from('quizzes').insert({ title: val('qz-title'), due_date: new Date(val('qz-due')).toISOString(),
    duration_minutes: +val('qz-min') || 10, created_by: me.id }).select().single();
  if (error) return toast(error.message);
  const r = await db.from('quiz_questions').insert(blocks.map(q => ({ ...q, quiz_id: data.id })));
  r.error ? toast(r.error.message) : (toast('Quiz published'), loadQuizzes());
}
async function quizResults(id, title) {
  const { data, error } = await db.from('quiz_attempts').select('*, profiles(full_name)').eq('quiz_id', id).order('score', { ascending: false });
  if (error) return toast(error.message);
  document.getElementById('res-area').innerHTML = `<div class="card"><h3>Results – ${esc(title)}</h3>` + (data.length ? `<table>
    <tr><th>Student</th><th>Score</th><th>Attempted</th></tr>` + data.map(a => `<tr><td>${esc(a.profiles?.full_name)}</td><td>${a.score}/${a.total}</td><td>${fmt(a.attempted_at)}</td></tr>`).join('') + '</table>'
    : '<p class="muted">No attempts yet.</p>') + '</div>';
}

// ---------- Students ----------
async function loadStudents() {
  const [p, s, a, as] = await Promise.all([
    db.from('profiles').select('*').eq('role', 'student').order('full_name'),
    db.from('submissions').select('student_id'), db.from('quiz_attempts').select('student_id'),
    db.from('assignments').select('id', { count: 'exact', head: true })
  ]);
  const count = (arr, id) => (arr.data || []).filter(x => x.student_id === id).length;
  box('students').innerHTML = `<h2>Students (${(p.data || []).length})</h2><div class="card"><table>
    <tr><th>Name</th><th>Assignments submitted</th><th>Quizzes attempted</th><th>Joined</th></tr>` +
    (p.data || []).map(x => `<tr><td>${esc(x.full_name)}</td><td>${count(s, x.id)} / ${as.count ?? 0}</td><td>${count(a, x.id)}</td><td>${fmt(x.created_at)}</td></tr>`).join('') + '</table></div>';
}

// ---------- Announcements ----------
async function loadAnnouncements() {
  const { data } = await db.from('announcements').select('*').order('created_at', { ascending: false });
  box('announcements').innerHTML = `<h2>Announcements</h2><div class="card">
    <label>Title</label><input id="an-title"><label>Message</label><textarea id="an-body" rows="3"></textarea>
    <button class="btn" onclick="addAnn()">Post announcement</button></div>` +
    (data || []).map(a => `<div class="card row"><div><strong>${esc(a.title)}</strong><p>${esc(a.body)}</p><div class="muted">${fmt(a.created_at)}</div></div>
      <button class="btn danger" onclick="del('announcements','${a.id}',loadAnnouncements)">Delete</button></div>`).join('');
}
async function addAnn() {
  if (!val('an-title')) return toast('Add a title.');
  const { error } = await db.from('announcements').insert({ title: val('an-title'), body: val('an-body'), created_by: me.id });
  error ? toast(error.message) : (toast('Posted'), loadAnnouncements());
}
