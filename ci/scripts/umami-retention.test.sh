#!/bin/bash
set -euo pipefail

migrations="${1:?Pass the prisma/migrations directory from Umami v3.5.1}"
test -f "$migrations/27_add_error_tracking/migration.sql"
sql="$(dirname "$0")/../k8s/apps/umami"
work="$(mktemp -d /tmp/umami-retention.XXXXXXXX)"
cleanup() {
  if [[ -f "$work/db/postmaster.pid" ]]; then
    pg_ctl -D "$work/db" -m fast -w stop
  fi
  rm -rf "$work"
}
trap cleanup EXIT

# Use a private socket and ignore any inherited connection settings.
unset PGSERVICE PGOPTIONS PGHOSTADDR
export PGHOST="$work" PGUSER=postgres PGDATABASE=umami PGPORT=5432 PGTZ=America/Los_Angeles
initdb -D "$work/db" -U postgres --locale=C --encoding=UTF8 --no-sync -A trust > /dev/null
pg_ctl -D "$work/db" -o "-h '' -k $work -p 5432" -l "$work/log" -w start
db() { psql -X -w -v ON_ERROR_STOP=1 "$@"; }
db -d postgres -c 'CREATE DATABASE umami'
for migration in "$migrations"/*/migration.sql; do
  db -q -f "$migration"
done
db -f "$sql/retention-role.sql"
db -f "$(dirname "$0")/umami-retention.fixture.sql"

retention() { db -U umami_retention -v "mode=$1" -f "$sql/retention.sql"; }
assert_result() {
  local actual
  actual=$(db -At -c "$1")
  if [[ "$actual" != "$2" ]]; then
    echo "$1 expected $2, got $actual" >&2
    exit 1
  fi
}

assert_result "SELECT string_agg(column_name, ',' ORDER BY column_name)
  FROM information_schema.columns WHERE table_schema = 'public'
  AND table_name = 'retention_monthly_pageviews'" 'month_start,pageviews,website_id'
assert_result "SELECT has_column_privilege('umami_retention', 'website_event', 'url_path', 'SELECT')
  OR has_column_privilege('umami_retention', 'retention_monthly_pageviews', 'website_id', 'UPDATE')
  OR has_table_privilege('umami_retention', 'retention_monthly_pageviews', 'DELETE')" f

retention preview
if retention invalid; then exit 1; fi
assert_result 'SELECT count(*) FROM website_event' 10
assert_result 'SELECT count(*) FROM retention_monthly_pageviews' 0
assert_result 'SELECT count(*) FROM error_event' 10
assert_result "SELECT count(*) FROM error_issue WHERE title = '[expired]'" 0

# A failure late in the transaction must undo the previous deletes.
db -c 'REVOKE UPDATE (title) ON error_issue FROM umami_retention'
if retention apply; then exit 1; fi
assert_result 'SELECT count(*) FROM website_event' 10
assert_result 'SELECT count(*) FROM retention_monthly_pageviews' 0
assert_result 'SELECT count(*) FROM error_event' 10
db -c 'GRANT UPDATE (title) ON error_issue TO umami_retention'

retention apply
retention apply
for table in website_event error_event event_data revenue session_data session_link session_replay session_replay_saved heatmap_event; do
  assert_result "SELECT count(*) FROM $table" 6
  assert_result "SELECT count(*) FROM $table WHERE website_id = 'ffffffff-ffff-ffff-ffff-ffffffffffff'" 2
done
assert_result "SELECT count(*) FROM website_event WHERE url_path = '/old'" 1
assert_result "SELECT count(*) FROM error_event WHERE message = 'old'" 1
assert_result "SELECT count(*) FROM error_issue WHERE title = '[expired]'" 4
assert_result "SELECT count(*) FROM error_issue WHERE title = 'inactive'" 1
assert_result "SELECT count(*) FROM error_issue WHERE title = 'recent'" 5
assert_result "SELECT count(*) FROM session WHERE browser = 'unused'" 1
assert_result "SELECT count(*) FROM session WHERE browser = 'reused'" 1
assert_result "SELECT count(*) FROM session WHERE browser = 'new'" 5
assert_result 'SELECT count(*) FROM session WHERE browser IS NULL AND created_at IS NULL' 4
assert_result 'SELECT count(*) FROM session' 11
assert_result 'SELECT count(*) FROM website_event e LEFT JOIN session s USING (session_id) WHERE s.session_id IS NULL' 0
assert_result 'SELECT count(*) FROM error_event e LEFT JOIN error_issue i USING (issue_id) WHERE i.issue_id IS NULL' 0
assert_result 'SELECT count(*) FROM error_rate_limit WHERE count = 42' 5

# Only one expired pageview per managed site, even after a second run.
assert_result 'SELECT count(*) FROM retention_monthly_pageviews' 4
assert_result "SELECT count(DISTINCT website_id) FROM retention_monthly_pageviews
  WHERE pageviews = 1 AND website_id <> 'ffffffff-ffff-ffff-ffff-ffffffffffff'" 4

# Cross midnight UTC, exclude a custom event, then add a late pageview to the same month.
db <<'SQL'
INSERT INTO website_event (website_id, session_id, event_id, visit_id, url_path, created_at, event_type)
SELECT website_id, session_id, gen_random_uuid(), gen_random_uuid(), path, recorded, kind
FROM session CROSS JOIN (VALUES
  ('/a', timestamptz '2001-02-01 01:59:59+02', 1),
  ('/b', timestamptz '2001-02-01 02:00:00+02', 1),
  ('/c', timestamptz '2001-02-15 12:00:00+02', 1),
  ('/d', timestamptz '2001-02-15 12:00:00+02', 2)
) AS samples(path, recorded, kind)
WHERE website_id = '41c7699a-0675-4f49-bcd0-3df47a66b6b1' AND browser = 'new';
SQL
retention apply
assert_result "SELECT pageviews FROM retention_monthly_pageviews WHERE month_start = '2001-01-01'" 1
assert_result "SELECT pageviews FROM retention_monthly_pageviews WHERE month_start = '2001-02-01'" 2
db -c "INSERT INTO website_event (website_id, session_id, event_id, visit_id, url_path, created_at)
  SELECT website_id, session_id, gen_random_uuid(), gen_random_uuid(), '/late', '2001-02-18 00:00:00+00'
  FROM session WHERE website_id = '41c7699a-0675-4f49-bcd0-3df47a66b6b1' AND browser = 'new'"
retention apply
retention apply
assert_result "SELECT pageviews FROM retention_monthly_pageviews
  WHERE website_id = '41c7699a-0675-4f49-bcd0-3df47a66b6b1' AND month_start = '2001-02-01'" 3
assert_result 'SELECT sum(pageviews) FROM retention_monthly_pageviews' 8
assert_result 'SELECT count(*) FROM website_event' 6
echo 'Umami retention passed'
