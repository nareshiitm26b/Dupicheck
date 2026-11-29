# DupiCheck

Find duplicate and suspicious records in Excel/CSV files. Plain HTML + Supabase, no build step.

## Files
- `index.html` + `login.js` login and sign-up
- `app.html` + `app.js` dashboard, upload, scan, results, history
- `config.js` your Supabase URL and key
- `schema.sql` database setup
- `dupicheck-logo-tile.png` logo

## Setup (once)
1. **Supabase > SQL Editor**: paste all of `schema.sql` and click Run. (If it complains about `pg_cron`, open Database > Extensions, enable `pg_cron`, and run it again.)
2. **Supabase > Authentication > Sign In / Providers > Email**: turn off "Confirm email" so new users can sign in at once.
3. **Supabase > Project Settings > API**: copy the Project URL and the anon key into `config.js`.
4. **GitHub**: create a repository, then Add file > Upload files and upload every file here.
5. **Vercel**: Add New > Project > import the repository > Deploy (leave all settings as they are).
6. **Supabase > Authentication > URL Configuration**: set Site URL to your Vercel address.

## Notes
- The file is read in the browser. Only the matched columns are stored, and records and flags are erased after 24 hours.
- Each login is a separate workspace. Adding accountants under one company is not built yet.
