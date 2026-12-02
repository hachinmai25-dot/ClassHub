-- Run this whole file once in Supabase > SQL Editor > New query > Run

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('student','professor')),
  created_at timestamptz default now()
);

create table notes (
  id uuid primary key default gen_random_uuid(),
  title text not null, description text, file_url text not null,
  created_by uuid references profiles(id), created_at timestamptz default now()
);

create table assignments (
  id uuid primary key default gen_random_uuid(),
  title text not null, description text,
  due_date timestamptz not null, max_marks int default 100,
  created_by uuid references profiles(id), created_at timestamptz default now()
);

create table submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid references assignments(id) on delete cascade,
  student_id uuid references profiles(id) on delete cascade,
  file_url text not null, comment text,
  submitted_at timestamptz default now(),
  marks int, feedback text,
  unique (assignment_id, student_id)
);

create table quizzes (
  id uuid primary key default gen_random_uuid(),
  title text not null, due_date timestamptz not null,
  duration_minutes int default 10,
  created_by uuid references profiles(id), created_at timestamptz default now()
);

create table quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid references quizzes(id) on delete cascade,
  question text not null,
  option_a text not null, option_b text not null, option_c text not null, option_d text not null,
  correct_option text not null check (correct_option in ('a','b','c','d'))
);

create table quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid references quizzes(id) on delete cascade,
  student_id uuid references profiles(id) on delete cascade,
  score int not null, total int not null,
  attempted_at timestamptz default now(),
  unique (quiz_id, student_id)
);

create table announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null, body text,
  created_by uuid references profiles(id), created_at timestamptz default now()
);

-- Helper: is the current user a professor?
create function is_professor() returns boolean
language sql security definer set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'professor') $$;

-- Auto-create profile on signup. Professor role needs the secret code (change PROF2026!)
create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, role) values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', 'User'),
    case when new.raw_user_meta_data->>'role' = 'professor'
              and new.raw_user_meta_data->>'prof_code' = 'PROF2026'
         then 'professor' else 'student' end
  );
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function handle_new_user();

-- Row Level Security
alter table profiles enable row level security;
alter table notes enable row level security;
alter table assignments enable row level security;
alter table submissions enable row level security;
alter table quizzes enable row level security;
alter table quiz_questions enable row level security;
alter table quiz_attempts enable row level security;
alter table announcements enable row level security;

create policy "profiles read" on profiles for select to authenticated using (true);

create policy "notes read" on notes for select to authenticated using (true);
create policy "notes prof write" on notes for all to authenticated using (is_professor()) with check (is_professor());

create policy "ann read" on announcements for select to authenticated using (true);
create policy "ann prof write" on announcements for all to authenticated using (is_professor()) with check (is_professor());

create policy "assign read" on assignments for select to authenticated using (true);
create policy "assign prof write" on assignments for all to authenticated using (is_professor()) with check (is_professor());

create policy "sub read" on submissions for select to authenticated using (student_id = auth.uid() or is_professor());
create policy "sub insert before deadline" on submissions for insert to authenticated
  with check (student_id = auth.uid() and exists (select 1 from assignments a where a.id = assignment_id and a.due_date > now()));
create policy "sub update before deadline" on submissions for update to authenticated
  using (student_id = auth.uid() and marks is null and exists (select 1 from assignments a where a.id = assignment_id and a.due_date > now()))
  with check (student_id = auth.uid() and marks is null);
create policy "sub prof grade" on submissions for update to authenticated using (is_professor()) with check (is_professor());

create policy "quiz read" on quizzes for select to authenticated using (true);
create policy "quiz prof write" on quizzes for all to authenticated using (is_professor()) with check (is_professor());
create policy "qq read" on quiz_questions for select to authenticated using (true);
create policy "qq prof write" on quiz_questions for all to authenticated using (is_professor()) with check (is_professor());

create policy "att read" on quiz_attempts for select to authenticated using (student_id = auth.uid() or is_professor());
create policy "att insert before deadline" on quiz_attempts for insert to authenticated
  with check (student_id = auth.uid() and exists (select 1 from quizzes q where q.id = quiz_id and q.due_date > now()));

-- File storage bucket
insert into storage.buckets (id, name, public) values ('files', 'files', true) on conflict do nothing;
create policy "files read" on storage.objects for select using (bucket_id = 'files');
create policy "files upload" on storage.objects for insert to authenticated with check (bucket_id = 'files');
