// The site editor, as the pastor uses it and as visitors see the result.
// Runs after portal.spec.ts in the same stack; makes its own accounts.
import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const API = "http://127.0.0.1:54421";
const shots = process.env.SHOTS;
const phone = { width: 375, height: 812 };
const desk = { width: 1280, height: 800 };
const errors: string[] = [];
// The browser is shared by both files: close this file's windows when it is done,
// or the next file's pages can run out of memory and crash.
const contexts: BrowserContext[] = [];
test.afterAll(() => Promise.all(contexts.map((c) => c.close())));
const photo = { name: "새 사진.jpg", mimeType: "image/jpeg", buffer: readFileSync(join(__dirname, "../public/images/hero-2.jpg")) };
const publicPages = ["/", "/visit", "/about", "/worship", "/ministry", "/next-generation", "/community", "/sermons"];

async function open(browser: Browser, viewport = desk) {
  const ctx = await browser.newContext({ viewport });
  contexts.push(ctx);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${page.url()} ${e}`));
  await page.route(/google|youtube/, (r) => r.abort());
  return page;
}
async function shot(page: Page, name: string) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(wide, `${name} scrolls sideways`).toBeLessThanOrEqual(0);
  if (shots) await page.screenshot({ path: `${shots}/${name}.png`, animations: "disabled" });
}
async function account(browser: Browser, name: string, role: string, viewport = desk) {
  const page = await open(browser, viewport);
  const email = `site-${name}@x.test`;
  await page.goto("/login");
  await page.getByRole("button", { name: /계정 만들기/ }).click();
  await page.getByLabel("이메일").fill(email);
  await page.getByLabel("비밀번호", { exact: true }).fill("password1");
  await page.getByRole("button", { name: "계정 만들기", exact: true }).click();
  await expect(page).toHaveURL(/\/my/);
  expect((await page.request.get(`${API}/test/role?email=${email}&name=${name}&role=${role}`)).ok()).toBe(true);
  return page;
}

const site = (page: Page) => page.frameLocator('iframe[title="홈페이지 화면"]');
const panel = (page: Page) => page.getByRole("region", { name: /글 바꾸기|사진 바꾸기/ });
const thing = (page: Page, key: string) => site(page).locator(`[data-edit-key="${key}"]`).filter({ visible: true }).first();
const saved = (page: Page) => expect(page.getByRole("status").filter({ hasText: "저장됨 · 아직 게시 전" }).first()).toBeAttached();

async function openEditor(page: Page) {
  await page.goto("/admin/edit");
  await expect(site(page).locator("[data-edit]").first()).toBeVisible();
}
async function goTo(page: Page, path: string) {
  await page.getByLabel("페이지").selectOption(path);
  await expect(site(page).locator("body")).toBeVisible();
  await expect.poll(() => page.frames()[1].url().replace(/\/$/, "").endsWith(path.replace(/\/$/, ""))).toBe(true);
  await expect(site(page).locator("[data-edit]").first()).toBeVisible();
}
async function change(page: Page, key: string, text: string, label = "한국어") {
  await thing(page, key).click();
  await panel(page).getByLabel(label, { exact: true }).first().fill(text);
  await saved(page);
  await panel(page).getByRole("button", { name: "완료" }).click();
}
async function publish(page: Page) {
  await page.getByRole("button", { name: "게시", exact: true }).click();
  await expect(page.getByText("게시했습니다. 이제 방문자에게 보입니다.").last()).toBeVisible();
}
/** What a signed-out visitor sees on the About page. */
async function visitorSees(visitor: Page, heading: string, picture: RegExp) {
  await visitor.goto("/about");
  await expect(visitor.getByRole("heading", { level: 1 })).toHaveText(heading);
  const img = visitor.locator("main").locator("xpath=preceding-sibling::section").locator("img");
  await expect(img).toHaveAttribute("src", picture);
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
}

test.describe.configure({ mode: "serial" });
let boss: Page, pastor: Page, visitor: Page;
const builtIn = /\/images\/hero-1\.jpg$/;
const uploaded = /\/storage\/v1\/object\/public\/site\/[\w-]+\.jpeg$/;

test("the pastor finds Edit site, which looks like the real site", async ({ browser }) => {
  boss = await account(browser, "boss", "superadmin");
  pastor = await account(browser, "pastor", "pastor");
  visitor = await open(browser);
  await pastor.goto("/admin");
  await pastor.getByRole("link", { name: "사이트 편집" }).click();
  await expect(site(pastor).getByRole("heading", { level: 1, name: "하나님의 사랑이 머무는 교회" })).toBeVisible();
  // As visitors see it: the sign-in link, not "my page".
  await expect(site(pastor).getByRole("navigation").getByRole("link", { name: "로그인" })).toBeVisible();
  await expect(pastor.getByRole("button", { name: "게시", exact: true })).toBeDisabled();
  const font = (p: ReturnType<typeof site>) => p.locator("h1").first().evaluate((e) => getComputedStyle(e).fontFamily);
  expect(await font(site(pastor))).toContain("Noto Serif KR");
  await shot(pastor, "editor-home-desk");
});

test("every visible word and picture on every page can be clicked and changed", async () => {
  test.setTimeout(120_000);
  await openEditor(pastor);
  for (const path of publicPages) {
    await goTo(pastor, path);
    if (path !== "/") await expect(thing(pastor, `${path.slice(1)}.title`)).toBeVisible();
    if (path === "/sermons") await expect(site(pastor).getByRole("heading", { name: "지난 설교" })).toBeVisible();
    const missed = await site(pastor).locator("body").evaluate((body) => {
      const found: string[] = [];
      const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement!;
        const word = n.textContent!.trim();
        if (!/[\p{L}]/u.test(word) || !el.checkVisibility() || el.closest("[data-edit], script, style, [data-sonner-toaster], next-route-announcer")) continue;
        // Church news, events and sermons are edited in their own admin screens; the rest is the editor's own note.
        if (el.closest("li") || word.startsWith("올린 내용이 있을 때만")) continue;
        found.push(word);
      }
      for (const img of body.querySelectorAll("img"))
        if (!img.hasAttribute("data-edit")) found.push(`picture ${img.src}`);
      return found;
    });
    expect(missed, path).toEqual([]);
    await expect(site(pastor).locator('[data-edit-key="church.phone"]').last()).toBeVisible();
  }
});

test("editing changes the draft only; visitors keep the live site", async () => {
  await openEditor(pastor);
  await goTo(pastor, "/about");
  await thing(pastor, "about.title").click();
  await panel(pastor).getByLabel("한국어", { exact: true }).fill("우리 교회 이야기");
  await expect(site(pastor).getByRole("heading", { level: 1 })).toHaveText("우리 교회 이야기");
  await saved(pastor);
  await shot(pastor, "editor-text-desk");
  // An emptied box keeps the words, so a heading can't disappear.
  await panel(pastor).getByLabel("English", { exact: true }).fill("");
  await expect(panel(pastor).getByText("비워 둘 수 없습니다.")).toBeVisible();
  await panel(pastor).getByRole("button", { name: "닫기" }).click();
  // Typing in the English box showed the page in English; the editor's own words stay Korean.
  await expect(site(pastor).getByRole("heading", { level: 1 })).toHaveText("About Us");
  await expect(site(pastor).getByRole("button", { name: "사진 바꾸기" })).toBeVisible();
  await pastor.getByRole("group", { name: "보는 언어" }).getByRole("button", { name: "한국어" }).click();

  await site(pastor).getByRole("button", { name: "사진 바꾸기" }).click();
  await panel(pastor).locator('input[type="file"]').setInputFiles(photo);
  await expect(thing(pastor, "about.banner")).toHaveAttribute("src", uploaded);
  await saved(pastor);
  await shot(pastor, "editor-picture-desk");
  await pastor.keyboard.press("Escape");
  await expect(panel(pastor)).toHaveCount(0);

  await visitorSees(visitor, "교회소개", builtIn);
  // It is still there after leaving and coming back.
  await openEditor(pastor);
  await goTo(pastor, "/about");
  await expect(site(pastor).getByRole("heading", { level: 1 })).toHaveText("우리 교회 이야기");
});

test("the other language keeps its text, marked as possibly out of date", async () => {
  await expect(thing(pastor, "about.title")).toHaveAttribute("data-stale", "true");
  await pastor.getByRole("group", { name: "보는 언어" }).getByRole("button", { name: "EN" }).click();
  await expect(site(pastor).getByRole("heading", { level: 1 })).toHaveText("About Us");
  await thing(pastor, "about.title").click();
  await expect(panel(pastor).getByText("영어는 아직 예전 글일 수 있습니다.")).toBeVisible();
  await panel(pastor).getByLabel("English", { exact: true }).fill("Our Church Story");
  await expect(panel(pastor).getByText("아직 예전 글일 수")).toHaveCount(0);
  await expect(thing(pastor, "about.title")).not.toHaveAttribute("data-stale");
  // Fixing a letter in the same sitting doesn't turn the warning around.
  await panel(pastor).getByLabel("English", { exact: true }).pressSequentially("!");
  await expect(panel(pastor).getByText("아직 예전 글일 수")).toHaveCount(0);
  await panel(pastor).getByLabel("English", { exact: true }).fill("Our Church Story");
  await saved(pastor);
  await panel(pastor).getByRole("button", { name: "완료" }).click();

  // Changing one language of another text and saying the other is fine.
  await change(pastor, "about.welcome", "We are glad you are here.", "English");
  await thing(pastor, "about.welcome").click();
  await expect(panel(pastor).getByText("한국어는 아직 예전 글일 수 있습니다.")).toBeVisible();
  await panel(pastor).getByRole("button", { name: "그대로 두기" }).click();
  await expect(panel(pastor).getByText("아직 예전 글일 수")).toHaveCount(0);
  await panel(pastor).getByRole("button", { name: "처음 글로 되돌리기" }).click();
  await expect(thing(pastor, "about.welcome")).toContainText("Welcome in the name of our Lord.");
  await saved(pastor);
  await panel(pastor).getByRole("button", { name: "완료" }).click();
});

test("preview shows the draft as visitors will see it, and its links work", async () => {
  await pastor.getByRole("button", { name: "미리보기" }).click();
  await expect(site(pastor).locator("[data-edit]")).toHaveCount(0);
  await expect(site(pastor).getByRole("heading", { level: 1 })).toHaveText("Our Church Story");
  await site(pastor).getByRole("button", { name: "한국어" }).click();
  await expect(site(pastor).getByRole("heading", { level: 1 })).toHaveText("우리 교회 이야기");
  await expect(pastor.getByRole("group", { name: "보는 언어" }).getByRole("button", { name: "한국어" })).toHaveAttribute("aria-pressed", "true");
  await shot(pastor, "editor-preview-desk");
  await site(pastor).getByRole("navigation").getByRole("link", { name: "처음 오신 분" }).click();
  await expect(pastor.getByLabel("페이지")).toHaveValue("/visit");
  // Nothing is sent, and the member area stays out of the frame.
  await site(pastor).getByLabel("이름").fill("미리보기");
  await site(pastor).getByLabel("전화 또는 이메일").fill("x@x.test");
  await site(pastor).getByRole("button", { name: "보내기" }).click();
  await expect(site(pastor).getByText("미리보기에서는 보내지 않습니다.")).toBeVisible();
  await site(pastor).getByRole("navigation").getByRole("link", { name: "로그인" }).click();
  await expect(site(pastor).getByText("미리보기에서는 열 수 없습니다.")).toBeVisible();
  await expect(pastor.getByLabel("페이지")).toHaveValue("/visit");
  await pastor.getByRole("button", { name: "편집", exact: true }).click();
});

test("publish makes it live without a deploy", async () => {
  await visitorSees(visitor, "교회소개", builtIn);
  await publish(pastor);
  await expect(pastor.getByRole("button", { name: "게시", exact: true })).toBeDisabled();
  await visitorSees(visitor, "우리 교회 이야기", uploaded);
  await visitor.getByRole("button", { name: "EN" }).first().click();
  await expect(visitor.getByRole("heading", { level: 1 })).toHaveText("Our Church Story");
  await visitor.getByRole("button", { name: "한국어" }).first().click();
  await shot(visitor, "published-about-desk");
});

test("header, footer, church info, logo and form labels; then throwing a draft away", async () => {
  await openEditor(pastor);
  // Clicking a menu item changes its words instead of leaving the page.
  await change(pastor, "nav.about", "교회 안내");
  await expect(pastor.getByLabel("페이지")).toHaveValue("/");
  await expect(site(pastor).getByRole("contentinfo").getByRole("link", { name: "교회 안내" })).toBeVisible();
  await change(pastor, "church.phone", "760-000-1111", "한국어 · English 공통");
  await expect(site(pastor).locator('a[href="tel:760-000-1111"]').first()).toBeVisible();
  await change(pastor, "church.address", "1 Main St, El Centro, CA", "한국어 · English 공통");
  await expect(site(pastor).locator('iframe[title="map"]')).toHaveAttribute("src", /q=1%20Main%20St/);
  await thing(pastor, "header.logo").click();
  await panel(pastor).locator('input[type="file"]').setInputFiles(photo);
  await expect(site(pastor).locator('[data-edit-key="header.logo"] img')).toHaveAttribute("src", uploaded);
  await panel(pastor).getByRole("button", { name: "처음 사진으로 되돌리기" }).click();
  await expect(site(pastor).locator('[data-edit-key="header.logo"] svg')).toBeVisible();
  await panel(pastor).getByRole("button", { name: "완료" }).click();

  await goTo(pastor, "/visit");
  await thing(pastor, "visit.form.send").click();
  await panel(pastor).getByLabel("한국어", { exact: true }).first().fill("전송");
  await expect(panel(pastor).getByText("보낸 뒤에 보이는 글")).toBeVisible();
  await expect(site(pastor).getByRole("button", { name: "전송" })).toBeVisible();
  await saved(pastor);
  await panel(pastor).getByRole("button", { name: "완료" }).click();

  pastor.once("dialog", (d) => d.accept());
  await pastor.getByRole("button", { name: "변경 버리기" }).click();
  await expect(pastor.getByText("변경을 버렸습니다.")).toBeVisible();
  await expect(site(pastor).getByRole("button", { name: "보내기" })).toBeVisible();
  await expect(site(pastor).getByRole("navigation").getByRole("link", { name: "교회소개" })).toBeVisible();
  await expect(pastor.getByRole("button", { name: "게시", exact: true })).toBeDisabled();
});

test("home slides are changed in the editor and wait for Publish", async () => {
  await openEditor(pastor);
  await pastor.getByRole("button", { name: "메인 슬라이드" }).click();
  await pastor.getByRole("dialog").locator('input[type="file"]').setInputFiles(photo);
  await expect(pastor.getByText("업로드 완료")).toBeVisible();
  await expect(pastor.getByRole("dialog").getByRole("listitem")).toHaveCount(1);
  await shot(pastor, "slides-sheet-desk");
  await pastor.keyboard.press("Escape");
  const heading = site(pastor).getByRole("heading", { level: 1 });
  await heading.locator("[data-edit]").click();
  await panel(pastor).getByLabel("한국어", { exact: true }).fill("새 슬라이드 제목");
  await saved(pastor);
  await panel(pastor).getByRole("button", { name: "완료" }).click();
  await visitor.goto("/");
  await visitor.waitForLoadState("networkidle");
  await expect(visitor.getByText("새 슬라이드 제목")).toHaveCount(0);
  await publish(pastor);
  await visitor.reload();
  await expect(visitor.getByRole("heading", { level: 1, name: "새 슬라이드 제목" })).toBeVisible();
  await pastor.getByRole("button", { name: "메인 슬라이드" }).click();
  await expect(pastor.getByRole("dialog").getByText("새 슬라이드 제목")).toBeVisible();
  pastor.once("dialog", (d) => d.accept());
  await pastor.getByRole("dialog").getByRole("button", { name: "삭제" }).click();
  await expect(pastor.getByRole("dialog").getByRole("listitem")).toHaveCount(0);
  // The editor's own page shows the change.
  await expect(site(pastor).getByRole("heading", { level: 1, name: "새 슬라이드 제목" })).toHaveCount(0);
});

test("a super admin restores an earlier version, then publishes it", async () => {
  await openEditor(boss);
  const history = boss.getByRole("dialog");
  await boss.getByRole("button", { name: "게시 기록" }).click();
  const rows = history.getByRole("listitem");
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toContainText("pastor");
  await expect(rows.first()).toContainText("지금 게시 중");
  await shot(boss, "editor-history-desk");
  await rows.filter({ hasText: "처음 홈페이지" }).getByRole("button", { name: "불러오기" }).click();
  await expect(boss.getByText("불러왔습니다.")).toBeVisible();
  await goTo(boss, "/about");
  await expect(site(boss).getByRole("heading", { level: 1 })).toHaveText("교회소개");
  // Nothing goes live by surprise.
  await visitorSees(visitor, "우리 교회 이야기", uploaded);
  await publish(boss);
  await visitorSees(visitor, "교회소개", builtIn);

  // And the version with the new heading and picture comes back, picture included.
  await boss.getByRole("button", { name: "게시 기록" }).click();
  await expect(rows).toHaveCount(4);
  await rows.nth(2).getByRole("button", { name: "불러오기" }).click();
  await expect(site(boss).getByRole("heading", { level: 1 })).toHaveText("우리 교회 이야기");
  await publish(boss);
  await visitorSees(visitor, "우리 교회 이야기", uploaded);
});

test("on a phone", async ({ browser }) => {
  const p = await account(browser, "phone", "pastor", phone);
  await openEditor(p);
  await shot(p, "editor-home-phone");
  await goTo(p, "/about");
  await thing(p, "about.welcome").click();
  await expect(panel(p)).toBeVisible();
  // The sheet takes the bottom of the screen and what is being changed stays in view above it.
  await expect(thing(p, "about.welcome")).toBeInViewport();
  const sheet = (await panel(p).boundingBox())!;
  const frame = (await p.locator("iframe").boundingBox())!;
  expect(frame.y + frame.height).toBeLessThanOrEqual(sheet.y + 1);
  await shot(p, "editor-text-phone");
  await panel(p).getByRole("button", { name: "완료" }).click();
  await site(p).getByRole("button", { name: "Menu" }).click();
  await thing(p, "nav.visit").click();
  await expect(panel(p).getByLabel("한국어", { exact: true })).toHaveValue("처음 오신 분");
  await panel(p).getByRole("button", { name: "닫기" }).click();
  await p.getByRole("button", { name: "게시 기록" }).click();
  await shot(p, "editor-history-phone");
});

test("admins, members and visitors can't open the editor or change the site", async ({ browser }) => {
  const admin = await account(browser, "admin", "admin");
  const member = await account(browser, "member", "member");
  await admin.goto("/admin");
  await expect(admin.getByRole("heading", { name: "홈" })).toBeVisible();
  for (const name of ["사이트 편집", "메인 슬라이드"]) await expect(admin.getByRole("link", { name })).toHaveCount(0);
  await admin.goto("/admin/edit");
  await expect(admin.getByText("사이트 편집은 목사님과 최고 관리자만 할 수 있습니다.")).toBeVisible();
  await expect(admin.locator("iframe")).toHaveCount(0);
  await shot(admin, "editor-refused-desk");
  // The old slides address leads to the editor, which refuses them too.
  await admin.goto("/admin/slides");
  await expect(admin.getByText("사이트 편집은 목사님과 최고 관리자만 할 수 있습니다.")).toBeVisible();
  await member.goto("/admin/edit");
  await expect(member.getByText("관리자 권한이 없습니다")).toBeVisible();
  await visitor.goto("/admin/edit");
  await expect(visitor.getByRole("heading", { name: "로그인" })).toBeVisible();

  // Straight to the database, with their own sign-in. (Storage rules: supabase/tests.)
  const token = (p: Page) =>
    p.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => k.endsWith("-auth-token"));
      return key ? (JSON.parse(localStorage.getItem(key)!).access_token as string) : null;
    });
  const live = async () => (await visitor.request.post(`${API}/rest/v1/rpc/site_content`, { data: {} })).json();
  const before = await live();
  for (const p of [admin, member, visitor]) {
    const jwt = await token(p);
    const headers: Record<string, string> = jwt ? { authorization: `Bearer ${jwt}` } : {};
    for (const [fn, data] of [
      ["save_site_draft", { p_key: "about.title", p_value: { ko: "해킹" } }],
      ["publish_site", {}],
      ["reset_site_draft", {}],
    ] as const) {
      const res = await p.request.post(`${API}/rest/v1/rpc/${fn}`, { headers, data });
      expect([401, 403], fn).toContain(res.status());
    }
    const slide = await p.request.post(`${API}/rest/v1/hero_slides`, { headers, data: { image_url: "https://x.test/a.jpg" } });
    expect([401, 403]).toContain(slide.status());
  }
  expect(await live()).toEqual(before);
});

test("no page threw an error", () => {
  expect(errors).toEqual([]);
});
