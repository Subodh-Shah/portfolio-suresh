# portfolio-suresh — Project Plan

Single-page personal portfolio for Suresh: monochrome, light/dark, responsive,
with a bio hero, experience section, and Backblaze B2-hosted media.

## Scope (prototype — PS-001)

- React 19 + TypeScript + Vite 8 + Tailwind CSS 4.
- Fonts: Inter Variable (body) + Source Serif 4 Variable (display).
- Sections: Header, Hero/Bio with image stack, Experience, Footer.
- Light/dark theme toggle (system default, persisted, no flash).
- Responsive from 320px upward; accessible landmarks, focus states, reduced motion.
- Media helper for Backblaze B2 public bucket URLs (`VITE_MEDIA_BASE_URL`).
- No backend, CMS, auth, database, or runtime data fetching.
- Placeholder content lives in `src/content/site.ts` and is replaced before launch.

## Scope (CMS — PS-002)

- Firebase Auth (email/password) + Firestore + Firebase Storage; no custom server.
- Admin area at `/admin` (lazy-loaded so the public bundle does not include admin code).
- Protected editing for Bio/contact basics, profile and passport-size photos, CV,
  work photos, social links, and experience entries (add/edit/delete/reorder).
- Content stored in one Firestore document, `site/public`; public site fetches it at runtime,
  with loading/error states and the bundled starter content as fallback until the first save.
- Admin membership via `admins/{uid}` documents created manually (never client-writable);
  Firestore Security Rules enforce public read and admin-only writes.
- Emulator-first local setup (`VITE_USE_FIREBASE_EMULATORS=true` in `.env.development`),
  a local seed script, and rules + unit tests.
- Existing B2 object keys remain supported; new admin uploads use Firebase Storage.

## Branch & PR Tracking

| Task ID | Description | Assigned agent | Branch | Source → Target | PR status | Review status | Test verification | Merge status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PS-001 | Site prototype: scaffold, design system, responsive Header/Hero/Experience/Footer, theme toggle, Backblaze media helper, docs | Implementing agent (independent reviewer: review subagent) | `feature/ps-001-site-prototype` | `feature/ps-001-site-prototype → develop` | Local PR description recorded below (no remote attached) | Approved with minor fixes — all findings applied and re-verified 2026-12-24 | Pass: typecheck, lint, build, responsive screenshots at 320/390/768/1440px light + dark (no test runner in prototype) | Merged — squash merge into `develop` on 2026-12-24; feature branch deleted |
| PS-002 | Firebase CMS: Auth + Firestore admin at `/admin`, dynamic public content, protected editing for profile/passport photos, CV/work photos/socials/experience, rules, emulator seed, tests, docs | Implementing agent (independent reviewer: review subagent) | `feature/ps-002-firebase-cms` | `feature/ps-002-firebase-cms → develop` | Feature commits pushed; PR creation pending GitHub sign-in | Initial implementation approved; revised records/gallery UI implemented | Pass: typecheck, lint, 52 unit tests, 14 Firestore/Storage rules tests, production build | Pending PR |

## PR — PS-001

**Title:** `feat(prototype): build responsive monochrome single-page portfolio`
**Task:** PS-001
**Source → Target:** `feature/ps-001-site-prototype → develop` (squash merge)

**Summary**

- Fresh Vite 8 + React 19 + TypeScript + Tailwind CSS 4 scaffold (no backend/CMS).
- Monochrome light/dark design system with Inter Variable + Source Serif 4.
- Responsive sticky header with active-section nav, hero bio with 3-image stack,
  experience list, minimal footer.
- Theme toggle with pre-paint bootstrap, localStorage persistence, cross-tab and
  OS-change sync; no flash of wrong theme.
- Backblaze B2 media resolver (`VITE_MEDIA_BASE_URL`) with local placeholders until
  real keys are available.
- README covering setup, content editing, B2 bucket setup, responsive behavior,
  accessibility, and deployment.

**Review**

- Independent reviewer verdict: approve with minor fixes (no blockers).
- Applied: single scroll offset for anchor targets; accurate PLAN/README wording;
  composite React keys; date-period guard; footer/hero touch-target sizing;
  system-theme fallback when storage is unavailable; OS-theme change listener;
  theme-color sync; long-word wrapping; new-tab/download cues and sr-only text;
  list semantics (`role="list"`), skip-link `tabIndex`, lazy loading of back cards;
  `.env.*` ignore rules; removed `text-rendering: optimizeLegibility`.
- Not changed (documented trade-off): font preloading (hash-addressed Vite assets;
  fonts are small and `font-display: swap` is set).

**Testing evidence**

- `npm run typecheck` — pass.
- `npm run lint` — pass.
- `npm run build` — pass. Output: ~7.4 KB gz app JS, ~68 KB gz React vendor JS,
  ~6.1 KB gz CSS, two Latin variable woff2 fonts (~48–51 KB each).
- Headless Firefox screenshots reviewed: 320px, 390px, 768px, 1440px in light
  mode and 390px in dark mode; no horizontal overflow, theme tokens verified.
- No automated test runner in the prototype scope (documented in Decisions).

## Merge & Review Policy

- `main` holds production-ready code only; `develop` is the integration branch.
- Work happens on temporary branches; no direct pushes to `main` or `develop`.
- Feature branches squash-merge into `develop` after verification and independent review.
- Releases use `release/<version>` merged into `main` and synchronized back to `develop`, tagged `vMAJOR.MINOR.PATCH`.
- Conventional Commits for all commits.
- A task is complete only after implementation, verification, review, and integration.

## Release Status

No releases yet. `release/v0.1.0` is planned after the prototype is reviewed and accepted.

## Decisions

- Single-page site; no router/CMS/Firebase in the prototype.
- Media (portraits, CV) served from a public Backblaze B2 bucket/CDN. Only the public base URL is exposed via `VITE_MEDIA_BASE_URL`; no B2 credentials ever reach the client.
- Placeholder assets under `public/placeholders/` are used only until real B2 object keys are supplied.
- No animation library; CSS transitions/keyframes respect `prefers-reduced-motion`.
- No automated test runner in the prototype scope; verification is via typecheck, lint, production build, and responsive visual checks. A test setup can be added with the test branch convention when functionality warrants it.
- `origin` is `git@github.com:Subodh-Shah/portfolio-suresh.git`; PS-002 is being prepared for a feature-branch PR into `develop`.

## Integration Log

### PS-002 File Storage Decision

- Use Firebase Storage for files selected in `/admin`. The Firebase client SDK uploads
  directly after authentication, so no custom signing service or backend is needed.
- Store Storage download URLs in `resumeKey`, `images[].key`, `profilePhotoKey`, and
  `passportPhotoKey`; keep accepting B2 object keys and public URLs so existing content remains
  resolvable by `mediaUrl()`.
- Storage rules will permit reads for portfolio media and writes only for authenticated
  users whose UID has an `admins/{uid}` Firestore membership document. Enforce per-type
  MIME and size limits in rules and repeat them in the client for clear feedback.
- This adds Firebase Storage as a project service and may require enabling billing for
  the Firebase project. Base64 in Firestore is rejected because the 1 MiB document limit
  makes CV PDFs and multiple photos fragile and expensive to update.

| Date | Task | Event | Details |
| --- | --- | --- | --- |
| 2026-12-24 | PS-001 | Branch created | `feature/ps-001-site-prototype` from `develop` |
| 2026-12-24 | PS-001 | Review completed | Independent reviewer: approve with minor fixes (no blockers) |
| 2026-12-24 | PS-001 | Fixes verified | Review findings applied; typecheck, lint, build, and responsive checks pass |
| 2026-12-24 | PS-001 | Squash merged | `feature/ps-001-site-prototype` → `develop`; temporary branch deleted; awaiting prototype acceptance before `release/v0.1.0` |
| 2026-12-25 | PS-002 | Phase 0 stabilized | Fixed validation limit exports and baseline type/lint issues; storage decision recorded as Firebase Storage; unit tests, typecheck, and lint pass |
| 2026-12-25 | PS-002 | Storage and upload implementation | Firebase Storage emulator/rules/helper added; admin local uploads work for profile photo, PDF CV, and hero images; public site displays saved media URLs |
| 2026-12-25 | PS-002 | Verification and review | Typecheck, lint, build, 52 unit tests, 14 Firestore/Storage rules tests pass; independent review approved after CV attachment metadata fix; local emulator upload flow verified |
| 2026-12-25 | PS-002 | Records UI revision | Added a separate passport-size photo field, a Records and Downloads section, a work photo gallery, and sentence-case UI labels after user feedback |
