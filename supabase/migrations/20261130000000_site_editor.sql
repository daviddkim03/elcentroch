-- Site editor: the words and pictures of the public pages, with a draft and published versions.
-- Content is a set of changes on top of the defaults in the code (src/lib/content.ts):
--   {"home.intro.title": {"ko": "...", "en": "...", "stale": "en"}, "about.banner": {"url": "https://..."}}
-- Only super admins and pastors may change it, or upload site and slide pictures.
begin;

create function private.is_editor() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members
    where user_id = auth.uid() and status = 'active' and role in ('superadmin', 'pastor'))
$$;
revoke execute on function private.is_editor() from public, anon, authenticated;
grant execute on function private.is_editor() to authenticated;

-- One row: what the editor is working on.
create table public.site_draft (
  id boolean primary key default true check (id),
  content jsonb not null default '{}'
);
-- Every publish, kept for good. The newest one is the live site.
create table public.site_versions (
  id int generated always as identity primary key,
  content jsonb not null,
  published_at timestamptz not null default now(),
  published_by text
);
insert into public.site_draft default values;
-- The site as it was built, so it can always be brought back.
insert into public.site_versions (content) values ('{}');

-- Read-only for editors; every change goes through the functions below.
do $$ declare t text; begin
  foreach t in array array['site_draft', 'site_versions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy editors on public.%I for select to authenticated using (private.is_editor())', t);
  end loop;
end $$;

-- What visitors see.
create function public.site_content() returns jsonb
language sql stable security definer set search_path = '' as $$
  select content from public.site_versions order by id desc limit 1
$$;

create function private.require_editor() returns void
language plpgsql set search_path = '' as $$
begin
  if not private.is_editor() then raise exception 'not allowed' using errcode = '42501'; end if;
end $$;
revoke execute on function private.require_editor() from public, anon, authenticated;

-- Saves one text or picture; null puts it back to the built-in one. One key at a time,
-- so two people editing different things don't overwrite each other.
create function public.save_site_draft(p_key text, p_value jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_editor();
  if p_key is null or p_key !~ '^[a-z0-9._-]{1,80}$' then
    raise exception 'bad key' using errcode = '23514';
  end if;
  if p_value is null or jsonb_typeof(p_value) = 'null' then
    update public.site_draft set content = content - p_key where id;
    return;
  end if;
  if jsonb_typeof(p_value) <> 'object' then raise exception 'bad value' using errcode = '23514'; end if;
  if p_value = '{}'
     or exists (select 1 from jsonb_each(p_value) e
        where e.key not in ('ko', 'en', 'all', 'url', 'stale')
          or jsonb_typeof(e.value) <> 'string' or length(e.value #>> '{}') > 5000)
     or p_value ->> 'url' !~ '^https?://'
     or p_value ->> 'stale' not in ('ko', 'en') then
    raise exception 'bad value' using errcode = '23514';
  end if;
  update public.site_draft set content = content || jsonb_build_object(p_key, p_value) where id;
  if (select pg_column_size(content) from public.site_draft) > 1000000 then
    raise exception 'too much content' using errcode = '23514';
  end if;
end $$;

-- Makes the draft live, as a new version. Does nothing when there is nothing new.
create function public.publish_site() returns void
language plpgsql security definer set search_path = '' as $$
declare d jsonb;
begin
  perform private.require_editor();
  select content into d from public.site_draft where id for update;
  if d is distinct from public.site_content() then
    insert into public.site_versions (content, published_by)
    values (d, private.name_of(private.my_id()));
  end if;
end $$;

-- Throws the draft away (back to live), or loads an earlier version to review and publish.
create function public.reset_site_draft(p_version int default null) returns void
language plpgsql security definer set search_path = '' as $$
declare c jsonb;
begin
  perform private.require_editor();
  if p_version is null then c := public.site_content();
  else select content into c from public.site_versions where id = p_version;
  end if;
  if c is null then raise exception 'no such version' using errcode = 'P0002'; end if;
  update public.site_draft set content = c where id;
end $$;

do $$ declare f text; begin
  foreach f in array array['site_content()', 'save_site_draft(text,jsonb)', 'publish_site()', 'reset_site_draft(int)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
grant execute on function public.site_content() to anon;

-- Uploaded site pictures. No update or delete policy: an earlier version may need any of them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site', 'site', true, 10485760, array['image/jpeg', 'image/png', 'image/webp']);
create policy "site: editors read" on storage.objects for select to authenticated
  using (bucket_id = 'site' and private.is_editor());
create policy "site: editors add" on storage.objects for insert to authenticated
  with check (bucket_id = 'site' and private.is_editor());

-- Home slides are part of the site too: admins can no longer change them, and their
-- pictures are kept for the same reason.
drop policy "hero: staff" on storage.objects;
create policy "hero: editors read" on storage.objects for select to authenticated
  using (bucket_id = 'hero' and private.is_editor());
create policy "hero: editors add" on storage.objects for insert to authenticated
  with check (bucket_id = 'hero' and private.is_editor());
drop policy staff on public.hero_slides;
create policy editors on public.hero_slides for all to authenticated
  using (private.is_editor()) with check (private.is_editor());

notify pgrst, 'reload schema';
commit;
