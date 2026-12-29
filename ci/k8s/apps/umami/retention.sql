\set ON_ERROR_STOP on
BEGIN;
SET LOCAL search_path = pg_catalog, pg_temp;
SET LOCAL timezone = 'UTC';
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '60s';

-- A missing or invalid mode, unexpected connection or concurrent run fails \gset.
SELECT :'mode' = 'apply' AS apply,
       now() - interval '30 days' AS error_cutoff,
       now() - interval '90 days' AS analytics_cutoff,
       ARRAY[
         '41c7699a-0675-4f49-bcd0-3df47a66b6b1', -- www
         '0328078e-28e8-48a0-be43-812ff1be27e2', -- exp
         '6e65136b-48c2-4519-816f-023932ceb775', -- docs
         'de274e99-9e1e-41bb-981a-9a4fd21d39c5'  -- static
       ]::uuid[] AS sites
WHERE :'mode' IN ('preview', 'apply')
  AND current_database() = 'umami'
  AND current_user = 'umami_retention'
  AND pg_try_advisory_xact_lock(hashtext('umami-retention'))
\gset

-- The same updatable views drive the preview and deletion. Umami uses Prisma
-- relations, so removing a parent does not cascade to its children.
CREATE TEMP VIEW expired_events AS
SELECT website_id, event_id, event_type, created_at FROM public.website_event
WHERE website_id = ANY (:'sites'::uuid[]) AND created_at < :'analytics_cutoff';

CREATE TEMP VIEW expired_properties AS
SELECT website_id FROM public.event_data d
WHERE website_id = ANY (:'sites'::uuid[]) AND (
  created_at < :'analytics_cutoff' OR EXISTS (
    SELECT FROM expired_events e
    WHERE e.website_id = d.website_id AND e.event_id = d.website_event_id
  )
);

CREATE TEMP VIEW expired_revenue AS
SELECT website_id FROM public.revenue r
WHERE website_id = ANY (:'sites'::uuid[]) AND (
  created_at < :'analytics_cutoff' OR EXISTS (
    SELECT FROM expired_events e
    WHERE e.website_id = r.website_id AND e.event_id = r.event_id
  )
);

CREATE TEMP VIEW expired_replays AS
SELECT website_id FROM public.session_replay
WHERE website_id = ANY (:'sites'::uuid[]) AND created_at < :'analytics_cutoff';

CREATE TEMP VIEW expired_saved_replays AS
SELECT website_id FROM public.session_replay_saved
WHERE website_id = ANY (:'sites'::uuid[]) AND created_at < :'analytics_cutoff';

CREATE TEMP VIEW expired_heatmaps AS
SELECT website_id FROM public.heatmap_event
WHERE website_id = ANY (:'sites'::uuid[]) AND created_at < :'analytics_cutoff';

CREATE TEMP VIEW expired_session_data AS
SELECT website_id FROM public.session_data
WHERE website_id = ANY (:'sites'::uuid[]) AND created_at < :'analytics_cutoff';

CREATE TEMP VIEW expired_links AS
SELECT website_id FROM public.session_link
WHERE website_id = ANY (:'sites'::uuid[]) AND created_at < :'analytics_cutoff';

-- Keep only the join key for old sessions still used by recent activity.
CREATE TEMP VIEW retained_session_ids AS
SELECT website_id, session_id FROM public.website_event
WHERE created_at >= :'analytics_cutoff' OR created_at IS NULL
UNION ALL SELECT website_id, session_id FROM public.error_event
WHERE received_at >= :'error_cutoff'
UNION ALL SELECT website_id, session_id FROM public.session_data
WHERE created_at >= :'analytics_cutoff' OR created_at IS NULL
UNION ALL SELECT website_id, session_id FROM public.session_link
WHERE created_at >= :'analytics_cutoff' OR created_at IS NULL
UNION ALL SELECT website_id, session_id FROM public.session_replay
WHERE created_at >= :'analytics_cutoff' OR created_at IS NULL
UNION ALL SELECT website_id, session_id FROM public.heatmap_event
WHERE created_at >= :'analytics_cutoff';

CREATE TEMP VIEW old_sessions AS
SELECT website_id, session_id, created_at FROM public.session
WHERE website_id = ANY (:'sites'::uuid[])
  AND (created_at < :'analytics_cutoff' OR created_at IS NULL);

CREATE TEMP VIEW expired_sessions AS
SELECT website_id, created_at FROM old_sessions s
WHERE NOT EXISTS (
  SELECT FROM retained_session_ids r
  WHERE r.website_id = s.website_id AND r.session_id = s.session_id
);

-- received_at is assigned on the server. created_at comes from the browser.
CREATE TEMP VIEW expired_errors AS
SELECT website_id FROM public.error_event
WHERE website_id = ANY (:'sites'::uuid[]) AND received_at < :'error_cutoff';

CREATE TEMP VIEW old_issues AS
SELECT website_id, issue_id, title FROM public.error_issue
WHERE website_id = ANY (:'sites'::uuid[]) AND created_at < :'error_cutoff';

CREATE TEMP VIEW inactive_issues AS
SELECT website_id FROM old_issues i
WHERE NOT EXISTS (
  SELECT FROM public.error_event e WHERE e.website_id = i.website_id
    AND e.issue_id = i.issue_id AND e.received_at >= :'error_cutoff'
);

-- The title contains the first error message, even if the group recurs.
CREATE TEMP VIEW stale_titles AS
SELECT title FROM old_issues i
WHERE title <> '[expired]' AND EXISTS (
  SELECT FROM public.error_event e WHERE e.website_id = i.website_id
    AND e.issue_id = i.issue_id AND e.received_at >= :'error_cutoff'
);

\if :apply
  DELETE FROM expired_properties;
  DELETE FROM expired_revenue;
  -- Count exactly the rows removed by this transaction, including late arrivals.
  WITH removed AS (
    DELETE FROM expired_events RETURNING website_id, created_at, event_type
  )
  INSERT INTO public.retention_monthly_pageviews AS totals (website_id, month_start, pageviews)
  SELECT website_id, date_trunc('month', created_at)::date, count(*)
  FROM removed WHERE event_type = 1
  GROUP BY 1, 2
  ON CONFLICT (website_id, month_start) DO UPDATE
    SET pageviews = totals.pageviews + EXCLUDED.pageviews;
  DELETE FROM expired_replays;
  DELETE FROM expired_saved_replays;
  DELETE FROM expired_heatmaps;
  DELETE FROM expired_session_data;
  DELETE FROM expired_links;
  DELETE FROM expired_sessions;
  UPDATE public.session SET created_at = NULL, browser = NULL, os = NULL, device = NULL, screen = NULL,
    language = NULL, country = NULL, region = NULL, city = NULL, distinct_id = NULL
  WHERE website_id = ANY (:'sites'::uuid[]) AND created_at < :'analytics_cutoff';
  -- Umami inserts the issue and event together, with no database foreign key.
  LOCK TABLE public.error_issue, public.error_event IN SHARE ROW EXCLUSIVE MODE;
  DELETE FROM expired_errors;
  DELETE FROM inactive_issues;
  UPDATE stale_titles SET title = '[expired]';
  COMMIT;
\else
  SELECT 'event_data' AS target, count(*) AS candidates FROM expired_properties
  UNION ALL SELECT 'revenue', count(*) FROM expired_revenue
  UNION ALL SELECT 'website_event', count(*) FROM expired_events
  UNION ALL SELECT 'pageviews to aggregate', count(*) FROM expired_events WHERE event_type = 1
  UNION ALL SELECT 'session_replay', count(*) FROM expired_replays
  UNION ALL SELECT 'session_replay_saved', count(*) FROM expired_saved_replays
  UNION ALL SELECT 'heatmap_event', count(*) FROM expired_heatmaps
  UNION ALL SELECT 'session_data', count(*) FROM expired_session_data
  UNION ALL SELECT 'session_link', count(*) FROM expired_links
  UNION ALL SELECT 'session', count(*) FROM expired_sessions
  UNION ALL SELECT 'session attributes',
    (SELECT count(created_at) FROM old_sessions) - count(created_at) FROM expired_sessions
  UNION ALL SELECT 'error_event', count(*) FROM expired_errors
  UNION ALL SELECT 'error_issue', count(*) FROM inactive_issues
  UNION ALL SELECT 'error_issue.title', count(*) FROM stale_titles;
  ROLLBACK;
\endif
