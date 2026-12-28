# portfolio-suresh

A responsive, monochrome digital book for Suresh with a private editing area. The
public site reads its content from Firestore and presents the opening, records,
gallery, and experience as chapters. An authorized family member can manage the
bio, work photos, social links, experience, profile portrait, passport-size
photo, and CV at `/admin`. Files upload to a private Backblaze B2 bucket through
the existing Cloudflare Worker; Firebase Storage is not used.

## Stack

- React 19, TypeScript, Vite 8, and Tailwind CSS 4
- Firebase Authentication (email/password), Cloud Firestore, Backblaze B2, and Cloudflare Workers Static Assets
- Inter Variable and Source Serif 4 Variable, self-hosted via Fontsource
- Vitest for unit tests and Firestore rules tests

The public entry point lazy-loads the admin area. The design supports light and
dark themes, keyboard navigation, reduced motion, and narrow screens from 320px.

## Reading the book

- `/` is the title page and foreword.
- `/documents` contains the CV and public documents.
- `/photos` organizes work photos, profile pictures, and passport-size photos.
- Experience is available in the home page index. Legacy chapter URLs are supported.
- `/secret-files` uses the same Firebase Admin sign-in and membership check as
  `/admin`. It lists only files configured in the Worker-only private manifest.
- Unrecognized public paths open the intentional **Not Written** chapter.
- `/admin` remains the private Firebase CMS.

The desktop table of contents sits beside the reading area. On narrow screens it
opens as a compact contents drawer. Navigation updates the URL and browser
history; adjacent chapters use a short CSS 3D page turn, and reduced-motion users
get the immediate chapter change. Chapter contents remain normally scrollable.

The Gallery provides individual Save to Phone / Download controls and ZIP
downloads for work photos, profile pictures, or all images. ZIP downloads fetch
the original bytes, so the media host must allow cross-origin requests (CORS).
If a host blocks that fetch, the page reports which files could not be included
and offers an **Open original** link for the browser’s native save flow. No
sample portfolio or media is bundled; albums stay empty until real items are
added in `/admin`.

## Local development

### Viewing diagnostics

Open browser developer tools → **Console**. Image, upload and content-refresh
warnings appear with a `[portfolio]` prefix. Run `window.portfolioLogs()` to
inspect the last 100 local events. Events include a timestamp, severity, feature,
event name and HTTP status when available. Repeated console events are limited
to once per minute per event. Logs reset on reload and omit file names, URLs,
credentials and file contents. In **Network**, inspect the failed image request's
HTTP status to distinguish a missing file from a failed redirect.

For deployed Worker API request statuses, open Cloudflare **Workers & Pages →
portfolio-suresh → Observability → Logs**, or run `npx wrangler tail` from the
project directory. Logs are live unless retention is configured in Cloudflare.

Requires Node 26 (see `.nvmrc`). Install dependencies:

```bash
npm install
```

The Vite-only server and static preview do not serve the Worker media routes.
Requests to those routes can return the SPA HTML instead of image bytes, causing
missing previews. Use the Worker development server to test B2-backed media.
Image previews prefer display derivatives and fall back to originals. Original
files remain the source for downloads and ZIP exports.

The Vite-only server is for frontend work and does not provide media uploads.
For uploads, use the Worker dev server instructions below. `.env.local` supplies
the local Worker with Firebase and Backblaze settings.

```bash
npm run emulators       # Auth :9099, Firestore :8080, UI :4000
npm run dev             # http://localhost:5173 (frontend only; no uploads)
```

Use the Emulator UI at `http://127.0.0.1:4000` to create an email/password
account in Auth. Copy its UID, then add a Firestore document at `admins/{uid}`
with `role: "admin"`. Sign in at `/admin` and publish the real portfolio details
there. Emulator data is separate from production data; this project does not
ship default sign-in credentials or seed content.

## Firebase project setup

For a deployed site, create a Firebase project and register a Web app. Enable
Email/Password sign-in in Authentication and create the Firestore database.
This project stores media in a private Backblaze B2 bucket, so Firebase Storage
is not part of the upload flow; Firebase Storage rules deny all access. Deploy
the Firestore rules before using the CMS. In Firebase Authentication settings,
enable email enumeration protection so sign-in attempts cannot probe whether an
email address has an account.

Copy `.env.example` to `.env.local` and fill in the public Web app settings from
Firebase Console → Project settings → Your apps:

```dotenv
VITE_USE_FIREBASE_EMULATORS=false
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_MEDIA_SIGNED_ENDPOINT=/api/media/download
VITE_MEDIA_BASE_URL=
```

The `VITE_FIREBASE_*` values are Firebase Web app identifiers delivered to the
browser; they are not service credentials. Never put a service account key,
Admin SDK credential, or Backblaze application key in a `VITE_` variable or in
the repository. Production config must come from the deployment host's
environment or a gitignored `.env.local`. Production builds force emulator mode
off. Local development continues to use emulators unless a gitignored
`.env.development.local` explicitly sets `VITE_USE_FIREBASE_EMULATORS=false`.

### Grant admin access

Admin membership is managed out of band; the app cannot grant itself access.
After the user signs in once, find that user's UID in Firebase Authentication
and create a Firestore document with this exact path and data:

```text
admins/{uid}
  role: "admin"
```

The rules allow a signed-in user to read only their own membership record and
deny all client writes to `admins`. The public site can read `site/public`; only
members with the admin role can write it. Do not give CMS users project-owner
credentials.

## Media and uploads

The admin sends uploads through a Cloudflare Worker after Firebase
admin authentication. The function checks the file's actual header signature
and size, then signs and sends the file to the private Backblaze B2 bucket. Each
JPEG, PNG, WebP, or AVIF image is limited to 5 MiB; each PDF is limited to 10
MiB. If Backblaze rejects an upload because its storage cap has been reached,
the admin shows a toast with next steps. The browser never receives the B2
application key. The bucket-restricted key needs `readFiles`, `writeFiles`,
`listFiles`, and `deleteFiles` capabilities. `listFiles` lets the Worker find
stored B2 versions; `deleteFiles` lets it permanently remove superseded
versions instead of only hiding the latest one.

New uploads use keys like
`public/portfolio/profile/2026/06/<uuid>.webp`,
`public/portfolio/passport-photo/2026/06/<uuid>.jpg`, or
`public/portfolio/cv/2026/06/<uuid>.pdf`. UUID filenames avoid personal details
and collisions; the category and UTC year/month keep the bucket organized.
Existing `images/`, `profile/`, `passport/`, and `resume/` keys remain readable.
The Firestore document stores those keys. Public pages request a short-lived
signed GET through `/api/media/download`; that route only signs keys present in
the public `site/public` document. As currently designed, media
listed there—including the passport-size photo and CV—is available to site
visitors. Keep sensitive files out of the public document until the site has a
separate private-record access model.

For local Worker development, add the bucket name, region, endpoint, and B2
application key ID/value to the ignored `.env.local` (`B2_S3_ENDPOINT` may be
left blank; otherwise it must start with `https://`), then run:

```bash
npm run worker:dev
```

This builds the site and starts the Worker. Open `http://localhost:8787/admin`;
uploads sent from the Vite-only `http://localhost:5173` server return 404 because
that server has no `/api/media/upload` handler.

The default Backblaze S3 endpoint is `https://s3.<region>.backblazeb2.com`.

### Private files and password reset

Private files uploaded from **Admin → Secret files** are stored under the
private B2 bucket's `private-files/` prefix. The Worker-only
`PRIVATE_FILES_CATALOG` Durable Object stores their filenames, content types,
and original/thumbnail keys. `PRIVATE_FILES_MANIFEST` can also seed existing
objects as a JSON array of those records. Do not add filenames, object keys, or
file data to the repository. The Worker verifies Firebase tokens and the
`admins/{uid}` role for each list, upload, replacement, removal, thumbnail, and
original-file request. Replacements remove superseded B2 object versions, and
cataloged cleanup keys are retried during later list requests if B2 temporarily
rejects a delete. Admin saves and private-file list requests sweep the app-owned
media prefixes and remove versions no longer referenced by the current public
site or private catalog. Remove deletes the selected private original, preview,
and earlier revisions from B2.
Original downloads stream the stored object bytes and set the original filename
and content type. Configure the private B2 bucket and deploy both Durable Object
migrations before using uploads.

The Admin sign-in page's password reset needs server-side settings for the
configured administrator email, OTP hash pepper, transactional email provider,
and Firebase Admin REST access: `ADMIN_GMAIL_ADDRESS`, `RESET_OTP_PEPPER`,
`PASSWORD_RESET_EMAIL_URL`, `PASSWORD_RESET_EMAIL_API_KEY`,
`PASSWORD_RESET_EMAIL_FROM`, `FIREBASE_ADMIN_CLIENT_EMAIL`,
`FIREBASE_ADMIN_PRIVATE_KEY`, and `FIREBASE_PROJECT_ID`. Keep credentials in
Cloudflare Worker secrets, not `.env.example` or client variables. The service
account needs Identity Toolkit access to look up the configured account and
update its password. The `PASSWORD_RESET_DO` Durable Object stores OTP hashes
and short-lived metadata, atomically claims each code once, and enforces reset
request rate limits. Live email
delivery and Firebase Admin reset calls require provider and project
credentials and have not been tested in this workspace.

## Request protection and Worker configuration

`wrangler.toml` configures Cloudflare Worker rate-limit bindings for the media
API: 180 requests per minute per client IP and route, and 20 uploads per minute
per verified admin UID. Cloudflare counters are approximate and scoped by edge
location, so they slow abuse but are not an exact global quota. The Worker also
sets security headers and applies a restrictive script policy.

The existing Worker keeps its custom domains and routes managed in the
Cloudflare dashboard (`workers_dev = false`, with no routes in `wrangler.toml`).
`keep_vars = true` preserves dashboard variables. Store `B2_APPLICATION_KEY`
and `B2_APPLICATION_KEY_ID` as Worker secrets; keep all other required values
under the Worker’s **Settings → Variables and Secrets**. Never put B2 keys in a
`VITE_` variable or the Wrangler file. `B2_S3_ENDPOINT` can be left empty to
derive it from `B2_REGION`. Keep `VITE_MEDIA_BASE_URL` empty for a private
bucket.

The private B2 bucket needs CORS for browser `fetch` downloads: CV preview and
Gallery ZIP creation follow the short-lived signed URL to B2. Allow the
S3-compatible API's `GET` (and `HEAD` for PDF readers) from the exact production
origin; add `http://localhost:8788` only when testing those fetch flows locally.
Ordinary image display and link-based file downloads do not require CORS.
Uploads go from the Worker to B2 server-side, so B2 CORS is not part of
the upload path and cannot fix a `405` from `/api/media/upload`.

## Commands

```bash
npm run typecheck
npm run lint
npm run test:unit
npm run test:rules
npm run build
npm run preview
npm run worker:dev
npm run worker:deploy
```

`test:rules` starts the Firestore and Storage emulators for its test run. The
`emulators` script starts Auth, Firestore, and Storage for interactive local
development.

The latest production build's initial public entry is 44.93 kB (13.64 kB gzip).
The Gallery chapter is lazy-loaded at 13.93 kB (4.49 kB gzip), with its ZIP
library deferred until a bulk download is requested (9.23 kB, 4.64 kB gzip).
The admin chunk is lazy-loaded at 162.22 kB (47.35 kB gzip); React is 217.54 kB
(68.02 kB gzip). The Firebase-backed public content service is deferred until
content loads and is 504.39 kB (153.90 kB gzip), which triggers Vite's chunk
warning. CSS is 48.37 kB (9.70 kB gzip).

## Deployment

Build with `npm run build` and deploy `dist/` to a static host. Configure the
host with the Firebase Web app environment values and `VITE_USE_FIREBASE_EMULATORS=false`.
The host must serve the SPA entry point for direct navigation to `/admin` and
its nested routes. For Firebase Hosting, add a rewrite before deployment:

```json
{
  "hosting": {
    "public": "dist",
    "rewrites": [{ "source": "**", "destination": "/index.html" }]
  }
}
```

For Netlify, add `public/_redirects` containing `/* /index.html 200`. For the
existing Cloudflare Worker, deploy from the repository root with
`npm run worker:deploy`. The Worker routes `/api/media/*` through its handlers
and serves the Vite `dist/` directory as a single-page app. If
`POST /api/media/upload` returns `405`, the deployed Worker version is not
handling that route; after a correct deployment, an unauthenticated request
should be rejected with `401`.

## Project structure

```text
src/
  admin/       Admin login, workspace, and content editors
  components/  Book navigation, chapters, gallery, and status states
  functions/   Shared media request handlers used by the Worker
  functions-lib/ Worker-safe Firebase authorization and B2 signing helpers
  config/      Firebase app and Auth setup
  content/     Empty editor shape for a new installation
  hooks/       Async state, mutations, and auth
  services/    Firestore access and content cache
  utils/       Content normalization, validation, media URLs, and errors
firebase.json
firestore.rules
firestore.indexes.json
storage.rules
```

Branch, review, and integration tracking lives in [`PLAN.md`](./PLAN.md).
