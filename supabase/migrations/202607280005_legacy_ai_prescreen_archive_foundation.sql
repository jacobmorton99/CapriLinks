-- Locked preservation layer for legacy business_ai_profile_revisions.ai_prescreen
-- values. Copy/verify/clear is deliberately performed by the following
-- migration so verification-failure behavior can be rehearsed independently.

create table if not exists public.profile_review_agent_legacy_archive_batches (
  id uuid primary key default gen_random_uuid(),
  migration_version text not null
    default '202607280006',
  status text not null default 'copying',
  source_count bigint not null default 0,
  archive_count bigint,
  source_digest text not null,
  archive_digest text,
  started_at timestamptz not null default clock_timestamp(),
  verified_at timestamptz,
  cleared_at timestamptz,
  completed_at timestamptz,
  constraint profile_review_agent_legacy_batches_status_check
    check (status in ('copying', 'verified', 'completed')),
  constraint profile_review_agent_legacy_batches_count_check check (
    source_count >= 0
    and (archive_count is null or archive_count >= 0)
  ),
  constraint profile_review_agent_legacy_batches_source_digest_check
    check (source_digest ~ '^[0-9a-f]{64}$'),
  constraint profile_review_agent_legacy_batches_archive_digest_check
    check (archive_digest is null or archive_digest ~ '^[0-9a-f]{64}$'),
  constraint profile_review_agent_legacy_batches_lifecycle_check check (
    (
      status = 'copying'
      and archive_count is null
      and archive_digest is null
      and verified_at is null
      and cleared_at is null
      and completed_at is null
    )
    or (
      status = 'verified'
      and archive_count is not null
      and archive_digest is not null
      and archive_count = source_count
      and archive_digest = source_digest
      and verified_at is not null
      and cleared_at is null
      and completed_at is null
    )
    or (
      status = 'completed'
      and archive_count is not null
      and archive_digest is not null
      and archive_count = source_count
      and archive_digest = source_digest
      and verified_at is not null
      and cleared_at is not null
      and completed_at is not null
      and completed_at >= cleared_at
      and cleared_at >= verified_at
    )
  )
);

create index if not exists profile_review_agent_legacy_batches_status_idx
  on public.profile_review_agent_legacy_archive_batches(status, started_at, id);

create table if not exists public.profile_review_agent_legacy_results (
  archive_batch_id uuid not null,
  source_revision_id uuid not null,
  business_ai_profile_id uuid not null,
  organization_id uuid not null,
  location_id uuid not null,
  revision_version integer not null,
  revision_status text not null,
  revision_created_at timestamptz not null,
  revision_updated_at timestamptz not null,
  revision_submitted_at timestamptz,
  revision_reviewed_at timestamptz,
  source_checked_at text,
  source_provider text,
  source_model text,
  source_engine_version text,
  source_rules_version text,
  legacy_result jsonb not null,
  source_payload_sha256 text not null,
  archived_at timestamptz not null default clock_timestamp(),
  primary key (archive_batch_id, source_revision_id),
  constraint profile_review_agent_legacy_results_batch_fk
    foreign key (archive_batch_id)
    references public.profile_review_agent_legacy_archive_batches(id)
    on delete restrict,
  constraint profile_review_agent_legacy_results_version_check
    check (revision_version > 0),
  constraint profile_review_agent_legacy_results_hash_check
    check (source_payload_sha256 ~ '^[0-9a-f]{64}$')
);

create index if not exists profile_review_agent_legacy_results_source_idx
  on public.profile_review_agent_legacy_results(source_revision_id);

create index if not exists profile_review_agent_legacy_results_tenant_idx
  on public.profile_review_agent_legacy_results(
    organization_id,
    location_id,
    source_revision_id
  );

create or replace function public.protect_profile_review_agent_legacy_batch()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if tg_op = 'DELETE' then
    raise exception using
      errcode = '55000',
      message = 'Legacy AI pre-screen archive batches are immutable';
  end if;

  if (
    to_jsonb(new) - array[
      'status',
      'archive_count',
      'archive_digest',
      'verified_at',
      'cleared_at',
      'completed_at'
    ]
  ) is distinct from (
    to_jsonb(old) - array[
      'status',
      'archive_count',
      'archive_digest',
      'verified_at',
      'cleared_at',
      'completed_at'
    ]
  ) then
    raise exception using
      errcode = '55000',
      message = 'Legacy AI pre-screen archive batch identity is immutable';
  end if;

  if old.status = 'copying' and new.status = 'verified' then
    return new;
  end if;
  if old.status = 'verified' and new.status = 'completed' then
    return new;
  end if;

  raise exception using
    errcode = '55000',
    message = 'Invalid legacy AI pre-screen archive transition';
end;
$$;

drop trigger if exists protect_profile_review_agent_legacy_batch
  on public.profile_review_agent_legacy_archive_batches;
create trigger protect_profile_review_agent_legacy_batch
before update or delete on public.profile_review_agent_legacy_archive_batches
for each row execute function public.protect_profile_review_agent_legacy_batch();

drop trigger if exists reject_profile_review_agent_legacy_batches_truncate
  on public.profile_review_agent_legacy_archive_batches;
create trigger reject_profile_review_agent_legacy_batches_truncate
before truncate on public.profile_review_agent_legacy_archive_batches
for each statement execute function public.reject_profile_review_agent_truncate();

drop trigger if exists protect_profile_review_agent_legacy_results
  on public.profile_review_agent_legacy_results;
create trigger protect_profile_review_agent_legacy_results
before update or delete or truncate on public.profile_review_agent_legacy_results
for each statement execute function public.reject_profile_review_agent_history_mutation();

create or replace function public.archive_legacy_ai_prescreen_results()
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
  source_row_count bigint;
  source_aggregate_digest text;
  archive_row_count bigint;
  archive_aggregate_digest text;
  batch_id uuid;
begin
  perform pg_advisory_xact_lock(
    hashtextextended('caprilinks.profile_review_agent.legacy_ai_prescreen_archive', 0)
  );

  with source_rows as (
    select
      revision.id,
      encode(
        extensions.digest(
          convert_to(revision.ai_prescreen::text, 'UTF8'),
          'sha256'
        ),
        'hex'
      ) as payload_sha256
    from public.business_ai_profile_revisions revision
    where revision.ai_prescreen is not null
  )
  select
    count(*)::bigint,
    encode(
      extensions.digest(
        convert_to(
          coalesce(
            string_agg(
              source_rows.id::text || ':' || source_rows.payload_sha256,
              E'\n'
              order by source_rows.id::text
            ),
            ''
          ),
          'UTF8'
        ),
        'sha256'
      ),
      'hex'
    )
    into source_row_count, source_aggregate_digest
  from source_rows;

  if source_row_count = 0 then
    select candidate.id
      into batch_id
    from public.profile_review_agent_legacy_archive_batches candidate
    where candidate.status = 'completed'
    order by candidate.completed_at desc, candidate.id
    limit 1;

    if batch_id is not null then
      return batch_id;
    end if;
  else
    select candidate.id
      into batch_id
    from public.profile_review_agent_legacy_archive_batches candidate
    where candidate.status in ('verified', 'completed')
      and candidate.source_count = source_row_count
      and candidate.archive_count = source_row_count
      and candidate.source_digest = source_aggregate_digest
      and candidate.archive_digest = source_aggregate_digest
      and not exists (
        select 1
        from public.business_ai_profile_revisions source_revision
        where source_revision.ai_prescreen is not null
          and not exists (
            select 1
            from public.profile_review_agent_legacy_results archived
            where archived.archive_batch_id = candidate.id
              and archived.source_revision_id = source_revision.id
              and archived.business_ai_profile_id =
                source_revision.business_ai_profile_id
              and archived.organization_id = source_revision.organization_id
              and archived.location_id = source_revision.location_id
              and archived.revision_version = source_revision.version_number
              and archived.legacy_result is not distinct from
                source_revision.ai_prescreen
              and archived.source_payload_sha256 = encode(
                extensions.digest(
                  convert_to(source_revision.ai_prescreen::text, 'UTF8'),
                  'sha256'
                ),
                'hex'
              )
              and archived.source_payload_sha256 = encode(
                extensions.digest(
                  convert_to(archived.legacy_result::text, 'UTF8'),
                  'sha256'
                ),
                'hex'
              )
          )
      )
    order by candidate.verified_at desc, candidate.id
    limit 1;

    if batch_id is not null then
      return batch_id;
    end if;
  end if;

  insert into public.profile_review_agent_legacy_archive_batches (
    status,
    source_count,
    source_digest
  ) values (
    'copying',
    source_row_count,
    source_aggregate_digest
  )
  returning id into batch_id;

  insert into public.profile_review_agent_legacy_results (
    archive_batch_id,
    source_revision_id,
    business_ai_profile_id,
    organization_id,
    location_id,
    revision_version,
    revision_status,
    revision_created_at,
    revision_updated_at,
    revision_submitted_at,
    revision_reviewed_at,
    source_checked_at,
    source_provider,
    source_model,
    source_engine_version,
    source_rules_version,
    legacy_result,
    source_payload_sha256
  )
  select
    batch_id,
    revision.id,
    revision.business_ai_profile_id,
    revision.organization_id,
    revision.location_id,
    revision.version_number,
    revision.status::text,
    revision.created_at,
    revision.updated_at,
    revision.submitted_at,
    revision.reviewed_at,
    coalesce(
      revision.ai_prescreen ->> 'checked_at',
      revision.ai_prescreen ->> 'created_at'
    ),
    revision.ai_prescreen ->> 'provider',
    revision.ai_prescreen ->> 'model',
    coalesce(
      revision.ai_prescreen ->> 'engine_version',
      revision.ai_prescreen ->> 'version'
    ),
    revision.ai_prescreen ->> 'rules_version',
    revision.ai_prescreen,
    encode(
      extensions.digest(
        convert_to(revision.ai_prescreen::text, 'UTF8'),
        'sha256'
      ),
      'hex'
    )
  from public.business_ai_profile_revisions revision
  where revision.ai_prescreen is not null
  order by revision.id;

  select count(*)::bigint
    into archive_row_count
  from public.profile_review_agent_legacy_results archived
  where archived.archive_batch_id = batch_id;

  with archive_rows as (
    select
      archived.source_revision_id,
      archived.source_payload_sha256
    from public.profile_review_agent_legacy_results archived
    where archived.archive_batch_id = batch_id
  )
  select encode(
    extensions.digest(
      convert_to(
        coalesce(
          string_agg(
            archive_rows.source_revision_id::text
              || ':' || archive_rows.source_payload_sha256,
            E'\n'
            order by archive_rows.source_revision_id::text
          ),
          ''
        ),
        'UTF8'
      ),
      'sha256'
    ),
    'hex'
  )
  into archive_aggregate_digest
  from archive_rows;

  if archive_row_count <> source_row_count
    or archive_aggregate_digest is distinct from source_aggregate_digest
    or exists (
      select 1
      from public.business_ai_profile_revisions source_revision
      where source_revision.ai_prescreen is not null
        and not exists (
          select 1
          from public.profile_review_agent_legacy_results archived
          where archived.archive_batch_id = batch_id
            and archived.source_revision_id = source_revision.id
            and archived.business_ai_profile_id =
              source_revision.business_ai_profile_id
            and archived.organization_id = source_revision.organization_id
            and archived.location_id = source_revision.location_id
            and archived.revision_version = source_revision.version_number
            and archived.revision_status = source_revision.status::text
            and archived.revision_created_at = source_revision.created_at
            and archived.revision_updated_at = source_revision.updated_at
            and archived.revision_submitted_at is not distinct from
              source_revision.submitted_at
            and archived.revision_reviewed_at is not distinct from
              source_revision.reviewed_at
            and archived.legacy_result is not distinct from
              source_revision.ai_prescreen
            and archived.source_payload_sha256 = encode(
              extensions.digest(
                convert_to(source_revision.ai_prescreen::text, 'UTF8'),
                'sha256'
              ),
              'hex'
            )
            and archived.source_payload_sha256 = encode(
              extensions.digest(
                convert_to(archived.legacy_result::text, 'UTF8'),
                'sha256'
              ),
              'hex'
            )
        )
    ) then
    raise exception using
      errcode = '55000',
      message = 'Legacy ai_prescreen archive verification failed';
  end if;

  update public.profile_review_agent_legacy_archive_batches
  set
    status = 'verified',
    archive_count = archive_row_count,
    archive_digest = archive_aggregate_digest,
    verified_at = clock_timestamp()
  where id = batch_id
    and status = 'copying';

  if not found then
    raise exception using
      errcode = '55000',
      message = 'Legacy ai_prescreen archive batch could not be verified';
  end if;

  return batch_id;
end;
$$;

alter table public.profile_review_agent_legacy_archive_batches
  enable row level security;
alter table public.profile_review_agent_legacy_archive_batches
  force row level security;
alter table public.profile_review_agent_legacy_results
  enable row level security;
alter table public.profile_review_agent_legacy_results
  force row level security;

revoke all on table public.profile_review_agent_legacy_archive_batches
  from public, anon, authenticated, service_role;
revoke all on table public.profile_review_agent_legacy_results
  from public, anon, authenticated, service_role;
revoke all on function public.archive_legacy_ai_prescreen_results()
  from public, anon, authenticated, service_role;

comment on table public.profile_review_agent_legacy_results is
  'Locked integrity-preserving archive of legacy customer-visible ai_prescreen values; never read by the new agent.';
