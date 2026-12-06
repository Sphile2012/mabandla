# Prince Math Academy

Grade 10-12 mathematics tutoring app. React + Vite + Tailwind, Express API (`server/app.js`), Supabase database and storage, PayFast subscriptions.

## Run locally

1. `npm install`
2. Copy `.env.example` to `.env` and fill in the values.
3. Run the latest `supabase/schema.sql` in the Supabase SQL editor (safe to re-run; required for account confirmation, password recovery, security questions, profile photos and wallpaper, role administration, atomic note-download limits, verified video views, and one-vote-per-user forum voting).
4. Run `npm run dev`. It starts the API, waits for the database health check, then starts the app on port 5000. Use `npm run dev:server` only when you need the API by itself.
5. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` for account-confirmation and password-reset email (optionally `SMTP_SECURE`). Gmail requires an App Password (not your regular account password). Confirmation links expire after 24 hours; reset codes are never written to server logs.

## Deploy to Netlify

1. Push the repo and connect it in Netlify. Build settings come from `netlify.toml`.
2. Add the environment variables from `.env.example` in Site configuration -> Environment variables.
   - `APP_ORIGIN` must be the canonical live site URL, e.g. `https://princemath.co.za` (used for CORS and PayFast return/notify/cancel URLs). This must match the primary domain configured in Netlify so PayFast can reach the webhook without a redirect.
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `JWT_SECRET` are required.
   - For live payments, configure `PAYFAST_MERCHANT_ID`, `PAYFAST_MERCHANT_KEY`, and `PAYFAST_PASSPHRASE`, and set `PAYFAST_SANDBOX=false`. Sandbox testing uses separate `PAYFAST_SANDBOX_MERCHANT_ID`, `PAYFAST_SANDBOX_MERCHANT_KEY`, and `PAYFAST_SANDBOX_PASSPHRASE` credentials with `PAYFAST_SANDBOX=true`; never use live credentials against the sandbox endpoint.
   - Configure SMTP variables with valid credentials and `APP_ORIGIN` so account-confirmation and password-reset links are sent to the correct site (for Gmail, use an App Password and ensure the mailbox allows SMTP access).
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
- Notes and new video uploads go to a private bucket and are served through short-lived signed links, and only to learners with access. Admin uploads are sent directly to Supabase Storage using short-lived signed upload URLs, so large videos do not pass through the serverless API request-size limit.
- Admins can add a lesson video, PDF, or photo. On supported HTTPS browsers they can also record a lesson with the device camera and microphone, then upload the recording. The owner account must have the `admin` role to manage lessons and payments.
- Learners can upload a profile photo, profile cover, and app wallpaper from Profile, or capture photos with an HTTPS-enabled device camera. These image URLs are tied to the signed-in account; account-confirmation and password-reset links preserve validated in-app destinations.
- Supabase Storage's project-level maximum file size must allow the desired video size (up to 500 MB in the app); the Supabase plan may impose a lower limit.
- Notes downloads are limited per day and per lesson (`DOWNLOAD_LIMIT_PER_DAY`, `DOWNLOAD_LIMIT_PER_LESSON`).
