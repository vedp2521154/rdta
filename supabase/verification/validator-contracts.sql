-- Read-only smoke checks. No content, staff accounts or fixtures are inserted.
begin read only;
do $audit$
declare
  club jsonb := '{"kind":"club","schema_version":1,"name":"Validator check","slug":"validator-check","address":"","locality_id":"","club_state":"active","last_verified_on":""}';
  settings jsonb := '{"kind":"site_content","schema_version":1,"content":{}}';
  event jsonb := '{"kind":"event","schema_version":1}';
  notice jsonb := '{"kind":"notice","schema_version":1}';
begin
  if private.club_payload_is_valid(club,false) is not true then raise exception 'club draft validation failed'; end if;
  if private.site_content_payload_is_valid(settings,false) is not true then raise exception 'settings draft validation failed'; end if;
  if private.activity_payload_is_valid('event',event,false) is not true then raise exception 'event draft validation failed'; end if;
  if private.activity_payload_is_valid('notice',notice,false) is not true then raise exception 'notice draft validation failed'; end if;
  if private.club_payload_is_valid(club,true) is not false then raise exception 'incomplete club must not publish'; end if;
  if private.site_content_payload_is_valid(settings,true) is not false then raise exception 'incomplete settings must not publish'; end if;
  if private.activity_payload_is_valid('event',event,true) is not false then raise exception 'incomplete event must not publish'; end if;
  if private.activity_payload_is_valid('notice',notice,true) is not false then raise exception 'incomplete notice must not publish'; end if;
  if private.site_content_payload_is_valid(settings || '{"unexpected":"field"}'::jsonb,false) is not false then raise exception 'unknown payload fields must fail'; end if;
end;
$audit$;
rollback;
