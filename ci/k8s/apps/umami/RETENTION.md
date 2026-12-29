# Umami retention

The [CronJob](retention-cronjob.yaml) ships **suspended in preview mode**. Deploying
it alone neither creates a database login nor enables deletion. Only activate it
after separately approving the database changes and the first cleanup.

## Scope

[retention.sql](retention.sql) targets the four listed website IDs for www, exp,
docs and static in PostgreSQL. Recheck these against the deployed tracker IDs,
especially the exp build variable. Recheck the [Umami 3.5.1 schema](https://github.com/umami-software/umami/blob/v3.5.1/prisma/schema.prisma)
and [error writes](https://github.com/umami-software/umami/blob/v3.5.1/src/queries/sql/errors/store.ts)
before upgrading Umami. This job does not cover ClickHouse or backups.

- Error events expire 30 days after server receipt. Old issues without remaining
  events are deleted. For recurring issues the first message in the title is
  replaced with `[expired]`. Recent events and grouping state remain available.
- Individual analytics expire 90 days after `created_at` in UTC. Event
  properties and revenue expire with their parent at the latest. The job also
  removes old session properties, identity links, heatmaps, replay chunks and
  saved entries.
  A reused session keeps only its website and session IDs until the remaining
  activity expires. Unreferenced sessions with a null timestamp are removed.
- The daily run at 02:17 UTC processes records strictly older than the cutoffs.
  Allow up to one scheduling interval after a cutoff. A failed run leaves the
  previous data intact if the transaction aborts before commit. Check failed
  Jobs and the last successful run daily.

## Monthly pageviews

Each cleanup adds the [pageviews](https://github.com/umami-software/umami/blob/v3.5.1/src/lib/constants.ts#L121-L127)
(`event_type = 1`) it removes to `public.retention_monthly_pageviews`. This
table keeps only the website ID, first day of the UTC calendar month and
pageview count. These totals have no expiry. No visitor IDs, URLs or other
dimensions are stored. Existing rate-limit counters remain untouched.

The totals and deletions commit together. A retry counts only newly removed
events. The month crossing the 90-day cutoff will be partial until its last
events expire. Earlier deletions cannot be reconstructed. Umami's dashboard
still queries the raw events and will lose that history. To inspect expired
pageviews separately, query the table as an authorized database operator.

```sql
SELECT website_id, month_start, pageviews
FROM public.retention_monthly_pageviews
ORDER BY website_id, month_start;
```

## Operating limits

Before enabling cleanup, check for missing or incorrect timestamps. Analytics
rows with a null `created_at` cannot expire by age. They can still be removed
with an expired parent event or as unreferenced sessions. Review any such
legacy data separately. The cleanup locks the two error tables against writes
while it processes them, so collection can briefly stall across all sites.

## Prepare and preview

1. Test the exact deployment with Kustomize and an isolated PostgreSQL 16
   installation with pgcrypto, initdb, pg_ctl and psql. Run as a non-root user.
   The fixture uses a fresh private socket and all 27 upstream migrations.

   ```sh
   kustomize build ci/k8s/clusters/production > /dev/null
   bash ci/scripts/umami-retention.test.sh /path/to/umami-v3.5.1/prisma/migrations
   ```

2. In an authorized administrator psql session on database `umami`, run
   `\i ci/k8s/apps/umami/retention-role.sql` once to create the role and monthly
   totals table. Set a unique password with
   `\password umami_retention`. The role can delete from the listed tables
   across websites. The SQL limits cleanup to the four IDs. Protect this
   credential separately from the Umami app and PostgreSQL owner credentials.
3. Provision a SOPS-encrypted Secret named `umami-retention` in
   `com-ermnvldmr` with key `password`. Use a matching `*secret*.yaml` filename
   under this directory and add the encrypted file to `kustomization.yaml`.
   Never put a plaintext password in Git, command arguments or logs.
4. After the suspended preview manifest has reconciled, confirm the live args
   include `mode=preview` before creating a manual Job. A manual Job ignores
   suspension and **will delete data** if the template already says `mode=apply`.

   ```sh
   kubectl -n com-ermnvldmr get cronjob umami-retention -o jsonpath='{.spec.jobTemplate.spec.template.spec.containers[0].args}'
   kubectl -n com-ermnvldmr create job umami-retention-preview --from=cronjob/umami-retention
   kubectl -n com-ermnvldmr wait --for=condition=complete --timeout=310s job/umami-retention-preview
   kubectl -n com-ermnvldmr logs job/umami-retention-preview
   ```

   Review the candidate counts and final `ROLLBACK`. Preview uses temporary
   views and never changes data or counters. For further previews use a fresh Job
   name. Check available disk space and expected write load before a large first
   cleanup. Confirm backup expiry and recovery procedures separately.

## Enable and verify

After approval, change `mode=preview` to `mode=apply` and `suspend: true` to
`suspend: false` together in the CronJob through GitOps. A missed run within
30 minutes may start immediately. Verify the next Job completed and its logs
show the expected counts and `COMMIT`. To recheck remaining candidates, run
`psql -X -w -v mode=preview -f ci/k8s/apps/umami/retention.sql` with a secure
connection as `umami_retention` on the same database.

To pause, restore suspension and preview mode. This does not cancel an active
Job or undo committed deletions. The database transaction aborts on a SQL
error, a lock wait over two seconds or a statement over 60 seconds. The Job
deadline is five minutes. Investigate failures before resuming.
