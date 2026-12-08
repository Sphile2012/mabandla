# Prince Math Academy

Grade 10-12 mathematics tutoring app. React + Vite + Tailwind, Express API (`server/app.js`), Supabase database and storage, PayFast subscriptions.

## Run locally

1. `npm install`
2. Copy `.env.example` to `.env` and fill in the values.
3. Run the latest `supabase/schema.sql` in the Supabase SQL editor (safe to re-run; required for password recovery, security questions, profile photos and wallpaper, role administration, atomic note-download limits, verified video views, and one-vote-per-user forum voting).
4. Run `npm run dev`. It starts the API, waits for the database health check, then starts the app on port 5000. Use `npm run dev:server` only when you need the API by itself.
5. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` only if you want password-reset emails (optionally `SMTP_SECURE`). Gmail requires an App Password (not your regular account password). Sign-in verifies the password directly; account creation does not require an email confirmation link.
   - The local `.env` currently has no SMTP username/password/from address, so password-reset emails are unavailable until credentials are added. Store them as private environment variables; this app sends mail through its server-side Nodemailer transport, not Supabase Auth SMTP.

## Deploy to Netlify

1. Push the repo and connect it in Netlify. Build settings come from `netlify.toml`.
2. Add the environment variables from `.env.example` in Site configuration -> Environment variables.
   - `APP_ORIGIN` must be the canonical live site URL, currently `https://www.princemath.co.za` (used for CORS, account emails, and PayFast return/notify/cancel URLs). This must match the primary domain configured in Netlify so PayFast can reach the webhook without a redirect.
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `JWT_SECRET` are required.
   - For live payments, configure `PAYFAST_MERCHANT_ID`, `PAYFAST_MERCHANT_KEY`, and `PAYFAST_PASSPHRASE`, and set `PAYFAST_SANDBOX=false`. Sandbox testing uses separate `PAYFAST_SANDBOX_MERCHANT_ID`, `PAYFAST_SANDBOX_MERCHANT_KEY`, and `PAYFAST_SANDBOX_PASSPHRASE` credentials with `PAYFAST_SANDBOX=true`; never use live credentials against the sandbox endpoint.
   - Configure SMTP variables with valid credentials and `APP_ORIGIN` if password-reset emails are required (for Gmail, use an App Password and ensure the mailbox allows SMTP access). SMTP is not required for account creation or sign-in.
   - `VITE_API_BASE_URL` is already set to `/api` in `netlify.toml` for production builds.
   - The study assistant is optional. Set `AI_API_KEY` (and optionally `AI_API_URL` / `AI_MODEL`) only as private server environment variables; never expose the key through a `VITE_` variable.
3. In Netlify Domain management, set `www.princemath.co.za` as the primary domain. The apex `princemath.co.za` did not resolve during verification; configure it as a redirect only after its DNS points to Netlify and HTTPS is provisioned.
4. Re-run `supabase/schema.sql` in the Supabase SQL editor when schema changes are deployed.
5. Make an admin by setting `role` to `admin` for your user in the Supabase `users` table.
6. In **Admin Upload -> Users**, admins can review roles and informational email status and assign Student, Teacher, or Administrator roles. Email status does not block sign-in. The current administrator cannot remove their own role, and at least one administrator must remain.

## iOS PayFast checkout

The checkout opens a separate top-level browser tab on iPhone/iPad instead of embedding PayFast in the app page. This web repository does not contain a native iOS target, so it cannot configure `SFSafariViewController`, `ASWebAuthenticationSession`, URL handling, or an `Info.plist`; add the native pieces below in the iOS wrapper if this site is hosted inside one. A plain PWA has no `Info.plist`.

Keep PayFast's `return_url`, `cancel_url`, and `notify_url` on the canonical HTTPS origin set by `APP_ORIGIN`:

- `https://www.princemath.co.za/PaymentSuccess`
- `https://www.princemath.co.za/Pricing?payment=cancelled`
- `https://www.princemath.co.za/api/payfast-webhook`

The server rejects non-HTTPS callback origins. The first two are browser return links; `notify_url` is the server-to-server ITN endpoint and must never be changed to an app deep link. Use a valid public TLS certificate and avoid redirects for the ITN URL. ATS does not need exceptions for these HTTPS URLs; do not enable `NSAllowsArbitraryLoads`.

For a native app, prefer **Universal Links** so the PayFast return/cancel URLs stay HTTPS. Add this entitlement, replacing the bundle/team identifiers with the app's actual values:

```xml
<key>com.apple.developer.associated-domains</key>
<array>
  <string>applinks:www.princemath.co.za</string>
</array>
```

Also serve `https://www.princemath.co.za/.well-known/apple-app-site-association` over HTTPS without a redirect, with the actual application identifier and only the callback paths:

```json
{
  "applinks": {
    "details": [{
      "appIDs": ["TEAMID.com.example.princemath"],
      "components": [
        { "/": "/PaymentSuccess" },
        { "/": "/Pricing" }
      ]
    }]
  }
}
```

If the native wrapper needs a custom-scheme fallback (for example, as the callback scheme for `ASWebAuthenticationSession`), register its unique scheme in `Info.plist`. This does not replace the HTTPS PayFast callback URLs:

```xml
<key>CFBundleURLTypes</key>
<array>
  <dict>
    <key>CFBundleURLName</key>
    <string>com.example.princemath</string>
    <key>CFBundleURLSchemes</key>
    <array>
      <string>princemath</string>
    </array>
  </dict>
</array>
```

`LSApplicationQueriesSchemes` is only needed if native code calls `canOpenURL` for a scheme; it is not required to receive Universal Links. If needed for the example scheme:

```xml
<key>LSApplicationQueriesSchemes</key>
<array>
  <string>princemath</string>
</array>
```

Implement Universal Link/custom-scheme delivery in the native wrapper and route `/PaymentSuccess` and `/Pricing` into the app. Open the PayFast flow in `SFSafariViewController` or `ASWebAuthenticationSession` there; JavaScript in this web project cannot force an arbitrary WKWebView to present either native browser controller.

## Security notes

- RLS is on for every table; only the API (service-role key) reads or writes data.
- RLS is enabled on application tables without client policies; the service-role key must remain server-only and must never be exposed through a `VITE_` variable.
- The API creates `prince-math` as a public image bucket and `prince-math-private` as a private lesson-video/notes bucket on first upload. Confirm the private bucket remains private in Supabase Storage.
- Passwords use bcrypt, sessions use short-lived JWTs, and auth routes are rate limited.
- PayFast payments are only activated after signature, merchant, and PayFast server confirmation checks.
- Notes and new video uploads go to a private bucket and are served through short-lived signed links, and only to learners with access. Admin uploads are sent directly to Supabase Storage using short-lived signed upload URLs, so large videos do not pass through the serverless API request-size limit.
- Admins can add a lesson video, PDF, or photo. On supported HTTPS browsers they can also record a lesson with the device camera and microphone, then upload the recording. The owner account must have the `admin` role to manage lessons and payments.
- Learners can upload a profile photo, profile cover, and app wallpaper from Profile, or capture photos with an HTTPS-enabled device camera. These image URLs are tied to the signed-in account; account-confirmation and password-reset links preserve validated in-app destinations.
- Supabase Storage's project-level maximum file size must allow the desired video size (up to 500 MB in the app); the Supabase plan may impose a lower limit.
- Notes downloads are limited per day and per lesson (`DOWNLOAD_LIMIT_PER_DAY`, `DOWNLOAD_LIMIT_PER_LESSON`).
