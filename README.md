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
| Record wall | `/projects` grid; hover pulls the vinyl out | `RecordWall.jsx` |
| Liquid distortion | `/projects` index view, WebGL preview trails the cursor | `LiquidPreview.jsx` |

The preloader, scroll-expand "walkthrough" and works drum are adapted from ideas in
[ECHO-WEBSITE](https://github.com/Jishnu09-siuu/ECHO-WEBSITE), rewritten as React + GSAP components.
Everything respects `prefers-reduced-motion` (no preloader, no smooth scroll, no scrambles).

## Content

- **Projects** live in `public/data/projects.json` and are edited from `/admin`.
  `featured: true` puts a project on the home page drum.
- Everything else (bio, services, experience, education, skills, socials) is in `src/content.js`.

## Admin panel (`/admin`)

Add, edit, delete, reorder, feature projects and upload images.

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
