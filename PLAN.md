# portfolio-suresh — Project Plan

Single-page personal portfolio for Suresh: monochrome, light/dark, responsive,
with an interactive digital-book reading experience, public chapters, and a
private Firebase content manager.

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
| PS-002 | Firebase CMS: Auth + Firestore admin at `/admin`, dynamic public content, protected editing for profile/passport photos, CV/work photos/socials/experience, rules, emulator seed, tests, docs | Implementing agent (independent reviewer: review subagent) | `feature/ps-002-firebase-cms` | `feature/ps-002-firebase-cms → main` | Integrated into `main` at user request | Initial implementation approved; revised records/gallery UI implemented | Historical pass: typecheck, lint, 52 unit tests, 14 Firestore/Storage rules tests, production build | Merged into `main` |
| PS-003 | Book navigation, page turns, chapter redesign, Gallery collections/downloads, Not Written fallback | Orchestrator (delegated system, design, and gallery workstreams) | `feature/ps-003-digital-book` | `feature/ps-003-digital-book → main` | Integrated into `main` at user request | Independent review approved after focus management fix | Current pass: typecheck, lint, 59 unit tests, Functions typecheck, production build; rules tests blocked by sandbox localhost port restrictions | Merged into `main` |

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

## Scope (digital book — PS-003)

### Requirements

- Recast the public site as a responsive digital book with chapter routes, a right-side
  table of contents, an opening/title page, scrollable chapter content, and an intentional
  unwritten-chapter fallback. Preserve the `/admin` CMS route and all public content data.
- Add a Gallery chapter that organizes real CMS media into work images, profile/passport
  photos, and documents, with previews, individual download/save actions, and bulk image
  downloads when the source supports cross-origin retrieval.
- Add route-aware, directional CSS page turns for adjacent chapters and a restrained
  transition for larger jumps. Preserve direct URL and browser back/forward behavior,
  keyboard/touch use, and reduced-motion preferences.
- Do not treat bundled starter placeholder portraits or placeholder CV as real resources.

### Audit and architecture decisions

- Existing path-level routes: public `/` and lazy-loaded `/admin`; current public sections
  are anchors, not routes. No router dependency is installed.
- Public content comes from `site/public` with starter fallback; preserve bio/contact,
  social links, profile/passport photo, resume, work images, experience, loading/error
  states, theme toggle, and admin editing.
- Add lightweight path routing with native History API (`/`, `/records`, `/gallery`,
  `/experience`); keep `/admin` route behavior. Map `/photos` to `/gallery` for continuity.
- Desktop uses a book index rail; mobile uses a compact accessible chapter drawer.
  Chapter content stays in normal document flow and scrolls naturally.
- Animate a temporary page leaf with CSS 3D transforms for one/two chapter jumps; use a
  brief non-page-flip transition for larger jumps. No animation package is needed.
- Available local files are only placeholder portrait SVGs and `resume-placeholder.pdf`;
  gallery is empty until real CMS uploads are configured. Profile and passport media are
  already distinct in the content model. Bulk ZIP requires a small client ZIP utility and
  can only include remote media when CORS permits fetching it.

### Milestones and acceptance

| ID | Workstream | Acceptance | Status |
| --- | --- | --- | --- |
| PS-003.1 | Route and book-shell implementation | Direct chapter URLs, back/forward, active TOC, mobile drawer, Not Written fallback, accessible reduced-motion page transitions | Done; browser checked direct routes, alias, history, and mobile drawer |
| PS-003.2 | Chapter redesign | Opening, records, gallery, and experience each have distinct book chapter composition and retain existing content/actions | Done; opening/records/gallery/experience chapters render with existing CMS data |
| PS-003.3 | Resource gallery | Real uploaded work images and PP photos are separate albums; documents are listed; previews and individual downloads work; bulk image ZIP reports failures clearly | Implemented; actual downloads cannot be exercised without real media, which the repo does not contain; placeholders are filtered out; CORS behavior is reported |
| PS-003.4 | Integration and QA | Typecheck, lint, unit/rules tests, build, direct routes, nav directions, reduced-motion, and mobile layout verified | Pass: typecheck, lint, 55 unit tests, 14 rules tests, build; browser verified routes/history/mobile drawer; transition direction/distance checked in code; CORS media downloads remain source-dependent |
| PS-003.5 | Independent review and delivery | Read-only review findings addressed; plan and git integration status recorded | Review approved after lightbox focus fix; ready for commit/push |

### PS-003 workstream ownership

- Orchestrator: route shell integration, implementation plan, final verification.
- System audit agent: route and functionality inventory (complete, read-only).
- Book design audit agent: responsive book-shell and animation design (complete, read-only).
- Gallery audit agent: actual assets and download constraints (complete, read-only).
- Book design audit agent: built the standalone responsive `BookContents` component.
- Gallery workstream: built `GalleryChapter`, album filters, image previews, downloads, ZIP
  actions, and placeholder filtering.
- Orchestrator: routed chapters, integrated page turns/fallback, adapted opening and footer,
  and maintained `PLAN.md`.

| Date | Task | Event | Details |
| --- | --- | --- | --- |
| 2026-12-25 | PS-003 | Planning and audits | Confirmed public `/` plus `/admin`, no installed router, only placeholder bundled assets, existing CMS media fields, and cross-origin bulk-download constraints; recorded the History API/CSS-only book approach |
| 2026-12-25 | PS-003 | Book experience integrated | Added chapter paths, responsive contents drawer/rail, CSS 3D page turns, editorial opening, Gallery and Not Written chapters; preserved the admin route |
| 2026-12-25 | PS-003 | Initial QA | Typecheck, lint, 55 unit tests, 14 rules tests, production build pass; browser verified chapter paths, `/photos` alias, browser Back, unknown route, and mobile drawer; actual media downloads await real content |
| 2026-12-25 | PS-003 | Independent review | Review approved after adding lightbox focus entry, Tab trap, and focus restoration; replaced fake folio and lazy-loaded Gallery/ZIP code |

## Scope (private Backblaze media — PS-004)

### Requirements and decisions

- Use Backblaze B2 for profile, passport-size, CV, and work-photo files. Keep the B2
  bucket private and do not configure Firebase Storage.
- Use Cloudflare Pages Functions (Workers runtime) for server-side URL signing. The
  browser must never receive the B2 application key.
- Authenticate upload-sign requests with Firebase ID tokens and the existing
  `admins/{uid}.role == "admin"` Firestore membership record.
- Store B2 object keys in `site/public`. Public media reads receive short-lived
  signed GET URLs only when the requested key appears in that public Firestore doc.
  This preserves the current public portfolio behavior; sensitive personal media
  needs a separate private content model before it is saved there.
- Keep local Worker values in ignored `.env.local`; put `B2_APPLICATION_KEY` in an
  encrypted Cloudflare Pages secret for deployment. `VITE_MEDIA_BASE_URL` stays empty
  for the private bucket.

### Implementation status

| ID | Workstream | Acceptance | Status |
| --- | --- | --- | --- |
| PS-004.1 | Signed URL backend | Pages Function validates Firebase ID token/admin membership and issues short-lived B2 PUT/GET URLs | Implemented; real B2 request needs bucket credentials and CORS configuration |
| PS-004.2 | CMS integration | Admin upload writes B2 object keys; public records, portraits, gallery, and downloads resolve through the same-origin signer | Implemented in code; live upload/download awaits B2 setup |
| PS-004.3 | Cloudflare configuration | Pages Functions route is built/deployed; local Pages dev uses Wrangler; B2 key is an encrypted Cloudflare secret | Code/config templates added; user needs Pages project, B2 bucket name/region, and secret configuration |
| PS-004.4 | Verification | Root and Pages Function type checks, lint, build, and live B2 upload/download | Root and Pages Function typecheck, lint, production build, and Wrangler Pages Function compilation pass; live B2 validation is blocked until bucket credentials and CORS are configured |

| Date | Task | Event | Details |
| --- | --- | --- | --- |
| 2026-12-25 | PS-004 | Storage direction updated | User chose private B2 media and Cloudflare Workers/Pages; Firebase Storage is not required for the chosen direction |
| 2026-12-25 | PS-004 | Signed media integration | Added Pages Functions for Firebase-admin-authorized upload URLs and Firestore-referenced download URLs; added Worker-safe SigV4 signing, env template, and local Pages dev command |
