# ClassHub – Classroom website (HTML + CSS + JavaScript + Supabase)

## Setup
1. Create a free project at supabase.com.
2. Supabase > SQL Editor > New query > paste supabase/schema.sql > Run.
3. Supabase > Authentication > Providers > Email > turn OFF "Confirm email" (easier for testing).
4. Supabase > Project Settings > API > copy Project URL and anon public key into js/supabase.js.
5. Open the folder in VS Code > install the "Live Server" extension > right-click index.html > Open with Live Server.
6. Sign up as a Professor (code PROF2026, change it in schema.sql) and as a Student (use another browser or incognito).

## Files
- index.html + js/auth.js : login / sign up
- student.html + js/student.js : student dashboard
- professor.html + js/professor.js : professor dashboard
- js/supabase.js : Supabase connection + shared helpers
- css/style.css : styles
- supabase/schema.sql : database tables, security rules, file storage
