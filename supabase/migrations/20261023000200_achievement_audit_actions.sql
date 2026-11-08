-- Extend the shared private editorial audit vocabulary for achievement visibility.
begin;
alter table private.audit_events drop constraint if exists audit_events_action_check;
alter table private.audit_events add constraint audit_events_action_check check(action in (
 'create','save','submit','publish','reject','reopen','verify','unpublish','archive','unarchive','withdraw','staff_change','locality_change','settings_publish',
 'event_publish','notice_publish','event_unpublish','notice_unpublish','event_archive','notice_archive','event_unarchive','notice_unarchive',
 'achievement_publish','achievement_unpublish','achievement_archive','achievement_unarchive'
));
commit;
