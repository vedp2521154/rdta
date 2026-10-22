-- RDTA database foundation (architecture v1.1). No client writes or editorial RPCs.
begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated, service_role;
grant usage on schema private to postgres;

create table private.content_entities (
  id uuid primary key default gen_random_uuid(),
  content_kind text not null check (content_kind in (
    'locality', 'club', 'event', 'notice', 'achievement', 'media_asset', 'site_content'
  )),
  current_public_version integer not null default 0 check (current_public_version >= 0),
  fact_owner text check (fact_owner is null or length(btrim(fact_owner)) between 1 and 160),
  verification_state text not null default 'unverified'
    check (verification_state in ('unverified', 'pending', 'verified', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table private.staff_accounts (
  auth_user_id uuid primary key references auth.users(id) on delete restrict,
  display_name text not null check (length(btrim(display_name)) between 1 and 120),
  role text not null check (role in ('admin', 'editor')),
  is_active boolean not null default true,
  provisioned_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((is_active and revoked_at is null) or (not is_active and revoked_at is not null))
);

create function private.revision_payload_is_valid(p_kind text, p_schema_version smallint, p_payload jsonb)
returns boolean language plpgsql immutable security invoker set search_path = '' as $$
declare allowed_keys text[];
begin
  if jsonb_typeof(p_payload) <> 'object'
    or p_payload ->> 'kind' is distinct from p_kind
    or p_payload ->> 'schema_version' is distinct from p_schema_version::text then
    return false;
  end if;
  allowed_keys := case p_kind
    when 'locality' then array['kind','schema_version','label','slug','enabled']
    when 'club' then array['kind','schema_version','name','slug','locality_id','address','phone_e164','whatsapp_e164','email_public','directions_url','description','joining_instructions','schedule','eligibility_text','coach_summary','cover_media_id','club_state','last_verified_on']
    when 'event' then array['kind','schema_version','title','slug','summary','body','event_type','date_mode','starts_at','ends_at','start_on','end_on','timezone','venue','address','directions_url','eligibility_text','public_contact','event_state','status_note','registration_enabled','registration_url','registration_instructions','registration_deadline_at','cover_media_id']
    when 'notice' then array['kind','schema_version','title','slug','category','body','issued_on','response_deadline_at','visibility_expires_at']
    when 'achievement' then array['kind','schema_version','title','slug','subject_type','approved_subject_name','event_name','date_precision','event_date','event_year','venue','category','result','description','media_id']
    when 'media_asset' then array['kind','schema_version','title','slug','caption','alt_text','is_decorative','category','image_date','available_variants']
    when 'site_content' then array['kind','schema_version','content']
    else array[]::text[]
  end;
  return not exists (
    select 1 from pg_catalog.jsonb_object_keys(p_payload) as keys(key)
    where not (keys.key = any (allowed_keys))
  );
end;
$$;

create table private.content_revisions (
  id uuid primary key default gen_random_uuid(),
  entity_id uuid not null references private.content_entities(id) on delete restrict,
  content_kind text not null check (content_kind in (
    'locality', 'club', 'event', 'notice', 'achievement', 'media_asset', 'site_content'
  )),
  schema_version smallint not null default 1 check (schema_version > 0),
  payload jsonb not null check (
    octet_length(payload::text) <= 32768 and
    private.revision_payload_is_valid(content_kind, schema_version, payload)
  ),
  base_public_version integer not null default 0 check (base_public_version >= 0),
  revision_number integer not null check (revision_number > 0),
  revision_state text not null default 'draft'
    check (revision_state in ('draft', 'submitted', 'published', 'rejected', 'superseded')),
  author_id uuid references auth.users(id) on delete restrict,
  decision_actor_id uuid references auth.users(id) on delete restrict,
  rejection_reason text check (rejection_reason is null or length(rejection_reason) <= 1000),
  created_at timestamptz not null default now(),
  submitted_at timestamptz,
  decided_at timestamptz,
  unique (entity_id, revision_number),
  check ((revision_state = 'submitted' and submitted_at is not null)
      or (revision_state <> 'submitted')),
  check ((revision_state in ('published', 'rejected', 'superseded') and decided_at is not null)
      or (revision_state not in ('published', 'rejected', 'superseded')))
);

create function private.check_revision_kind() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare registered_kind text;
begin
  select content_kind into registered_kind from private.content_entities where id = new.entity_id;
  if registered_kind is null or registered_kind <> new.content_kind then
    raise exception 'revision kind does not match registered entity' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger content_revisions_kind_guard before insert or update of entity_id, content_kind
on private.content_revisions for each row execute function private.check_revision_kind();
create unique index content_revisions_one_open_per_entity
  on private.content_revisions (entity_id) where revision_state in ('draft', 'submitted');
create index content_revisions_entity_version_state_idx
  on private.content_revisions (entity_id, revision_number desc, revision_state);

create table private.content_evidence (
  id uuid primary key default gen_random_uuid(),
  entity_id uuid not null references private.content_entities(id) on delete restrict,
  revision_id uuid references private.content_revisions(id) on delete restrict,
  evidence_kind text not null check (evidence_kind in ('verification', 'permission', 'source', 'approval')),
  source_summary text not null check (length(btrim(source_summary)) between 1 and 1000),
  permission_status text check (permission_status is null or permission_status in ('not_applicable', 'pending', 'approved', 'withdrawn', 'denied')),
  evidence_reference text check (evidence_reference is null or length(evidence_reference) <= 1000),
  approved_by uuid references auth.users(id) on delete restrict,
  approved_at timestamptz,
  created_at timestamptz not null default now()
);
create index content_evidence_entity_created_idx on private.content_evidence (entity_id, created_at desc);

create function private.check_evidence_revision_entity() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare revision_entity uuid;
begin
  if new.revision_id is not null then
    select entity_id into revision_entity from private.content_revisions where id = new.revision_id;
    if revision_entity is null or revision_entity <> new.entity_id then
      raise exception 'evidence revision does not belong to evidence entity' using errcode = '23514';
    end if;
  end if;
  if (new.approved_by is null) <> (new.approved_at is null) then
    raise exception 'evidence approval actor and timestamp must be supplied together' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger content_evidence_consistency_guard before insert or update of entity_id, revision_id, approved_by, approved_at
on private.content_evidence for each row execute function private.check_evidence_revision_entity();

create table private.media_objects (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references private.content_entities(id) on delete restrict,
  object_path text not null unique check (length(object_path) between 1 and 512 and object_path !~ '(^/|\.\.|\\)'),
  object_kind text not null check (object_kind in ('original', 'derivative', 'evidence')),
  content_sha256 text not null check (content_sha256 ~ '^[0-9a-f]{64}$'),
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  byte_size bigint not null check (byte_size > 0 and byte_size <= 104857600),
  width integer,
  height integer,
  processing_state text not null default 'pending'
    check (processing_state in ('pending', 'processing', 'ready', 'rejected', 'withdrawn', 'failed')),
  error_code text check (error_code is null or length(error_code) <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((width is null and height is null) or
         (width is not null and height is not null and width between 1 and 12000 and height between 1 and 12000)),
  check (object_kind <> 'original' or byte_size <= 6291456),
  check (object_kind <> 'original' or width is null or width * height <= 12000000),
  check (mime_type <> 'application/pdf' or object_kind = 'evidence')
);
create index media_objects_asset_state_idx on private.media_objects (asset_id, processing_state);

create table private.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete restrict,
  entity_id uuid references private.content_entities(id) on delete restrict,
  revision_id uuid references private.content_revisions(id) on delete restrict,
  action text not null check (action in ('create', 'submit', 'publish', 'reject', 'unpublish', 'archive', 'withdraw', 'staff_change')),
  changed_fields jsonb not null default '[]'::jsonb
    check (jsonb_typeof(changed_fields) in ('array', 'object') and octet_length(changed_fields::text) <= 4000),
  occurred_at timestamptz not null default now()
);
create index audit_events_entity_time_idx on private.audit_events (entity_id, occurred_at desc);
create index audit_events_actor_time_idx on private.audit_events (actor_id, occurred_at desc);

create table public.localities (
  id uuid primary key references private.content_entities(id) on delete restrict,
  label text not null check (length(btrim(label)) between 1 and 120),
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and length(slug) <= 100),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index localities_slug_lower_uidx on public.localities (lower(slug));
create unique index localities_label_lower_uidx on public.localities (lower(label));
create index localities_enabled_label_idx on public.localities (enabled, lower(label), id);

create table public.media_assets (
  id uuid primary key references private.content_entities(id) on delete restrict,
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and length(slug) <= 100),
  title text not null check (length(btrim(title)) between 1 and 180),
  caption text check (caption is null or length(caption) <= 1000),
  alt_text text check (alt_text is null or length(alt_text) <= 500),
  is_decorative boolean not null default false,
  category text not null check (category in ('club', 'event', 'achievement', 'association', 'general')),
  image_date date,
  available_variants text[] not null default '{}',
  publication_state text not null default 'unpublished' check (publication_state in ('published', 'unpublished')),
  is_archived boolean not null default false,
  public_version integer not null default 1 check (public_version > 0),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (is_decorative or nullif(btrim(alt_text), '') is not null),
  check (cardinality(available_variants) <= 3 and available_variants <@ array['small', 'medium', 'large']::text[]),
  check ((publication_state = 'published' and published_at is not null) or
         (publication_state = 'unpublished' and published_at is null))
);
create unique index media_assets_slug_lower_uidx on public.media_assets (lower(slug));
create index media_assets_public_category_order_idx on public.media_assets (publication_state, category, image_date desc, id);

create table public.clubs (
  id uuid primary key references private.content_entities(id) on delete restrict,
  name text not null check (length(btrim(name)) between 1 and 160),
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and length(slug) <= 100),
  locality_id uuid not null references public.localities(id) on delete restrict,
  address text not null check (length(btrim(address)) between 1 and 500),
  phone_e164 text check (phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  whatsapp_e164 text check (whatsapp_e164 is null or whatsapp_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  email_public text check (email_public is null or (length(email_public) <= 254 and email_public ~* '^[A-Z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}$')),
  directions_url text check (directions_url is null or (length(directions_url) <= 2048 and directions_url ~ '^https://')),
  description text check (description is null or length(description) <= 4000),
  joining_instructions text check (joining_instructions is null or length(joining_instructions) <= 2000),
  schedule jsonb check (schedule is null or (
    jsonb_typeof(schedule) = 'object' and octet_length(schedule::text) <= 4096 and
    schedule - array['monday','tuesday','wednesday','thursday','friday','saturday','sunday','note']::text[] = '{}'::jsonb and
    (not (schedule ? 'note') or (jsonb_typeof(schedule -> 'note') = 'string' and length(schedule ->> 'note') <= 500)) and
    (not (schedule ? 'monday') or (jsonb_typeof(schedule -> 'monday') = 'array' and jsonb_array_length(schedule -> 'monday') <= 8)) and
    (not (schedule ? 'tuesday') or (jsonb_typeof(schedule -> 'tuesday') = 'array' and jsonb_array_length(schedule -> 'tuesday') <= 8)) and
    (not (schedule ? 'wednesday') or (jsonb_typeof(schedule -> 'wednesday') = 'array' and jsonb_array_length(schedule -> 'wednesday') <= 8)) and
    (not (schedule ? 'thursday') or (jsonb_typeof(schedule -> 'thursday') = 'array' and jsonb_array_length(schedule -> 'thursday') <= 8)) and
    (not (schedule ? 'friday') or (jsonb_typeof(schedule -> 'friday') = 'array' and jsonb_array_length(schedule -> 'friday') <= 8)) and
    (not (schedule ? 'saturday') or (jsonb_typeof(schedule -> 'saturday') = 'array' and jsonb_array_length(schedule -> 'saturday') <= 8)) and
    (not (schedule ? 'sunday') or (jsonb_typeof(schedule -> 'sunday') = 'array' and jsonb_array_length(schedule -> 'sunday') <= 8))
  )),
  eligibility_text text check (eligibility_text is null or length(eligibility_text) <= 1000),
  coach_summary text check (coach_summary is null or length(coach_summary) <= 1000),
  cover_media_id uuid references public.media_assets(id) on delete restrict,
  club_state text not null default 'active' check (club_state in ('active', 'inactive')),
  last_verified_on date not null,
  publication_state text not null default 'unpublished' check (publication_state in ('published', 'unpublished')),
  is_archived boolean not null default false,
  public_version integer not null default 1 check (public_version > 0),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (publication_state <> 'published' or club_state <> 'active' or phone_e164 is not null or whatsapp_e164 is not null or email_public is not null),
  check ((publication_state = 'published' and published_at is not null) or
         (publication_state = 'unpublished' and published_at is null))
);
create unique index clubs_slug_lower_uidx on public.clubs (lower(slug));
create index clubs_directory_order_idx on public.clubs (locality_id, lower(name), id);
create index clubs_public_state_locality_idx on public.clubs (publication_state, club_state, locality_id, lower(name), id);

create table public.events (
  id uuid primary key references private.content_entities(id) on delete restrict,
  title text not null check (length(btrim(title)) between 1 and 180),
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and length(slug) <= 100),
  summary text not null check (length(btrim(summary)) between 1 and 1000),
  body text not null check (length(btrim(body)) between 1 and 12000),
  event_type text not null check (length(btrim(event_type)) between 1 and 80),
  date_mode text not null check (date_mode in ('timed', 'all_day')),
  starts_at timestamptz,
  ends_at timestamptz,
  start_on date,
  end_on date,
  timezone text not null default 'Asia/Kolkata' check (timezone = 'Asia/Kolkata'),
  venue text not null check (length(btrim(venue)) between 1 and 240),
  address text check (address is null or length(address) <= 500),
  directions_url text check (directions_url is null or (length(directions_url) <= 2048 and directions_url ~ '^https://')),
  eligibility_text text check (eligibility_text is null or length(eligibility_text) <= 1000),
  public_contact text check (public_contact is null or length(public_contact) <= 240),
  event_state text not null default 'scheduled' check (event_state in ('scheduled', 'postponed', 'cancelled', 'completed')),
  status_note text check (status_note is null or length(status_note) <= 1000),
  registration_enabled boolean not null default false,
  registration_url text check (registration_url is null or (length(registration_url) <= 2048 and registration_url ~ '^https://')),
  registration_instructions text check (registration_instructions is null or length(registration_instructions) <= 2000),
  registration_deadline_at timestamptz,
  cover_media_id uuid references public.media_assets(id) on delete restrict,
  publication_state text not null default 'unpublished' check (publication_state in ('published', 'unpublished')),
  is_archived boolean not null default false,
  public_version integer not null default 1 check (public_version > 0),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((date_mode = 'timed' and starts_at is not null and start_on is null and end_on is null and (ends_at is null or ends_at > starts_at))
      or (date_mode = 'all_day' and starts_at is null and ends_at is null and start_on is not null and end_on is not null and end_on >= start_on)),
  check (registration_deadline_at is null or (date_mode = 'timed' and registration_deadline_at <= starts_at) or
      (date_mode = 'all_day' and registration_deadline_at <= (start_on::timestamp at time zone 'Asia/Kolkata'))),
  check (not registration_enabled or registration_url is not null or registration_instructions is not null or public_contact is not null),
  check ((publication_state = 'published' and published_at is not null) or
         (publication_state = 'unpublished' and published_at is null))
);
create unique index events_slug_lower_uidx on public.events (lower(slug));
create index events_public_state_start_idx on public.events (publication_state, event_state, starts_at, start_on, id);

create table public.notices (
  id uuid primary key references private.content_entities(id) on delete restrict,
  title text not null check (length(btrim(title)) between 1 and 180),
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and length(slug) <= 100),
  category text not null check (length(btrim(category)) between 1 and 80),
  body text not null check (length(btrim(body)) between 1 and 12000),
  issued_on date not null,
  response_deadline_at timestamptz,
  visibility_expires_at timestamptz,
  publication_state text not null default 'unpublished' check (publication_state in ('published', 'unpublished')),
  is_archived boolean not null default false,
  public_version integer not null default 1 check (public_version > 0),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((publication_state = 'published' and published_at is not null) or
         (publication_state = 'unpublished' and published_at is null))
);
create unique index notices_slug_lower_uidx on public.notices (lower(slug));
create index notices_public_issue_expiry_idx on public.notices (publication_state, issued_on desc, visibility_expires_at, id);

create table public.achievements (
  id uuid primary key references private.content_entities(id) on delete restrict,
  title text not null check (length(btrim(title)) between 1 and 180),
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and length(slug) <= 100),
  subject_type text not null check (subject_type in ('association', 'team', 'individual')),
  approved_subject_name text check (approved_subject_name is null or length(approved_subject_name) <= 160),
  event_name text not null check (length(btrim(event_name)) between 1 and 180),
  date_precision text not null check (date_precision in ('exact', 'year_only')),
  event_date date,
  event_year smallint check (event_year between 1900 and 2200),
  venue text check (venue is null or length(venue) <= 240),
  category text not null check (length(btrim(category)) between 1 and 120),
  result text not null check (length(btrim(result)) between 1 and 500),
  description text check (description is null or length(description) <= 3000),
  media_id uuid references public.media_assets(id) on delete restrict,
  publication_state text not null default 'unpublished' check (publication_state in ('published', 'unpublished')),
  is_archived boolean not null default false,
  public_version integer not null default 1 check (public_version > 0),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((date_precision = 'exact' and event_date is not null and event_year is null) or
         (date_precision = 'year_only' and event_date is null and event_year is not null)),
  check (subject_type <> 'individual' or approved_subject_name is not null),
  check ((publication_state = 'published' and published_at is not null) or
         (publication_state = 'unpublished' and published_at is null))
);
create unique index achievements_slug_lower_uidx on public.achievements (lower(slug));
create index achievements_public_date_idx on public.achievements (publication_state, event_date desc, event_year desc, id);

create table public.site_content (
  id uuid primary key references private.content_entities(id) on delete restrict,
  singleton_key boolean not null default true unique check (singleton_key),
  content jsonb not null check (
    jsonb_typeof(content) = 'object' and octet_length(content::text) <= 16000 and
    content - array['association_name','about','mission','history','affiliation_wording','public_contact',
      'public_address','social_links','brand_references','privacy_text','privacy_version']::text[] = '{}'::jsonb
  ),
  publication_state text not null default 'unpublished' check (publication_state in ('published', 'unpublished')),
  is_archived boolean not null default false,
  public_version integer not null default 1 check (public_version > 0),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((publication_state = 'published' and published_at is not null) or
         (publication_state = 'unpublished' and published_at is null))
);

create function private.check_public_entity_kind() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare expected_kind text := tg_argv[0]; actual_kind text;
begin
  select content_kind into actual_kind from private.content_entities where id = new.id;
  if actual_kind is distinct from expected_kind then
    raise exception 'public snapshot id must reference a matching registered entity kind' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger locality_kind_guard before insert or update of id on public.localities
for each row execute function private.check_public_entity_kind('locality');
create trigger media_asset_kind_guard before insert or update of id on public.media_assets
for each row execute function private.check_public_entity_kind('media_asset');
create trigger club_kind_guard before insert or update of id on public.clubs
for each row execute function private.check_public_entity_kind('club');
create trigger event_kind_guard before insert or update of id on public.events
for each row execute function private.check_public_entity_kind('event');
create trigger notice_kind_guard before insert or update of id on public.notices
for each row execute function private.check_public_entity_kind('notice');
create trigger achievement_kind_guard before insert or update of id on public.achievements
for each row execute function private.check_public_entity_kind('achievement');
create trigger site_content_kind_guard before insert or update of id on public.site_content
for each row execute function private.check_public_entity_kind('site_content');

create function private.touch_updated_at() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create function private.check_media_object_kind() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare registered_kind text;
begin
  select content_kind into registered_kind from private.content_entities where id = new.asset_id;
  if registered_kind is distinct from 'media_asset' then
    raise exception 'media object must reference a registered media asset' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger media_objects_kind_guard before insert or update of asset_id on private.media_objects
for each row execute function private.check_media_object_kind();

create trigger content_entities_touch_updated_at before update on private.content_entities
for each row execute function private.touch_updated_at();
create trigger staff_accounts_touch_updated_at before update on private.staff_accounts
for each row execute function private.touch_updated_at();
create trigger media_objects_touch_updated_at before update on private.media_objects
for each row execute function private.touch_updated_at();

create trigger localities_touch_updated_at before update on public.localities
for each row execute function private.touch_updated_at();
create trigger media_assets_touch_updated_at before update on public.media_assets
for each row execute function private.touch_updated_at();
create trigger clubs_touch_updated_at before update on public.clubs
for each row execute function private.touch_updated_at();
create trigger events_touch_updated_at before update on public.events
for each row execute function private.touch_updated_at();
create trigger notices_touch_updated_at before update on public.notices
for each row execute function private.touch_updated_at();
create trigger achievements_touch_updated_at before update on public.achievements
for each row execute function private.touch_updated_at();
create trigger site_content_touch_updated_at before update on public.site_content
for each row execute function private.touch_updated_at();

alter table public.localities enable row level security;
alter table public.media_assets enable row level security;
alter table public.clubs enable row level security;
alter table public.events enable row level security;
alter table public.notices enable row level security;
alter table public.achievements enable row level security;
alter table public.site_content enable row level security;

create policy enabled_localities_are_public on public.localities
  for select to anon, authenticated using (enabled);
create policy published_media_assets_are_public on public.media_assets
  for select to anon, authenticated using (publication_state = 'published');
create policy published_clubs_are_public on public.clubs
  for select to anon, authenticated using (publication_state = 'published');
create policy published_events_are_public on public.events
  for select to anon, authenticated using (publication_state = 'published');
create policy published_notices_are_public on public.notices
  for select to anon, authenticated using (publication_state = 'published');
create policy published_achievements_are_public on public.achievements
  for select to anon, authenticated using (publication_state = 'published');
create policy published_site_content_is_public on public.site_content
  for select to anon, authenticated using (publication_state = 'published');

revoke all privileges on all tables in schema public from public, anon, authenticated, service_role;
grant select on public.localities, public.media_assets, public.clubs, public.events,
  public.notices, public.achievements, public.site_content to anon, authenticated;
revoke all privileges on all tables in schema private from public, anon, authenticated, service_role;
revoke all privileges on all sequences in schema private from public, anon, authenticated, service_role;
revoke execute on all functions in schema public from public, anon, authenticated, service_role;
revoke execute on all functions in schema private from public, anon, authenticated, service_role;

alter default privileges in schema public revoke all on tables from public, anon, authenticated, service_role;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated, service_role;
alter default privileges in schema private revoke all on tables from public, anon, authenticated, service_role;
alter default privileges in schema private revoke all on sequences from public, anon, authenticated, service_role;
alter default privileges in schema private revoke execute on functions from public, anon, authenticated, service_role;

commit;
