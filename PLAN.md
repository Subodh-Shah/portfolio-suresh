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

## Branch & PR Tracking

| Task ID | Description | Assigned agent | Branch | Source → Target | PR status | Review status | Test verification | Merge status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PS-001 | Site prototype: scaffold, design system, responsive Header/Hero/Experience/Footer, theme toggle, Backblaze media helper, docs | Implementing agent | `feature/ps-001-site-prototype` | `develop → develop` | Pending | Pending | Pending | Pending |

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
- Placeholder assets under `public/placeholders/` are used only until real B2 keys are supplied.
- No animation library; CSS transitions/keyframes respect `prefers-reduced-motion`.
