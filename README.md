# RedRec Studios Agency OS

The app is split into a React/Vite frontend in `frontend/` and a NestJS/MySQL API in `backend/`.

## Setup

1. Install dependencies:
   ```sh
   npm install --prefix backend
   npm install --prefix frontend
   ```
2. Configure `backend/.env` with `NODE_ENV`, `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, and `DATABASE_NAME`. Set `NODE_ENV=development` for local work or `NODE_ENV=production` for deployment, and update the database values for the active environment. To upload client or employee photos, also set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`.
3. Configure authentication in `backend/.env`:
   ```env
   AUTH_TOKEN_SECRET=<a random secret of at least 32 characters>
   ```
   Generate a unique `AUTH_TOKEN_SECRET` for each deployment with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` and keep it private. The backend does not create users at startup. After signing in, admins and owners can create a user and linked employee together from the Accounts page; the user-to-employee link is enforced by a unique foreign key. User and domain IDs are auto-incrementing integers. `User.role` controls access while `Employee.role` remains the job title. Usernames and passwords do not require email addresses or email verification.
4. Use one of the three root commands:
   ```sh
   npm run backend
   npm run frontend
   npm run both
   ```
   Use `backend` or `frontend` to run a single app; `both` starts the API, waits for it to respond, and then starts the frontend. The frontend runs at `http://localhost:5173` and is also exposed on the local network at the computer's LAN IP. On a phone, open `http://<computer-lan-ip>:5173`.

To build for production, run `npm --prefix frontend run build` and `npm --prefix backend run build`, then start the API with `npm --prefix backend run start:prod`. Production mode serves the built frontend and API from the same server and origin, normally `http://localhost:3001` or your deployment URL.

The backend exposes an unauthenticated, throttling-exempt health check at `GET /api/ping`, which returns `{"status":"ok"}`. Configure your hosting provider or an external uptime monitor to periodically request this endpoint if needed to keep the service awake.

The local MySQL schema and existing data have been provisioned. Application startup does not synchronize or modify database schemas; provision a matching MySQL schema before deploying to another environment.

## Production security

Use Node.js `20.19.x`, `22.12+`, or `24+`. Set `NODE_ENV=production`, `HOST=0.0.0.0` for a public server listener, and `PORT` to the deployment port in `backend/.env`. For a same-origin deployment, `CORS_ORIGIN` is not required; configure it only when a separate frontend origin must access the API. If configured, use a comma-separated list of exact origins and never `*`. Terminate public traffic over HTTPS. Production MySQL connections use TLS with certificate verification. Session cookies are always `Secure`, `HttpOnly`, and `SameSite=Lax`; do not serve the application over plain HTTP. The API applies Helmet security headers, validates origins on state-changing browser requests, and rate-limits API traffic and login attempts.

Use a unique, private `AUTH_TOKEN_SECRET` per deployment. Configure MySQL and Cloudinary credentials through environment variables, not frontend settings. Database backups, access controls, retention, and restore testing must be configured and verified in the hosting environment; this repository does not provision them.

### Web Push notifications

Configure Web Push in `backend/.env`:

```env
WEB_PUSH_VAPID_PUBLIC_KEY=<public key>
WEB_PUSH_VAPID_PRIVATE_KEY=<private key>
WEB_PUSH_VAPID_SUBJECT=mailto:admin@example.com
```

Generate a new VAPID key pair from the backend directory:

```sh
npx web-push generate-vapid-keys
```

Keep the private key secret. The public key is sent to the authenticated frontend through the API. The `push_subscriptions` table associates each endpoint with the authenticated user.

For iPhone testing, use iOS 16.4 or newer, serve the app over HTTPS, and install it through Safari → Share → Add to Home Screen. Open the installed app, sign in, enable notifications from Profile, then use **Test notification** to verify delivery. Android Chrome supports notifications from the installed PWA or browser page. Permission is requested only after **Enable Notifications** is clicked. Task push messages use Arabic text and right-to-left notification layout.

Backend features are organized under `backend/src/modules/`; each feature owns its controllers, services, DTOs, and TypeORM schemas in its `schemas/` folder.

Tasks support weekly assignments to a team member on a chosen date, client- and team-member-specific monthly tasks without a due date, and Red-Rec monthly goals. Weekly task dates must fall within the selected month. Red-Rec goals notify all active team accounts; weekly and monthly assignments notify the assigned member through push and in-app notifications. Notification icons show task completion state, while unread items have a highlighted background.

For the six package categories, Red-Rec monthly targets are calculated from the package quantities of active clients; assigned task units and completed units are shown separately, and assignments above the package total are reported as over-allocation without raising the target. Website and other goals retain their manually configured targets. Package-category targets are calculated for the selected month using each client's current package quantities.

Admins and owners can create weekly tasks with a chosen start and end date, single-day client tasks that consume the client's package goal, and client-specific extra tasks when a package category is fully allocated. Extra tasks require a note, are excluded from package progress and Red-Rec allocation totals, and are listed on the client page and client statement PDF. Red-Rec monthly goals are generated automatically from active client package quantities and track progress from linked tasks. Monthly salary records, client payments/progress, and tasks are scoped to their selected month.

The MySQL `tasks` table must include `is_additional` (`TINYINT UNSIGNED NOT NULL DEFAULT 0`), `task_type` (`VARCHAR(16) NOT NULL DEFAULT 'weekly'`), `start_date`, and `end_date` (`VARCHAR(10) NOT NULL DEFAULT ''`). The `task_notification_history` table must include `task_type` (`VARCHAR(16) NOT NULL DEFAULT 'weekly'`), `is_read` (`TINYINT UNSIGNED NOT NULL DEFAULT 0`), and the unique constraint `UQ_task_notification_history_user_task_type` on `(user_id, task_type, task_id)`. Schema synchronization is disabled; provision a matching schema before deploying to another database.

Authorization roles are `member`, `admin`, and `owner`. Owners can transfer ownership to another account from the Accounts page; the previous owner is demoted to admin, after which the new owner can delete that account if needed. Owner accounts cannot be deleted or have their password changed by another account while they hold the owner role. Admins and owners can set passwords for member accounts without the member's current password. Users can change their own password from Profile after entering their current password.

All API routes require a signed-in account except login and logout. Login sets an eight-hour Secure, HttpOnly, SameSite=Lax session cookie; the token is not returned in the response body or exposed to frontend JavaScript. Login attempts are rate-limited. Logout clears the cookie on the server. Passwords are stored as salted scrypt hashes. Members have read-only workspace access except for submitting target clients and editing their own phone number and photo. Member API snapshots omit salary and client financial/payment fields; their dashboard trend is normalized and displayed without numeric financial values. Only admins and owners can see salary or client financial details. Admins and owners can review target clients, change workspace data, and manage accounts subject to the role hierarchy above.

Team members submit potential clients from the Target Clients page. Submissions are stored in the `target_clients` table with a foreign key to the submitter employee and a `pending`, `approved`, or `declined` status. Team members can see all submissions; admins can review them. An optional phone number is validated as an Egyptian mobile and normalized to `+20` across target clients, clients, and employees. Approving opens the regular client form; the client is created and linked to the submission after the admin completes it. Existing client phone numbers are checked for duplicates during approval.

For new records, upload a photo first with `POST /api/uploads/clients/photo` or `POST /api/uploads/employees/photo`, then send the returned URL as `logo_url` or `photo_url` with the normal create request. Existing records use the ID-based upload routes to replace photos; the matching delete routes remove them from Cloudinary. Uploads are held in memory and sent directly to Cloudinary—uploaded files are never written to server disk. MySQL stores only the photo URL.
