// Security rules, exercised as each kind of user on an in-process Postgres.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { after, before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
const uid = (n) => `00000000-0000-0000-0000-00000000000${n}`;
const U = { boss: uid(1), admin: uid(2), ann: uid(3), ben: uid(4), pending: uid(5), stranger: uid(6), pastor: uid(7) };
const id = {};

// Run SQL the way an API request does: as the role, with the user's id, and
// with session_user = authenticator.
async function as(who, sql, params = []) {
  await db.exec(`reset role; set session authorization postgres; set session authorization authenticator;
    set role ${who === "anon" ? "anon" : "authenticated"};
    select set_config('test.uid', '${U[who] ?? ""}', false)`);
  try {
    return (await db.query(sql, params)).rows;
  } finally {
    await db.exec("reset role; set session authorization postgres; select set_config('test.uid', '', false)");
  }
}
const root = async (sql, params) => (await db.query(sql, params)).rows;
const denied = (p) => assert.rejects(p, (e) => ["42501", "23514", "P0002"].includes(e.code) || assert.fail(e.message));

before(async () => {
  await db.exec(`
    create role anon; create role authenticated;
    create role authenticator noinherit login; grant anon, authenticated to authenticator;
    create schema auth; grant usage on schema auth to anon, authenticated;
    create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    -- Supabase's defaults, which the migration has to undo.
    grant usage on schema public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;
    create schema storage; create table storage.buckets (id text primary key, name text, public bool, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text);
    alter table storage.objects enable row level security;
    grant usage on schema storage to anon, authenticated;
    grant all on storage.objects to anon, authenticated;
  `);
  const dir = new URL("../migrations/", import.meta.url);
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(new URL(f, dir), "utf8"));
  for (const [n, u] of Object.entries(U))
    await root("insert into auth.users values ($1, $2, now())", [u, `${n}@x.test`]);
  await root("select private.make_superadmin('boss@x.test', '목사')");
  for (const n of ["admin", "pastor", "ann", "ben", "pending"])
    await as(n, "select apply_for_membership($1, '', '', '')", [n]);
  for (const m of await root("select id, name_ko from members")) id[m.name_ko === "목사" ? "boss" : m.name_ko] = m.id;
  for (const n of ["admin", "pastor", "ann", "ben"]) await as("boss", "select approve_member($1)", [id[n]]);
  for (const r of ["admin", "pastor"]) await as("boss", `update members set role='${r}' where id=$1`, [id[r]]);
  id.g = (await as("boss", "insert into groups(name_ko, leader_id) values ('1구역', $1) returning id", [id.ann]))[0].id;
  await as("boss", "update members set group_id=$1 where id=$2", [id.g, id.ann]);
});
after(() => db.close());

test("anonymous visitors reach public content only", async () => {
  await as("boss", "insert into announcements(title_ko, is_public) values ('공개', true), ('비공개', false)");
  assert.equal((await as("anon", "select * from announcements")).length, 1);
  for (const t of ["members", "households", "groups", "prayers", "children", "giving", "care_notes", "visits", "access_log", "attendance", "serving_slots", "event_rsvps", "child_checkins", "group_posts", "prayer_supports"])
    await denied(as("anon", `select * from ${t}`));
  await denied(as("anon", "select * from directory()"));
  await denied(as("anon", "insert into announcements(title_ko) values ('x')"));
});

test("pending and unregistered accounts see nothing but themselves", async () => {
  assert.equal((await as("pending", "select * from members")).length, 1);
  assert.equal((await as("stranger", "select * from members")).length, 0);
  for (const n of ["pending", "stranger"]) {
    assert.equal((await as(n, "select * from announcements")).length, 1);
    for (const t of ["prayers", "groups", "serving_slots", "giving", "children", "access_log", "storage.objects"])
      assert.equal((await as(n, `select * from ${t}`)).length, 0, t);
    assert.equal((await as(n, "select * from directory()")).length, 0);
    await denied(as(n, "insert into prayers(body) values ('x')"));
  }
  await as("pending", "update members set status='active', role='superadmin'");
  assert.deepEqual(await root("select status, role from members where name_ko='pending'"), [{ status: "pending", role: "member" }]);
  await denied(as("stranger", `insert into members(user_id, name_ko, status, role) values ('${U.stranger}', 'x', 'active', 'superadmin')`));
});

test("only a super admin approves or assigns roles", async () => {
  for (const n of ["admin", "ann", "pending"]) await denied(as(n, "select approve_member($1)", [id.pending]));
  await denied(as("admin", "update members set status='active' where id=$1", [id.pending]));
  await denied(as("admin", "update members set role='pastor' where id=$1", [id.admin]));
  await denied(as("admin", "update members set phone='1' where id=$1", [id.boss]));
  await denied(as("admin", "insert into members(name_ko, role, status) values ('x', 'pastor', 'active')"));
  await denied(as("boss", "update members set user_id=$1 where id=$2", [U.stranger, id.admin]));
});

test("a regular pastor is staff, not a super admin", async () => {
  assert.ok((await as("pastor", "select * from members")).length > 1);
  for (const n of ["pastor", "admin"]) {
    await denied(as(n, "select approve_member($1)", [id.pending]));
    for (const r of ["superadmin", "member"]) {
      await denied(as(n, `update members set role='${r}' where id=$1`, [id.boss]));
      await denied(as(n, `update members set role='${r}' where id=$1`, [id[n === "pastor" ? "admin" : "pastor"]]));
    }
    await denied(as(n, "update members set role='superadmin' where id=$1", [id[n]]));
    await denied(as(n, "update members set status='inactive' where id=$1", [id.boss]));
    await denied(as(n, "select * from read_care_notes($1)", [id.ann]));
    assert.equal((await as(n, "select * from care_reminders()")).length, 0);
    assert.equal((await as(n, "select * from access_log")).length, 0);
    await as(n, "delete from members where id=$1", [id.pending]);
  }
  assert.equal((await root("select * from members where id=$1", [id.pending])).length, 1);
});

test("super admins can hand over: promote another, then step down", async () => {
  await as("boss", "update members set role='superadmin' where id=$1", [id.pastor]);
  await as("pastor", "update members set role='pastor' where id=$1", [id.boss]);
  await denied(as("boss", "update members set role='superadmin' where id=$1", [id.boss]));
  await as("pastor", "update members set role='superadmin' where id=$1", [id.boss]);
  await as("boss", "update members set role='pastor' where id=$1", [id.pastor]);
  assert.deepEqual(await root("select name_ko from members where role='superadmin'"), [{ name_ko: "목사" }]);
});

test("the last super admin can't be demoted or deleted", async () => {
  await denied(as("boss", "update members set role='member' where id=$1", [id.boss]));
  await as("boss", "delete from members where id=$1", [id.boss]);
  assert.equal((await root("select * from members where role='superadmin'")).length, 1);
});

test("members edit their contact details but not church fields or others", async () => {
  await as("ann", "update members set phone='555', directory_listed=true where id=$1", [id.ann]);
  for (const set of ["role='admin'", "status='inactive'", "church_title='장로'", "group_id=null", "household_id=gen_random_uuid()"])
    await denied(as("ann", `update members set ${set} where user_id='${U.ann}'`));
  await as("ann", "update members set phone='666' where id=$1", [id.ben]);
  assert.equal((await root("select phone from members where id=$1", [id.ben]))[0].phone, null);
  assert.equal((await as("ann", "select * from members")).length, 1);
});

test("directory shows only what each member turned on", async () => {
  const d = await as("ben", "select * from directory()");
  assert.deepEqual(d.map((r) => [r.name_ko, r.phone]), [["ann", null]]);
  await as("ann", "update members set directory_phone=true where id=$1", [id.ann]);
  assert.equal((await as("ben", "select * from directory()"))[0].phone, "555");
});

test("an approved request can be linked to an existing record, once", async () => {
  await as("stranger", "select apply_for_membership('새이름','','777','')");
  const r = (await root("select id from members where user_id=$1", [U.stranger]))[0].id;
  const rec = (await as("admin", "insert into members(name_ko, status) values ('기존', 'active') returning id"))[0].id;
  await assert.rejects(as("boss", "select approve_member($1,$2)", [r, id.ann]));
  await as("boss", "select approve_member($1,$2)", [r, rec]);
  assert.deepEqual(await root("select id, name_ko, phone from members where user_id=$1", [U.stranger]), [{ id: rec, name_ko: "기존", phone: "777" }]);
  await root("delete from members where id=$1", [rec]);
});

test("prayer visibility and authorship", async () => {
  await as("ann", "insert into prayers(body, visibility, author_id) values ('p','pastor',$1),('g','group',$1),('c','church',$1)", [id.ben]);
  const see = async (n) => (await as(n, "select body from prayers order by body")).map((r) => r.body).join("");
  assert.equal(await see("ann"), "cgp");
  assert.equal(await see("ben"), "c");
  assert.equal(await see("admin"), "c");
  assert.equal(await see("boss"), "cgp");
  assert.equal((await root("select distinct author_name from prayers"))[0].author_name, "ann");
  await denied(as("ben", "insert into prayers(body, visibility) values ('x','group')"));
  const hidden = (await root("select id from prayers where body='p'"))[0].id;
  await denied(as("ben", "insert into prayer_supports values ($1,$2)", [hidden, id.ben]));
});

test("group posts stay in the group", async () => {
  await as("ann", "insert into group_posts(group_id, body) values ($1,'hi')", [id.g]);
  assert.equal((await as("ben", "select * from group_posts")).length, 0);
  assert.equal((await as("ben", "select * from group_roster($1)", [id.g])).length, 0);
  await denied(as("ben", "insert into group_posts(group_id, body) values ($1,'x')", [id.g]));
});

test("care notes: super admin only, through logged functions", async () => {
  await as("boss", "select add_care_note($1,'visit','secret',current_date)", [id.ann]);
  for (const n of ["boss", "pastor", "admin", "ann"]) await denied(as(n, "select * from care_notes"));
  for (const n of ["admin", "ann"]) {
    await denied(as(n, "select * from read_care_notes($1)", [id.ann]));
    assert.equal((await as(n, "select * from care_reminders()")).length, 0);
  }
  assert.equal((await as("boss", "select * from read_care_notes($1)", [id.ann]))[0].body, "secret");
  const log = (await as("boss", "select action from access_log")).map((r) => r.action);
  assert.ok(log.includes("care.add") && log.includes("care.read"));
  assert.equal((await as("admin", "select * from access_log")).length, 0);
  await denied(as("boss", "delete from access_log"));
});

test("giving: own records only; staff use the logged report", async () => {
  await as("admin", "insert into giving(member_id, given_on, amount) values ($1,'2026-01-04',50),($2,'2026-01-04',70)", [id.ann, id.ben]);
  assert.deepEqual((await as("ann", "select amount::int a from giving")).map((r) => r.a), [50]);
  await denied(as("ann", "insert into giving(member_id, given_on, amount) values ($1,'2026-01-04',5)", [id.ann]));
  await denied(as("ann", "select * from giving_report(2026)"));
  assert.equal((await as("admin", "select * from giving_report(2026)")).length, 2);
  assert.ok((await as("boss", "select * from access_log where action='giving.read'")).length);
});

test("children: guardians and their household; pickup needs the code", async () => {
  const c = (await as("ann", "insert into children(guardian_id, name) values ($1,'아이') returning id", [id.ann]))[0].id;
  for (const n of ["ben", "admin", "boss", "pastor"]) assert.equal((await as(n, "select * from children")).length, 0);
  await denied(as("ben", "insert into children(guardian_id, name) values ($1,'x')", [id.ann]));
  await denied(as("ben", "select * from checkin_roster(current_date)"));
  const code = (await as("admin", "select child_check_in($1,current_date) c", [c]))[0].c;
  assert.equal((await as("ann", "select code from child_checkins"))[0].code, code);
  assert.equal((await as("ben", "select code from child_checkins")).length, 0);
  await denied(as("admin", "select child_check_out($1,current_date,'ZZZZ','x')", [c]));
  await denied(as("ben", "select child_check_out($1,current_date,$2,'x')", [c, code]));
  await as("admin", "select child_check_out($1,current_date,$2,'엄마')", [c, code]);
  const h = (await as("admin", "insert into households(name) values ('h') returning id"))[0].id;
  await as("admin", "update members set household_id=$1 where id in ($2,$3)", [h, id.ann, id.ben]);
  assert.equal((await as("ben", "select * from children")).length, 1);
});

test("rsvp capacity and serving swaps", async () => {
  const e = (await as("admin", "insert into events(title_ko, starts_at, rsvp, capacity) values ('e', now()+interval '1 day', true, 3) returning id"))[0].id;
  await as("ann", "insert into event_rsvps(event_id, member_id, people) values ($1,$2,2)", [e, id.ann]);
  await denied(as("ben", "insert into event_rsvps(event_id, member_id, people) values ($1,$2,2)", [e, id.ben]));
  await denied(as("ben", "insert into event_rsvps(event_id, member_id) values ($1,$2)", [e, id.ann]));
  assert.equal((await as("ben", "select * from event_rsvps")).length, 0);
  assert.equal(Number((await as("ben", "select * from event_counts()"))[0].people), 2);
  const s = (await as("admin", "insert into serving_slots(team, serve_on, member_id) values ('주방', current_date, $1) returning id", [id.ann]))[0].id;
  await denied(as("ben", "select serve_respond($1,'take')", [s]));
  await as("ann", "select serve_respond($1,'swap')", [s]);
  await as("ben", "select serve_respond($1,'take')", [s]);
  assert.equal((await root("select member_name from serving_slots where id=$1", [s]))[0].member_name, "ben");
});

test("absentees: missed the last three services", async () => {
  for (const [d, who] of [["2026-01-04", "ann"], ["2026-01-11", "ben"], ["2026-01-18", "ben"], ["2026-01-25", "ben"]])
    await as("admin", "insert into attendance values ($1,$2)", [d, id[who]]);
  assert.deepEqual((await as("admin", "select name from absentees()")).map((r) => r.name), ["ann"]);
  assert.equal((await as("ben", "select * from absentees()")).length, 0);
});

test("home slides and files: public sees slides, only editors change them", async () => {
  await as("pastor", "insert into hero_slides(image_url) values ('x')");
  assert.equal((await as("anon", "select * from hero_slides")).length, 1);
  await denied(as("anon", "insert into hero_slides(image_url) values ('x')"));
  for (const n of ["admin", "ann", "pending"]) {
    await denied(as(n, "insert into hero_slides(image_url) values ('x')"));
    await as(n, "update hero_slides set image_url='y'");
    await as(n, "delete from hero_slides");
    for (const b of n === "admin" ? ["hero"] : ["hero", "church-files"]) await denied(as(n, "insert into storage.objects(bucket_id, name) values ($1,'x')", [b]));
  }
  assert.deepEqual(await root("select image_url from hero_slides"), [{ image_url: "x" }]);
  await as("admin", "insert into storage.objects(bucket_id, name) values ('church-files','x')");
  assert.equal((await as("ann", "select * from storage.objects")).length, 1);
  assert.equal((await as("pending", "select * from storage.objects")).length, 0);
});

const live = async (who = "anon") => (await as(who, "select site_content() c"))[0].c;
const draft = async () => (await root("select content from site_draft"))[0].content;
const save = (who, key, value) => as(who, "select save_site_draft($1, $2)", [key, value && JSON.stringify(value)]);

test("site editor: draft stays private until published; versions can be restored", async () => {
  assert.deepEqual(await live(), {});
  await save("pastor", "home.intro.title", { ko: "새 제목", stale: "en" });
  await save("boss", "about.banner", { url: "https://x.test/a.jpg" });
  assert.deepEqual(await live(), {});
  assert.equal((await as("pastor", "select content from site_draft"))[0].content["home.intro.title"].ko, "새 제목");
  await as("pastor", "select publish_site()");
  await as("pastor", "select publish_site()"); // nothing new: no second version
  assert.equal((await live())["home.intro.title"].ko, "새 제목");
  const versions = await as("boss", "select id, published_by from site_versions order by id");
  assert.deepEqual(versions.map((v) => v.published_by), [null, "pastor"]);

  await save("boss", "about.banner", null);
  assert.deepEqual(Object.keys(await draft()), ["home.intro.title"]);
  await as("boss", "select reset_site_draft()"); // discard
  assert.deepEqual(await draft(), await live());

  await as("boss", "select reset_site_draft($1)", [versions[0].id]); // restore the first
  assert.deepEqual(await draft(), {});
  assert.notDeepEqual(await live(), {}, "restoring alone changes nothing visitors see");
  await as("boss", "select publish_site()");
  assert.deepEqual(await live(), {});
  await as("pastor", "select reset_site_draft($1)", [versions[1].id]);
  await as("pastor", "select publish_site()");
  assert.equal((await live())["about.banner"].url, "https://x.test/a.jpg");
  await denied(as("boss", "select reset_site_draft(999)"));
});

test("site editor: bad values are refused", async () => {
  for (const [key, value] of [
    ["Bad Key", { ko: "x" }],
    ["a", {}],
    ["a", ["x"]],
    ["a", { html: "x" }],
    ["a", { ko: 1 }],
    ["a", { ko: "x".repeat(5001) }],
    ["a", { url: "javascript:alert(1)" }],
    ["a", { ko: "x", stale: "fr" }],
  ])
    await denied(save("boss", key, value));
});

test("site editor: admins, members and visitors can't change or peek at it", async () => {
  const before = { draft: await draft(), live: await live(), versions: (await root("select * from site_versions")).length };
  await save("boss", "secret.draft", { ko: "x" });
  for (const n of ["admin", "ann", "pending", "stranger", "anon"]) {
    await denied(save(n, "home.intro.title", { ko: "해킹" }));
    await denied(save(n, "about.banner", null));
    await denied(as(n, "select publish_site()"));
    await denied(as(n, "select reset_site_draft()"));
    for (const t of ["site_draft", "site_versions"]) {
      if (n === "anon") await denied(as(n, `select * from ${t}`));
      else assert.equal((await as(n, `select * from ${t}`)).length, 0, `${n} ${t}`);
    }
    await denied(as(n, "insert into site_versions(content) values ('{}')"));
    await denied(as(n, `update site_draft set content='{}'`));
    await denied(as(n, "delete from site_versions"));
    for (const b of ["site", "hero"]) await denied(as(n, "insert into storage.objects(bucket_id, name) values ($1,'x')", [b]));
    assert.deepEqual(await live(n), before.live);
  }
  // Even editors only go through the functions.
  await denied(as("boss", "insert into site_versions(content) values ('{}')"));
  await denied(as("boss", `update site_draft set content='{}'`));
  assert.equal((await root("select * from site_versions")).length, before.versions);
  await save("boss", "secret.draft", null);
  assert.deepEqual(await draft(), before.draft);
});

test("site editor: uploaded pictures are never changed or removed", async () => {
  for (const b of ["site", "hero"]) {
    await as("pastor", "insert into storage.objects(bucket_id, name) values ($1,'kept')", [b]);
    for (const n of ["boss", "pastor", "admin"]) {
      await as(n, "delete from storage.objects where bucket_id=$1", [b]);
      await as(n, "update storage.objects set name='gone' where bucket_id=$1", [b]);
    }
    // Nor can an admin move one of their own files in.
    await denied(as("admin", "update storage.objects set bucket_id=$1 where bucket_id='church-files'", [b]));
    assert.ok((await root("select * from storage.objects where bucket_id=$1 and name='kept'", [b])).length);
    assert.equal((await root("select * from storage.objects where bucket_id=$1 and name='gone'", [b])).length, 0);
  }
});

test("visit form: anyone can send, staff read, floods stop", async () => {
  for (let i = 0; i < 30; i++) await as("anon", "select submit_visit('v','760-000','')");
  await assert.rejects(as("anon", "select submit_visit('v','760-000','')"), /too many/);
  assert.equal((await as("admin", "select * from visits")).length, 30);
  assert.equal((await as("ann", "select * from visits")).length, 0);
});

test("internal functions can't be called by anyone signed in", async () => {
  await denied(as("ann", "select private.make_superadmin('ann@x.test','x')"));
  await denied(as("boss", "select private.log('x','y')"));
});

test("deactivated members lose access", async () => {
  await as("boss", "update members set status='inactive' where id=$1", [id.ben]);
  assert.equal((await as("ben", "select * from prayers")).length, 0);
  assert.equal((await as("ben", "select * from children")).length, 0);
  assert.equal((await as("ben", "select * from giving")).length, 0);
});
