# Portfolio 2.0

Amrithesh S Menon's portfolio, rebuilt with **GSAP + ScrollTrigger**, **Lenis** smooth scroll and raw **Three.js** shaders,
plus an **admin panel** for managing projects.

```bash
npm install
npm run dev        # http://localhost:5173  (admin: /admin, password "admin" unless ADMIN_PASSWORD is set)
npm run build
```

## Sections and the components behind them

| Effect | Where | File |
| --- | --- | --- |
| Orbital preloader | first load | `src/components/Preloader.jsx` |
| Dot matrix reveal | hero name, reacts to cursor, scatters on scroll | `DotMatrixHero.jsx` |
| Walkthrough zoom | About: frame opens full-bleed, camera pushes in | `WalkthroughZoom.jsx` |
| Particle morph | What I do: 14k particles morph sphere → knot → lattice → shield (Three.js shader) | `ParticleMorph.jsx` |
| Velocity marquee | Toolkit rows speed up / skew with scroll | `SkillsMarquee.jsx` |
| 3D works drum | Featured projects on a rotating drum | `WorksDrum.jsx` |
| Book flip | Experience pages turn on scroll | `BookFlip.jsx` |
| Grid collage | Moodboard pile files itself into a grid | `GridCollage.jsx` |
| Warped grid | Contact background, gravity well under cursor (shader) | `WarpedGrid.jsx` |
| Rift transition | Route changes tear the screen shut and open | `Rift.jsx` |
| Floral scramble | Headings and links resolve out of flower glyphs | `Scramble.jsx` |
| Light table | `/projects`: an endless, draggable table of film prints in mixed sizes; each rests as a negative and develops under the cursor; click lifts it into the enlarger | `lighttable/` |
| Liquid distortion | `/projects` index view, WebGL preview trails the cursor | `LiquidPreview.jsx` |
| Viewfinder cursor | corner brackets that lock onto links and buttons, type out `data-cursor` labels | `Cursor.jsx` |

The preloader, scroll-expand "walkthrough" and works drum are adapted from ideas in
[ECHO-WEBSITE](https://github.com/Jishnu09-siuu/ECHO-WEBSITE), rewritten as React + GSAP components.
Everything respects `prefers-reduced-motion` (no preloader, no smooth scroll, no scrambles).

## Performance

- `src/lib/perf.js` is one quality setting for every WebGL scene: it starts from the device (cores, memory, screen)
  and steps the pixel ratio down if frames run slow, never back up. Scenes read it through `dpr(cap)`.
- Every scene pauses when it is off screen.
- Project images load as WebP copies from `public/thumbs/` (1000px, and 1800px `@2` for the enlarger).
  After adding images to `public/` by hand, run `npm run thumbs` (needs ffmpeg). Images uploaded through
  `/admin` are resized and converted to WebP in the browser, so they need no copy.

## Content

- **Projects** live in `public/data/projects.json` and are edited from `/admin`.
  `featured: true` marks a project as featured.
- Everything else (bio, services, experience, education, skills, socials) is in `src/content.js`.

## Admin panel (`/admin`)

Add, edit, delete, reorder (drag in the list), feature projects and upload images (drag and drop; converted to WebP).
Each project can also set a year, a role line, and its print size and shape on the light table; a live preview shows
the print as it will look. Ctrl+S saves.

**Local:** `npm run dev`, open `/admin`, sign in. Saves write straight to `public/data/projects.json`
(uploads go to `public/uploads/`); commit and push to publish.

**Production (Vercel):** the `/api/*` functions commit changes to this GitHub repo, which triggers a redeploy
(the live site updates in about a minute). Set these in Vercel → Project → Settings → Environment Variables:

| Variable | Value |
| --- | --- |
| `ADMIN_PASSWORD` | a long password, used to sign in |
| `GITHUB_TOKEN` | fine-grained token, *this repo only*, permission **Contents: Read and write** |
| `GITHUB_REPO` | `im-Amrith/Portfolio` |
| `GITHUB_BRANCH` | the branch Vercel deploys to production (e.g. `main`) |

See `.env.example`. The token never reaches the browser; the admin page only sends the password.

**Lockout:** three wrong passwords from one IP lock that IP out of every admin route for 15 minutes, even with
the right password; signing in clears the count. Vercel functions don't share memory, so in production the count
lives in Redis: in Vercel open **Storage**, add **Upstash Redis** (free tier is plenty) and connect it to this
project. That sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`; redeploy afterwards. Without them the lock still
works, but only within one warm function instance.
