DO $$
DECLARE
  site uuid;
  active_session uuid;
  recurring_issue uuid;
  event uuid;
  visit uuid;
  recorded timestamptz;
  old boolean;
BEGIN
  FOREACH site IN ARRAY ARRAY[
    '41c7699a-0675-4f49-bcd0-3df47a66b6b1', '0328078e-28e8-48a0-be43-812ff1be27e2',
    '6e65136b-48c2-4519-816f-023932ceb775', 'de274e99-9e1e-41bb-981a-9a4fd21d39c5',
    'ffffffff-ffff-ffff-ffff-ffffffffffff'
  ]::uuid[] LOOP
    active_session := gen_random_uuid();
    recurring_issue := gen_random_uuid();
    INSERT INTO session (website_id, session_id, browser, created_at) VALUES
      (site, gen_random_uuid(), 'unused', now() - interval '91 days'),
      (site, active_session, 'reused', now() - interval '91 days'),
      (site, gen_random_uuid(), 'new', now());
    INSERT INTO error_rate_limit (website_id, bucket, count)
      VALUES (site, now() - interval '100 days', 42);
    INSERT INTO error_issue (website_id, issue_id, fingerprint, title, created_at) VALUES
      (site, recurring_issue, '1', 'recurring', now() - interval '40 days'),
      (site, gen_random_uuid(), '2', 'inactive', now() - interval '40 days'),
      (site, gen_random_uuid(), '3', 'recent', now());
    FOREACH old IN ARRAY ARRAY[true, false] LOOP
      event := gen_random_uuid();
      visit := gen_random_uuid();
      recorded := now() - CASE WHEN old THEN interval '91 days' ELSE interval '89 days' END;
      INSERT INTO website_event (website_id, session_id, event_id, visit_id, url_path, created_at)
        VALUES (site, active_session, event, visit, CASE WHEN old THEN '/old' ELSE '/new' END, recorded);
      -- Child rows may have a later timestamp than the event.
      INSERT INTO event_data (website_id, event_data_id, website_event_id, data_key, data_type)
        VALUES (site, gen_random_uuid(), event, 'key', 1);
      INSERT INTO revenue (website_id, revenue_id, session_id, event_id, event_name, currency)
        VALUES (site, gen_random_uuid(), active_session, event, 'value', 'EUR');
      INSERT INTO session_data (website_id, session_data_id, session_id, data_key, data_type, created_at)
        VALUES (site, gen_random_uuid(), active_session, old::text, 1, recorded);
      INSERT INTO session_link (website_id, session_id, distinct_id, created_at)
        VALUES (site, active_session, old::text, recorded);
      INSERT INTO session_replay (website_id, replay_id, session_id, visit_id, chunk_index,
                                  events, event_count, started_at, ended_at, created_at)
        VALUES (site, gen_random_uuid(), active_session, visit, 0, '', 0, recorded, recorded, recorded);
      INSERT INTO session_replay_saved (website_id, saved_replay_id, visit_id, name, created_at)
        VALUES (site, gen_random_uuid(), visit, 'test', recorded);
      INSERT INTO heatmap_event (website_id, heatmap_event_id, session_id, visit_id, url_path, event_type, created_at)
        VALUES (site, gen_random_uuid(), active_session, visit, '/', 1, recorded);
      INSERT INTO error_event (website_id, event_id, session_id, visit_id, issue_id, created_at,
                               received_at, name, message, stack, frames, tags, handled, url_path,
                               release, environment, browser, os, device)
        VALUES (site, event, active_session, visit, recurring_issue, now() - interval '50 days',
                now() - CASE WHEN old THEN interval '31 days' ELSE interval '29 days' END,
                'Error', CASE WHEN old THEN 'old' ELSE 'recent' END, '', '[]', '{}', true, '/', '', '', '', '', '');
    END LOOP;
  END LOOP;
END $$;
