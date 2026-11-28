# Admin dashboard setup

The dashboard is available at `/admin.html`. It is protected by a server-side allowlist; merely knowing the URL does not grant access.

## Enable administrator access

1. In Supabase SQL Editor, run the existing `supabase-social-migration.sql` and `supabase-feature-pack.sql` migrations if they have not already been applied. These are additive migrations; do not drop or recreate existing tables.
2. In Render → your service → Environment, add `ADMIN_USER_IDS` with the numeric user ID(s) that should administer the app, comma-separated (example: `12,34`). Find your account ID in the `users` table. Do not use usernames here.
3. Redeploy the service and sign in to the app in the same browser.
4. Open `https://YOUR-APP-DOMAIN/admin.html`.

The admin API uses the existing JWT authentication middleware and the server's Supabase service-role connection. Never put the service-role key in browser code. If `ADMIN_USER_IDS` is empty, all admin API requests are denied.

## Dashboard scope

- Account, message, post, story/status, follow and report counts.
- Review user and post reports.
- Change report workflow statuses.
- No bulk deletion or account suspension is exposed by this dashboard.

## Existing app functionality

This update is additive and leaves the existing chat, friend, group, profile, social feed, Reels, Stories/status, media and call-signalling code in place. Audio/video call setup still depends on the existing client WebRTC implementation and valid HTTPS/network permissions.
