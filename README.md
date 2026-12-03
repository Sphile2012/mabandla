# Prince Math Academy

Grade 10-12 mathematics tutoring app. React + Vite + Tailwind, Express API (`server/app.js`), Supabase database and storage, PayFast subscriptions.

## Run locally

1. `npm install`
2. Copy `.env.example` to `.env` and fill in the values.
3. Run the latest `supabase/schema.sql` in the Supabase SQL editor (safe to re-run; required for account confirmation, password recovery, security questions, role administration, atomic note-download limits, verified video views, and one-vote-per-user forum voting).
4. Run `npm run dev`. It starts the API, waits for the database health check, then starts the app on port 5000. Use `npm run dev:server` only when you need the API by itself.
5. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` for account-confirmation and password-reset email (optionally `SMTP_SECURE`). Gmail requires an App Password (not your regular account password). Confirmation links expire after 24 hours; reset codes are never written to server logs.
6. To enable Google Sign-In, create a Google OAuth client of type **Web application**, add `https://princemath.co.za`, `http://localhost:5000`, and `http://localhost:8888` as authorized JavaScript origins, then set the same client ID as `VITE_GOOGLE_CLIENT_ID` (frontend build environment) and `GOOGLE_CLIENT_ID` (backend environment). Do not put a Google client secret in the frontend. New accounts still need to click the app confirmation link.

## Deploy to Netlify

1. Push the repo and connect it in Netlify. Build settings come from `netlify.toml`.
2. Add the environment variables from `.env.example` in Site configuration -> Environment variables.
   - `APP_ORIGIN` must be the canonical live site URL, e.g. `https://princemath.co.za` (used for CORS and PayFast return/notify/cancel URLs). This must match the primary domain configured in Netlify so PayFast can reach the webhook without a redirect.
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `JWT_SECRET` are required.
   - For live payments, configure `PAYFAST_MERCHANT_ID`, `PAYFAST_MERCHANT_KEY`, and `PAYFAST_PASSPHRASE`, and set `PAYFAST_SANDBOX=false`. Sandbox testing uses separate `PAYFAST_SANDBOX_MERCHANT_ID`, `PAYFAST_SANDBOX_MERCHANT_KEY`, and `PAYFAST_SANDBOX_PASSPHRASE` credentials with `PAYFAST_SANDBOX=true`; never use live credentials against the sandbox endpoint.
   - Configure SMTP variables with valid credentials and `APP_ORIGIN` so account-confirmation and password-reset links are sent to the correct site (for Gmail, use an App Password and ensure the mailbox allows SMTP access).
   - Set `GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID` to the same Google OAuth Web client ID to enable Google Sign-In. Add the primary site origin and any required development/preview origins in the Google Cloud OAuth client settings.
   - `VITE_API_BASE_URL` is already set to `/api` in `netlify.toml` for production builds.
   - The study assistant is optional. Set `AI_API_KEY` (and optionally `AI_API_URL` / `AI_MODEL`) only as private server environment variables; never expose the key through a `VITE_` variable.
3. In Netlify Domain management, set `princemath.co.za` as the primary domain and redirect `www.princemath.co.za` to it. If using external DNS, point the registrar/name servers or apex records to Netlify as shown in the domain/DNS settings, then provision HTTPS for the apex domain.
4. Re-run `supabase/schema.sql` in the Supabase SQL editor when schema changes are deployed.
5. Make an admin by setting `role` to `admin` for your user in the Supabase `users` table.
6. In **Admin Upload -> Users**, admins can review roles and email-confirmation status and assign Student, Teacher, or Administrator roles. The current administrator cannot remove their own role, and at least one administrator must remain.

## Security notes

- RLS is on for every table; only the API (service-role key) reads or writes data.
- Passwords use bcrypt, sessions use short-lived JWTs, and auth routes are rate limited.
- PayFast payments are only activated after signature, merchant, and PayFast server confirmation checks.
- Notes and new video uploads go to a private bucket and are served through short-lived signed links, and only to learners with access.
- Notes downloads are limited per day and per lesson (`DOWNLOAD_LIMIT_PER_DAY`, `DOWNLOAD_LIMIT_PER_LESSON`).
