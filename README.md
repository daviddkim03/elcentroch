# El Centro Korean Church website

Design carried over from the original site: the navy + gold colors, fonts, layout, copy, 한국어 / EN toggle, hero slider,
404 page and the slide manager. On top of it: Plan a Visit, sermons, and a member portal with
login, approved by a super admin (the senior pastor).

Stack: Next.js 15 (App Router, static export), React 19, Tailwind CSS v4,
shadcn/ui components, lucide-react icons (react-icons for the YouTube logo), sonner toasts,
Supabase.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
```

## Build and deploy

```bash
npm run build      # writes the static site to out/
```

Every page is pre-rendered to plain HTML (`out/about/index.html` is served at `/about/`), so `out/`
can go on any static host with clean URLs: GitHub Pages, Vercel, Netlify, Cloudflare Pages
or Firebase Hosting.

### GitHub Pages

The site is live at https://daviddkim03.github.io/elcentroch/. Every push to `main` builds and
publishes it with `.github/workflows/deploy.yml`; follow a run in the repo's Actions tab. This
needs Settings > Pages > Source set to "GitHub Actions".

GitHub serves a project site from `/<repo>/`, so the workflow builds with
`NEXT_PUBLIC_BASE_PATH=/elcentroch`. Next adds that prefix to page links and to its own files,
and page URLs end in a slash (`/elcentroch/about/`; `next.config.ts` says why). Plain
URLs to files in `public/` (images, the favicon) need `withBasePath()` from
`src/lib/base-path.ts`, so use it whenever you add one.

To use your own domain instead, add it under Settings > Pages > Custom domain. The next deploy
builds for the domain root (no prefix) without any code change.

## Supabase

`.env` holds the project's URL and publishable key; both are public by design (they ship in the
browser bundle, and row-level security protects the data). If they are missing, the site still
works with the three built-in slides. Never put the database password or a secret key there.

## Member portal

On since November 2026. To hide it, set `NEXT_PUBLIC_MEMBER_PORTAL` to `off`. To set up a new project:

1. `npx supabase link`, then `npx supabase db push --remote`. Each migration applies as a whole or
   not at all.
2. Set the login URLs and password length with `npx supabase config push` (`supabase/config.toml`).
3. Supabase > Authentication > SMTP: add your own mail server. The built-in one only reaches
   addresses on the Supabase team.
4. Change `NEXT_PUBLIC_MEMBER_PORTAL` in `.env` to `on` and push.
5. The first super admin creates an account at `/login/`, confirms the email, then you run once in
   the SQL Editor: `select private.make_superadmin('you@email', 'Name');`. After that, super admins
   give out roles in the portal under Admin > Access.

Optional: turn on Google or Kakao under Authentication > Providers; their buttons then appear by
themselves. For emails to the pastor (new request) and member (approved): deploy
`supabase functions deploy notify --no-verify-jwt`, set the secrets `WEBHOOK_SECRET`,
`RESEND_API_KEY`, `MAIL_FROM`, `PASTOR_EMAIL` and `SITE_URL`, and add a Database Webhook on
`members` (insert, update) to it with header `x-webhook-secret`.

| | Super admin | Pastor | Admin | Group leader | Member | Pending |
|---|---|---|---|---|---|---|
| Approve people, set roles, access log | yes | | | | | |
| Edit site, home slides | yes | yes | | | | |
| Care notes | yes (logged) | | | | | |
| Members, attendance, news and sermons, check-in, giving | yes | yes | yes | | | |
| Own group's posts and phone numbers | if in it | if in it | if in it | yes | posts only | |
| News, prayer, events, serving, directory | yes | yes | yes | yes | yes | |

A group leader is whoever is set as that group's leader; it is not a separate role. The rules live
in the database (row-level security), so they hold no matter what the browser sends. `npm test`
attacks them as each kind of user. `npm run e2e` drives the whole
portal in a browser against a local Postgres, Supabase Auth and PostgREST (Linux x64, no Docker).

## Edit site

Pastors and super admins change the public pages' words and pictures under Admin > Edit site.
Changes are saved as a draft; Publish makes them live without a deploy, and every publish is kept
and can be restored. Admin > Home slides only adds, removes and orders slides.

- Every public word and picture is listed in `src/lib/content-defaults.ts`. Show them with `E`,
  `EImg` and friends from `src/lib/content.tsx` so they stay editable; a browser test fails on
  wording that is not. Changing a default only affects what the pastor has not changed, and a
  renamed key loses the pastor's text.
- The database keeps only the changes (`site_draft`, `site_versions`; pictures in the `site`
  bucket, never deleted). A build reads what is published so pages arrive up to date, and the
  browser then loads the latest.
- After pulling a new migration, apply it with `npx supabase db push`.

## Structure

- `src/app/*/page.tsx`: one file per page, including its title and description
- `src/app/login/`, `src/app/my/`: sign-in and the member area
- `src/app/admin/`: pastor and staff area, including the slide manager
- `supabase/`: database migration, email function, tests; `e2e/`: browser tests
- `src/app/not-found.tsx`, `src/app/error.tsx`: 404 and error pages
- `src/components/`: header, footer, hero slider, page shell, shadcn `ui/` primitives
- `src/lib/content-defaults.ts`: every word and picture of the public pages, including church info
- `src/lib/site.ts`: YouTube links, navigation, built-in hero slides
- `src/lib/i18n.tsx`: 한국어 / EN toggle (`t(ko, en)` for wording in the member and admin areas)
- `src/lib/metadata.ts`: per-page title, description and social preview tags
- `src/lib/base-path.ts`: `withBasePath()` for URLs to files in `public/`
- `.github/workflows/deploy.yml`: builds and publishes to GitHub Pages on every push to `main`
- `src/app/globals.css`: the color theme and the custom `eyebrow`, `hero-overlay`,
  `animate-fadeup` and `animate-kenburns` utilities

## Keeping the look identical

- `lucide-react` is pinned to 1.25.0: later versions redraw some of the icons this site uses
  (book-open, heart, map-pin, phone, sprout, trash-2).
- Fonts are self-hosted from `@fontsource-variable/noto-sans-kr` and `noto-serif-kr`, the same
  variable font files Google Fonts serves to the original.
- Logo: `src/components/logo-mark.tsx`, `public/icon.svg` and the files made from it (`favicon.ico`,
  `apple-touch-icon.png`, `images/social.png`).
- The home page shows the newest YouTube upload. Its logo comes from react-icons because lucide
  has no brand logos.
