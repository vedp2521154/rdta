-- Deterministic synthetic records for local development and database tests only.
-- This file is used by local `supabase start` / `supabase db reset`; never use it as production content.
begin;

-- Only trusted local seed execution sets this; publication guards still apply to application RPCs.
select set_config('rdta.seed_mode','on',true);

insert into private.content_entities (id, content_kind, current_public_version, fact_owner, verification_state) values
  ('10000000-0000-4000-8000-000000000001', 'locality', 1, 'Synthetic local fixture', 'verified'),
  ('10000000-0000-4000-8000-000000000002', 'locality', 1, 'Synthetic local fixture', 'verified'),
  ('20000000-0000-4000-8000-000000000001', 'media_asset', 1, 'Synthetic local fixture', 'verified'),
  ('30000000-0000-4000-8000-000000000001', 'club', 1, 'Synthetic local fixture', 'verified'),
  ('30000000-0000-4000-8000-000000000002', 'club', 1, 'Synthetic local fixture', 'unverified'),
  ('30000000-0000-4000-8000-000000000003', 'club', 1, 'Synthetic local fixture', 'verified'),
  ('40000000-0000-4000-8000-000000000001', 'event', 1, 'Synthetic local fixture', 'verified'),
  ('40000000-0000-4000-8000-000000000002', 'event', 1, 'Synthetic local fixture', 'verified'),
  ('40000000-0000-4000-8000-000000000003', 'event', 1, 'Synthetic local fixture', 'verified'),
  ('40000000-0000-4000-8000-000000000004', 'event', 1, 'Synthetic local fixture', 'unverified'),
  ('50000000-0000-4000-8000-000000000001', 'notice', 1, 'Synthetic local fixture', 'verified'),
  ('60000000-0000-4000-8000-000000000001', 'achievement', 1, 'Synthetic local fixture', 'verified'),
  ('70000000-0000-4000-8000-000000000001', 'site_content', 1, 'Synthetic local fixture', 'unverified');

insert into public.localities (id, label, slug, enabled) values
  ('10000000-0000-4000-8000-000000000001', 'Sample Locality (local test data)', 'sample-locality', true),
  ('10000000-0000-4000-8000-000000000002', 'Disabled Sample Locality (local test data)', 'disabled-sample-locality', false);

insert into public.media_assets (
  id, slug, title, caption, alt_text, category, image_date, available_variants,
  publication_state, is_archived, public_version, published_at
) values (
  '20000000-0000-4000-8000-000000000001', 'sample-image', 'Synthetic sample image',
  'Local-only test fixture.', 'Abstract sample image for local database tests.', 'general', null,
  array['small', 'medium'], 'published', false, 1, timestamptz '2026-10-12 00:00:00+05:30'
);

insert into public.clubs (
  id, name, slug, locality_id, address, phone_e164, email_public, description,
  club_state, last_verified_on, publication_state, public_version, published_at
) values (
  '30000000-0000-4000-8000-000000000001', 'Sample Club (local test data)', 'sample-club',
  '10000000-0000-4000-8000-000000000001', 'Sample address; not a real training venue.',
  '+15555550100', 'club@example.invalid', 'Synthetic local fixture only.',
  'active', date '2026-01-01', 'published', 1, timestamptz '2026-10-12 00:00:00+05:30'
), (
  '30000000-0000-4000-8000-000000000002', 'Inactive Sample Club (local test data)', 'inactive-sample-club',
  '10000000-0000-4000-8000-000000000001', 'Sample address; not a real training venue.',
  null, null, 'Synthetic local fixture only.',
  'inactive', date '2026-01-01', 'unpublished', 1, null
), (
  '30000000-0000-4000-8000-000000000003', 'Archived Sample Club (local test data)', 'archived-sample-club',
  '10000000-0000-4000-8000-000000000001', 'Sample address; not a real training venue.',
  null, null, 'Synthetic archived fixture only.',
  'inactive', date '2026-01-01', 'published', 1, timestamptz '2026-10-12 00:00:00+05:30'
);
update public.clubs set is_archived = true where id = '30000000-0000-4000-8000-000000000003';

insert into public.events (
  id, title, slug, summary, body, event_type, date_mode, starts_at, ends_at, start_on, end_on,
  venue, event_state, status_note, registration_deadline_at, publication_state, public_version, published_at
) values
  ('40000000-0000-4000-8000-000000000001', 'Scheduled Sample Event', 'scheduled-sample-event',
   'Synthetic timed event fixture.', 'Local-only database test content.', 'training', 'timed',
   '2030-01-10 10:00:00+05:30', '2030-01-10 12:00:00+05:30', null, null,
   'Sample venue; not a real location.', 'scheduled', null, '2030-01-09 18:00:00+05:30', 'published', 1, timestamptz '2026-10-12 00:00:00+05:30'),
  ('40000000-0000-4000-8000-000000000002', 'Postponed Sample Event', 'postponed-sample-event',
   'Synthetic all-day event fixture.', 'Local-only database test content.', 'competition', 'all_day',
   null, null, date '2030-02-01', date '2030-02-02', 'Sample venue; not a real location.',
   'postponed', 'Sample postponed state for tests.', null, 'published', 1, timestamptz '2026-10-12 00:00:00+05:30'),
  ('40000000-0000-4000-8000-000000000003', 'Cancelled Sample Event', 'cancelled-sample-event',
   'Synthetic cancelled event fixture.', 'Local-only database test content.', 'competition', 'timed',
   '2030-03-10 10:00:00+05:30', null, null, null, 'Sample venue; not a real location.',
   'cancelled', 'Sample cancellation state for tests.', null, 'published', 1, timestamptz '2026-10-12 00:00:00+05:30'),
  ('40000000-0000-4000-8000-000000000004', 'Completed Sample Event', 'completed-sample-event',
   'Synthetic completed event fixture.', 'Local-only database test content.', 'competition', 'all_day',
   null, null, date '2026-01-10', date '2026-01-10', 'Sample venue; not a real location.',
   'completed', null, null, 'unpublished', 1, null);

insert into public.notices (
  id, title, slug, category, body, issued_on, response_deadline_at, visibility_expires_at,
  publication_state, public_version, published_at
) values (
  '50000000-0000-4000-8000-000000000001', 'Sample Notice (local test data)', 'sample-notice',
  'general', 'Synthetic local test notice.', date '2030-01-01',
  '2030-01-20 23:59:00+05:30', '2030-02-01 00:00:00+05:30', 'published', 1, timestamptz '2026-10-12 00:00:00+05:30'
);

insert into public.achievements (
  id, title, slug, subject_type, event_name, date_precision, event_year,
  category, result, publication_state, public_version, published_at
) values (
  '60000000-0000-4000-8000-000000000001', 'Sample Result (local test data)', 'sample-result',
  'team', 'Synthetic Sample Competition', 'year_only', 2025, 'sample category', 'Synthetic result only.',
  'unpublished', 1, null
);

insert into public.site_content (id, content, publication_state, public_version)
values ('70000000-0000-4000-8000-000000000001', '{"about":"Synthetic local-only content"}', 'unpublished', 1);

insert into private.content_revisions (
  id, entity_id, content_kind, payload, base_public_version, revision_number,
  revision_state, submitted_at
) values
  ('80000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'club',
   '{"kind":"club","schema_version":1,"name":"Synthetic draft"}', 1, 1, 'draft', null),
  ('80000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001', 'event',
   '{"kind":"event","schema_version":1,"title":"Synthetic submitted revision"}', 1, 1, 'submitted', timestamptz '2026-10-12 00:00:00+05:30'),
  ('80000000-0000-4000-8000-000000000003', '70000000-0000-4000-8000-000000000001', 'site_content',
   '{"kind":"site_content","schema_version":1,"content":{"association_name":"Ranchi District Taekwondo Association","public_phone_numbers":["+917870989487","+919709011760"],"public_email":"rdta2001@gmail.com","social_links":{"facebook":"https://www.facebook.com/RDTARANCHI/","instagram":"https://www.instagram.com/rdta_official/"},"directions_url":"https://maps.app.goo.gl/ZDTSUocxoFe1CRX29"}}',
   1, 1, 'draft', null);

insert into private.content_evidence (entity_id, revision_id, evidence_kind, source_summary, permission_status, evidence_reference)
values ('30000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000001',
        'verification', 'Synthetic evidence fixture; not a real source.', 'not_applicable', 'local-fixture-only');

insert into private.content_evidence(entity_id,revision_id,evidence_kind,evidence_scope,source_summary,permission_status,evidence_reference,review_notes)
values ('70000000-0000-4000-8000-000000000001','80000000-0000-4000-8000-000000000003','source','site_settings',
  'User-supplied association contact profile. Phone numbers, social accounts, email candidate, and directions destination remain unverified and unpublished.',
  'pending','Email candidate was reported by the user as found on an indexed Facebook About page; no independent verification performed. Social and directions destinations were supplied by the user.',
  'No street address is included. Administrator must verify ownership, contact permission, accuracy and public use before submitting/publishing. This fixture belongs only to local Supabase seed data.');

insert into private.media_objects (
  asset_id, object_path, object_kind, content_sha256, mime_type, byte_size, width, height, processing_state
) values (
  '20000000-0000-4000-8000-000000000001', 'fixtures/sample-image-original.jpg', 'original',
  repeat('0', 64), 'image/jpeg', 1024, 640, 480, 'ready'
);

commit;
