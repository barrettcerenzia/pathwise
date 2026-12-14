# Pathwise
Career and investment scenario planner for MIS325. Next.js, React and Supabase.

## Run locally
Copy `.env.example` to `.env.local` and supply the Supabase project URL and publishable key. Never use a secret or service-role key in browser environment variables.

Run `npm ci`, then `npm run dev`. Run `npm test` and `npm run build` for validation.

## Database
Apply `supabase/schema.sql` and `supabase/plans.sql` in the Supabase SQL Editor. Both tables enforce owner-only row-level security. Authentication uses Supabase email/password accounts. The course configuration disables email confirmation; enable confirmation for a production service beyond this course.

## Deploy
Import this repository in Vercel as Next.js, root directory `.`. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for production. Deploy and update Supabase's Auth Site URL to the resulting HTTPS domain.

## Scope and security
Saved plans belong to authenticated users. Guest saves remain in localStorage. Saves replace a user's complete set of paths; concurrent edits are last-save-wins. Retirement what-if controls remain temporary. Calculations are illustrative and use a flat tax assumption, not a tax engine. Do not enter sensitive identifying financial information.

The manual integration test `tests/cloud-isolation.manual.mjs` creates two temporary users, tests save/load and cross-account read/write/delete denial, and removes their plan rows. Delete the test Auth users in the dashboard afterward. It is not part of `npm test`.
