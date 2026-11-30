# Site editor for the pastor

## Skills to use

none

## Voice note (cleaned)

So for this church site, I think if you are the main pastor, if you're given the pastoral role, you should be able to go to admin and to "edit site", where it should look like, you know, basically any other website builder. It's for the pastor, because they're not technical; they can't really edit the website on their own. So I want to make it easy, so it looks like a website editor, like, I guess, Wix or whatever, where they can just go and change the text and everything into whatever they want.

The font should probably stay the same as it is. But they should be able to change all the words and change all the pictures too: they can upload them. Just make it easier for the pastor to manage, because I can't always be there for them.

## 1. What exists now

- The church site at https://daviddkim03.github.io/elcentroch/ (Next.js static export on GitHub Pages, every push to `main` deploys). Public pages: home, 처음 오신 분 (`/visit`), 교회소개 (`/about`), 예배와 말씀 (`/worship`), 사역 (`/ministry`), 다음세대 (`/next-generation`), 커뮤니티 (`/community`), 설교 (`/sermons`), plus the header and footer.
- Almost all wording on those pages is written in the code: page files under `src/app/`, church info and navigation in `src/lib/site.ts`, header and footer in `src/components/`. Every piece of text has a Korean and an English version (한국어 / EN toggle).
- Pictures: the home page hero slides can already be changed and uploaded by staff in Admin > 메인 슬라이드 (stored in Supabase). Other pictures (page banners such as the About header photo, `public/images/hero-*.jpg`) are fixed files in the repo. One of them shows another church's sign ("Desert View Community Church").
- Admin area (`/admin`) with roles: super admin (senior pastor and developer), pastor, admin, member. Content like news, events and sermons is already editable there. Nothing lets anyone change the fixed page text or pictures without a developer.
- Supabase project `elcentro` holds the database and file storage; rules are enforced in the database and tested by `npm test` (rules) and `npm run e2e` (browser).

## 2. What I want

### Who can use it
- Super admins (senior pastor and developer) and anyone with the pastor role can open Admin > 사이트 편집 (Edit site).
- Admins, members and signed-out visitors never see the editor and can't change site content or upload site pictures, even by calling the database or storage directly.

### Feels like a website builder (Wix-style)
- The pastor sees the real pages as visitors see them, with the same fonts, colors and layout, and edits right on the page: click a piece of text, change it, click a picture, replace it.
- No code, no technical terms, no forms that look like a database. Made for someone who isn't technical.
- They can move between all the public pages (home, visit, about, worship, ministry, next generation, community, sermons) and the header and footer inside the editor.
- Only existing text and pictures can be changed. Page layout, sections, pages and menu items stay as they are: no adding, removing, hiding or reordering. This keeps a non-technical user from breaking the site.

### Text
- Every word on the public pages can be changed: headings, paragraphs, labels, button text, church info (name, address, phone, pastor's name, service times), navigation labels, footer text.
- Both the Korean and the English version can be edited.
- If only one language is changed, the other language keeps showing its current text. The editor gently marks a piece of text whose other-language version hasn't been updated since, so the pastor knows the English (or Korean) may be out of date.
- The font stays the same as it is now. The editor doesn't offer font changes.

### Pictures
- Every picture on the public pages can be replaced by uploading a new one from the pastor's computer or phone.
- The new picture shows in the same place, at the same size and crop style as the old one.

### Draft, publish and history
- Edits save automatically as a draft. Visitors keep seeing the current live site until the pastor publishes.
- The pastor can preview the whole draft site as visitors will see it, in Korean and English.
- One Publish button makes all draft changes live. After publishing, visitors see the changes without a developer doing anything (no code change, no push).
- The pastor can throw away the draft and go back to what is live.
- Every publish is kept as a version (who, when). The pastor can see the list and restore an earlier version; restoring loads it as a draft to review and publish, so nothing goes live by surprise.
- Pictures used by any kept version stay available so restoring works.

## 3. Done when

- Signed in as the main pastor, Admin has an Edit site entry that opens the site in an editor that looks like the real site.
- Every visible word on every public page, the header and the footer can be changed there, in Korean and English, and the change shows to visitors after publishing, without a deploy.
- Every picture on those pages can be replaced by uploading a file, and the new picture shows to visitors after publishing.
- Changes stay in draft (visitors see the old site) until Publish; after Publish visitors see them; restoring an earlier version and publishing brings the old text and pictures back.
- Fonts on the live site are unchanged.
- A super admin and a pastor can use the editor. An admin, a member and a signed-out visitor can't open it or change site content or site pictures, including through the database and storage directly.
- It works on a 375px phone and a 1280px desktop.

## Verify

```bash
npm test             # database rules, including who may change site content
npm run e2e          # browser: pastor edits a heading and a picture; visitor sees old site until publish, new after; restore works; admin and member are refused
npx tsc --noEmit && npm run lint
npm run build
```

Then, after deploy: sign in at https://daviddkim03.github.io/elcentroch/login/ as a super admin, change one heading and one picture in Edit site, check a private window still shows the old page, publish, and check the private window now shows the change.

## Decisions

- Access: super admin and pastor. Admin and member can't.
- Saving: draft, then one Publish button; every publish kept and restorable.
- Scope: text and pictures only, no structural changes.
- One language edited: the other keeps its current text, with a hint in the editor.
