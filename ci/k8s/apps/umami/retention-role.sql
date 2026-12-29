\set ON_ERROR_STOP on
BEGIN;
CREATE ROLE umami_retention LOGIN CONNECTION LIMIT 2;
GRANT CONNECT, TEMPORARY ON DATABASE umami TO umami_retention;
GRANT USAGE ON SCHEMA public TO umami_retention;
GRANT DELETE ON public.website_event, public.event_data, public.revenue,
  public.session_replay, public.session_replay_saved, public.heatmap_event,
  public.session_data, public.session_link, public.session,
  public.error_event, public.error_issue TO umami_retention;

CREATE TABLE public.retention_monthly_pageviews (
  website_id uuid NOT NULL,
  month_start date NOT NULL CHECK (extract(day FROM month_start) = 1),
  pageviews bigint NOT NULL CHECK (pageviews > 0),
  PRIMARY KEY (website_id, month_start)
);
GRANT INSERT (website_id, month_start, pageviews), SELECT (website_id, month_start, pageviews),
  UPDATE (pageviews) ON public.retention_monthly_pageviews TO umami_retention;

GRANT SELECT (website_id, event_id, session_id, created_at, event_type)
  ON public.website_event TO umami_retention;
GRANT SELECT (website_id, website_event_id, created_at)
  ON public.event_data TO umami_retention;
GRANT SELECT (website_id, event_id, created_at)
  ON public.revenue TO umami_retention;
GRANT SELECT (website_id, created_at) ON public.session_replay_saved TO umami_retention;
GRANT SELECT (website_id, session_id, created_at) ON public.session_replay,
  public.heatmap_event, public.session_data,
  public.session_link TO umami_retention;
GRANT SELECT (website_id, session_id, created_at) ON public.session TO umami_retention;
GRANT UPDATE (created_at, browser, os, device, screen, language, country, region, city, distinct_id)
  ON public.session TO umami_retention;
GRANT SELECT (website_id, issue_id, session_id, received_at)
  ON public.error_event TO umami_retention;
GRANT SELECT (website_id, issue_id, created_at, title), UPDATE (title)
  ON public.error_issue TO umami_retention;
COMMIT;
