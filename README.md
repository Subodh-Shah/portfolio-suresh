# portfolio-suresh

A responsive, monochrome digital book for Suresh with a private editing area. The
public site reads its content from Firestore and presents the opening, records,
gallery, and experience as chapters. An authorized family member can manage the
bio, work photos, social links, experience, profile portrait, passport-size
photo, and CV at `/admin`. Local file uploads use Firebase Storage; existing
Backblaze B2 media keys remain supported.

## Stack

- React 19, TypeScript, Vite 8, and Tailwind CSS 4
- Firebase Authentication (email/password), Cloud Firestore, and Cloud Storage
- Inter Variable and Source Serif 4 Variable, self-hosted via Fontsource
- Vitest for unit tests and Firestore rules tests

The public entry point lazy-loads the admin area. The design supports light and
dark themes, keyboard navigation, reduced motion, and narrow screens from 320px.

## Reading the book

- `/` is the title page and foreword.
- `/records` contains the CV and separate profile/passport photo records.
- `/gallery` organizes real work photos, profile pictures, and documents. The
  original `/photos` path redirects to this chapter.
- `/experience` contains the work history.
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
and offers an **Open original** link for the browser’s native save flow. Starter
placeholder artwork and the placeholder CV are intentionally omitted from the
Gallery. The repository currently contains no real user media; its albums stay
empty until real items are uploaded in `/admin`.

## Local development

Requires Node 26 (see `.nvmrc`). Install dependencies:

```bash
npm install
```

Development defaults to the local Firebase emulators using the demo project ID
`demo-portfolio-suresh`. The committed `.env.development` enables emulator mode;
it does not contain production credentials.

```bash
npm run emulators       # Auth :9099, Firestore :8080, Storage :9199, UI :4000
npm run seed:emulator   # in another terminal; creates a local admin and starter content
npm run dev             # http://localhost:5173
```

The seed script creates `admin@example.com` with password `portfolio123` by
default, adds its `admins/{uid}` membership, and resets `site/public` to the
starter content. These credentials are for the local emulator only. To override
them, set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` when running the seed
command. The script writes through the emulator owner bypass, so rerunning it
replaces edits to the seeded public document.

Use the Emulator UI at `http://127.0.0.1:4000` to inspect local Auth and
Firestore data. Emulator data is separate from production data.

## Firebase project setup

For a deployed site, create a Firebase project and register a Web app. Enable
Email/Password sign-in in Authentication, create the Firestore database, and
enable Firebase Storage. Set up Storage billing if the Firebase console
requires it. Deploy the Firestore and Storage security rules from this repo
before using the CMS.

Copy `.env.example` to `.env.local` and fill in the public Web app settings from
Firebase Console → Project settings → Your apps:

```dotenv
VITE_USE_FIREBASE_EMULATORS=false
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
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

In `/admin`, select a local profile photo, a separate passport-size photo, a CV
PDF, or work images. The browser
uploads the file to Firebase Storage and saves its resulting URL in the site
content. Storage objects are publicly readable so portfolio visitors can view
and download them. Create, replace, and delete operations require an
authenticated user whose `admins/{uid}` Firestore document has `role: "admin"`.
The rules allow JPEG, PNG, WebP, or AVIF profile, passport, and work images up
to 10 MiB, and PDF resumes up to 20 MiB. Other paths and file types are denied. The client
repeats the type and size checks to give immediate feedback.
The rules check uploaded MIME metadata rather than inspecting file bytes.
Newly uploaded profile photos, passport-size photos, and CVs use attachment
metadata so visitors can download them. The public Records section distinguishes
the profile portrait, passport-size photo, and CV; work photos appear in a
separate gallery with open and download controls. Removing a file from the
portfolio clears its content reference; it does not delete the Storage object.

The Storage emulator runs at `127.0.0.1:9199` with the other local emulators.
`npm run test:rules` starts Firestore and Storage emulators and runs both the
Firestore and Storage rules suites.

Existing content can continue to reference public Backblaze B2 object keys.
Set `VITE_MEDIA_BASE_URL` to the public bucket base URL (or CDN/custom domain),
without a trailing slash. For example:

```dotenv
VITE_MEDIA_BASE_URL=https://f000.backblazeb2.com/file/portfolio-suresh-media
```

Use relative keys such as `images/portrait.webp` or `cv/suresh-cv.pdf` for B2
media. This base URL is public by design; never expose B2 credentials. Root
relative paths can be used for bundled local assets. The CV is offered as a
download from the public portfolio, and public image links can be opened for
viewing or saving.

## Commands

```bash
npm run typecheck
npm run lint
npm run test:unit
npm run test:rules
npm run build
npm run preview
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

For Netlify, add `public/_redirects` containing `/* /index.html 200`; for
Cloudflare Pages, configure an SPA fallback to `/index.html`.

## Project structure

```text
src/
  admin/       Admin login, workspace, and content editors
  components/  Book navigation, chapters, gallery, and status states
  config/      Firebase app and Auth setup
  content/     Starter public content
  hooks/       Async state, mutations, and auth
  services/    Firestore access and content cache
  utils/       Content normalization, validation, media URLs, and errors
firebase.json
firestore.rules
firestore.indexes.json
storage.rules
```

Branch, review, and integration tracking lives in [`PLAN.md`](./PLAN.md).
