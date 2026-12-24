# portfolio-suresh

A small, fast, single-page portfolio for Suresh: black-and-white design,
light/dark mode, responsive from 320px up, with a bio hero, experience list,
and Backblaze B2-hosted media.

> **Prototype status:** content in `src/content/site.ts` and assets in
> `public/placeholders/` are placeholders for design review. Replace the
> placeholder content, swap the local `/placeholders/...` paths for relative
> B2 object keys, and set `VITE_MEDIA_BASE_URL` before launch.

## Stack

| Layer | Choice | Notes |
| --- | --- | --- |
| UI | React 19, TypeScript, Vite 8 | Strict TS, no router or backend |
| Styling | Tailwind CSS 4 (`@tailwindcss/vite`) | Monochrome tokens, class-based dark mode |
| Fonts | `@fontsource-variable/inter`, `@fontsource-variable/source-serif-4` | Self-hosted Latin variable woff2, `font-display: swap` |
| Icons | `lucide-react` | Named imports only; tree-shaken to a handful of icons |
| Utility | `clsx` | Conditional class names |
| Motion | CSS transitions/keyframes only | Respects `prefers-reduced-motion` |

No animation library, UI kit, carousel, state library, or backend runtime is
included. Production build: **~7 KB gzipped app JS**, ~68 KB React vendor JS,
~6 KB CSS, and two font files.

## Getting started

Requires **Node 26** (see `.nvmrc`).

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck
npm run lint
npm run build
npm run preview
```

## Editing content

Everything the page renders comes from [`src/content/site.ts`](src/content/site.ts):

- `name`, `role`, `location` — header brand, hero greeting and role line.
- `intro` — hero bio paragraph.
- `email` — shows the “Get in touch” button (mailto).
- `resumeKey` — shows “Download CV” and the footer “resume” link.
- `socials` — links under the hero actions and in the footer.
- `images` — up to three hero images, front card first; each has `key` + `alt`.
- `experience` — entries rendered in order (role, organization, dates, summary,
  highlights, tags). Empty list shows a quiet empty state.
- `footerNote` — short tagline beside the name in the footer.

Missing fields are hidden rather than invented, and empty values fall back to
neutral labels ("hi there.", "Portfolio", no date separator). The document
title and meta description are derived from `name`, `role`, and `intro`.

## Backblaze B2 media

Images and the CV are loaded straight from a **public** Backblaze B2 bucket
(or a CDN/custom domain in front of it). The client only knows the public
base URL; Backblaze application keys must never be placed in any `VITE_`
variable or committed to the repo.

1. Create a bucket (e.g. `portfolio-suresh-media`) and make it public.
2. Upload files using relative keys, for example:
   - `images/portrait-1.webp`
   - `images/portrait-2.webp`
   - `cv/suresh-cv.pdf`
3. Copy `.env.example` to `.env.local` and set:

   ```bash
   VITE_MEDIA_BASE_URL=https://f000.backblazeb2.com/file/portfolio-suresh-media
   # or your CDN / custom domain, e.g. https://media.example.com
   ```

4. In `src/content/site.ts`, use relative keys instead of local placeholders:

   ```ts
   resumeKey: "cv/suresh-cv.pdf",
   images: [
     { key: "images/portrait-1.webp", alt: "Suresh speaking at a meetup" },
     { key: "images/portrait-2.webp", alt: "Suresh at his desk" },
   ],
   ```

### How keys resolve

`src/utils/media.ts` resolves media in this order:

- `http(s)://…`, `//…`, `data:…`, or `/…` → used as-is (local placeholders).
- Relative keys → `${VITE_MEDIA_BASE_URL}/${encodeURIComponent path}`.
- Empty key, or a relative key with no base URL configured → `null`, so the
  element is hidden rather than rendered broken.

### B2 notes

- Direct `<img>` and link/PDF downloads work without special headers. If you
  later fetch media via JS/CSS, add a bucket CORS rule allowing `GET`/`HEAD`
  from your site origin.
- Recommended cache headers: immutable long cache (`public, max-age=31536000,
  immutable`) for versioned images, shorter cache for the CV so updates show.
- Serving through Cloudflare (Bandwidth Alliance) or Backblaze CDN is optional
  and works by pointing `VITE_MEDIA_BASE_URL` at that domain.
- Keep filenames URL-safe (lowercase, hyphens) so keys need no escaping.

## Design system

- **Palette:** black / white / zinc grays only; no accent hue. `:root` and
  `.dark` define `background`, `foreground`, `card`, `muted`,
  `muted-foreground`, `border`, `accent`, and `ring`.
- **Typography:** Inter Variable for UI/body; Source Serif 4 Variable, bold and
  lowercase, for the greeting and section headings.
- **Container:** max width 58rem, 20px inline padding on mobile, 24px from
  `sm` (640px) upward.
- **Light/dark:** follows system by default. The inline script in `index.html`
  applies the stored choice before first paint to avoid a flash; the header
  toggle saves an explicit `light`/`dark` choice in `localStorage` under
  `theme` and syncs across tabs.
- **Motion:** short fade/translate rise on hero content via CSS only; all
  transitions collapse under `prefers-reduced-motion: reduce`.

## Responsive behavior

| Area | Mobile (<768px) | Tablet / Desktop (≥768px) |
| --- | --- | --- |
| Header | First name + `bio` / `experience` links + theme toggle on one row | Same, with wider hit targets/spacing |
| Hero | Text block first, image stack centered below (`clamp` width) | Two columns: text left, image stack right; cards fan slightly on hover |
| Experience | Date/location inline above role; full-width details | Fixed date column + details column |
| Footer | Stacked brand, link groups, bottom row | Brand left, link columns right, bottom row split |

Breakpoints used: Tailwind defaults `sm` 640px, `md` 768px. Tested at 320px,
390px, 768px, and 1440px in light and dark themes. The page never scrolls
horizontally (`overflow-x-clip` protects the rotated image stack).

## Accessibility

- Semantic landmarks (`header`, `nav`, `main`, `section`, `footer`), one `h1`,
  ordered `h2`/`h3` headings, skip-to-content link.
- Keyboard-visible focus rings on all controls; theme toggle has an
  accessible label; active nav link uses `aria-current`.
- Hero images carry content-controlled `alt` text; decorative bullets/emoji
  are `aria-hidden`.
- Body and muted text meet WCAG AA contrast in both themes; primary controls
  (buttons, header links, theme toggle, footer links) are 40–44px tall, while
  inline text links stay compact.
- Decorative emoji and bullet markers are hidden from assistive tech; links
  that open a new tab announce it to screen readers and external links show an
  arrow icon.

## Project structure

```
public/
  favicon.svg
  placeholders/        # prototype-only art + CV PDF (delete before launch)
src/
  App.tsx              # page composition + document metadata
  main.tsx             # React entry
  index.css            # Tailwind import, tokens, fonts, base styles
  content/site.ts      # all editable content
  types/site.ts        # content interfaces
  utils/media.ts       # Backblaze B2 key → URL resolver
  hooks/
    useTheme.ts        # light/dark state + persistence
    useActiveSection.ts# nav highlight via IntersectionObserver
  components/
    Header.tsx
    ThemeToggle.tsx
    Hero.tsx
    HeroImageStack.tsx
    ExperienceSection.tsx
    Footer.tsx
```

## Deployment

`npm run build` emits a static site in `dist/` — deploy it to any static host
at a domain root (Netlify, Cloudflare Pages, GitHub Pages with a custom
domain, B2 + CDN, etc.). The app assumes root deployment; if you must host it
under a subpath, set Vite's `base` in `vite.config.ts` and switch the
root-relative `/favicon.svg` and `/placeholders/...` paths to your base URL.

## Workflow

Branching, PR, review, commit, and release rules are tracked in
[`PLAN.md`](./PLAN.md). `main` is production-ready only; `develop` integrates
reviewed work.
