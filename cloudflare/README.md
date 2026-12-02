# Cloudflare exam realtime worker

This Worker is a **standby realtime channel** for the student exam page. It does not replace Apps Script as the source of truth and does not change the existing Vercel API route.

## Endpoints

- `GET /health` — reports whether the GAS secrets are configured.
- `POST /ticket` — validates a student session against Apps Script and issues a short-lived, one-use WebSocket ticket.
- `GET /ws?ticket=...` — opens a WebSocket in the Durable Object room.
- `POST /admin/event` — accepts an admin/invigilator status-change event after Apps Script authorizes the caller, then notifies the matching student's active socket.

## Cloudflare secrets

In Cloudflare Dashboard, open **Workers & Pages → cbt-turiday-exam-realtime → Settings → Variables and Secrets** and add these as **Secret** values:

1. `GAS_WEBAPP_URL`: the existing Apps Script Web App URL ending in `/exec`.
2. `GAS_API_SECRET`: the same value used by the Vercel `GAS_API_SECRET` environment variable and Apps Script Script Property `VERCEL_API_SECRET`.

Do not put these values in GitHub source files.

The deployed endpoint is:

`https://cbt-turiday-exam-realtime.ujianonline-smkturiday.workers.dev`

After adding the secrets, verify:

`https://cbt-turiday-exam-realtime.ujianonline-smkturiday.workers.dev/health`

Expected: `configured: true`.

## Apps Script deployment requirement

The repository adds `authorizeExamRealtimeAdmin()` to the Apps Script RPC allowlist for admin and pengawas. Copy the updated `Code.gs` into the Apps Script project and deploy a **new Web App version**. Keep the same Web App deployment URL and the `VERCEL_API_SECRET` Script Property. Until this is done, admin realtime notifications will be rejected safely.

## Behaviour and fallback

- Apps Script remains authoritative for login/session validation, lock state, kick state, anti-cheat rules, and activity records.
- Worker validates every student's ticket with `checkSiswaLocked`.
- The browser sends a heartbeat over WebSocket; the Worker forwards it to the existing Apps Script `updateStudentActivity` RPC so monitoring continues to work.
- Admin/pengawas actions still execute in Apps Script first. Only after a successful result does the browser publish a status-change signal.
- The student checks authoritative lock/kick state in Apps Script after receiving a signal.
- When health, ticket issuance, or WebSocket connection is unavailable, the student page falls back to the current 10-second Apps Script lock polling. The production app is not forced onto this Worker.

## First manual test

1. Confirm `/health` returns `configured: true`.
2. Update and redeploy Apps Script with the repository's latest `Code.gs`.
3. Sign in as a test student and enter a test exam. Confirm WebSocket connects.
4. From admin/pengawas, lock the test student; confirm the lock overlay appears.
5. Unlock the test student; confirm the page becomes usable again.
6. Temporarily block the Worker endpoint; confirm the existing Apps Script polling fallback continues to detect status changes.
7. Confirm `Aktivitas_Siswa` continues to update while connected.

Do not use a live exam for first validation.
