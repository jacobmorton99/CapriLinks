\set ON_ERROR_STOP on

-- Claim every run not already claimed by the two-session concurrency proof.
begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);

with claimed as materialized (
  select value
  from public.claim_profile_review_agent_runs(
    'development',
    'phase3-worker-remainder',
    25,
    180
  ) as claimed_row(value)
),
stored_runs as (
  insert into phase3_rehearsal.state (key, value)
  select
    'claimed_run:' || (value ->> 'profile_revision_id'),
    value ->> 'run_id'
  from claimed
  on conflict (key) do update
  set value = excluded.value
  returning key
)
insert into phase3_rehearsal.state (key, value)
select
  'lease:' || (value ->> 'profile_revision_id'),
  value ->> 'lease_token'
from claimed
on conflict (key) do update
set value = excluded.value;

commit;

do $$
begin
  if (
    select count(*)
    from public.profile_review_agent_runs
    where profile_revision_id::text like '93400000-%'
      and status = 'running'
      and attempt_count = 1
      and lease_token is not null
  ) <> 5 then
    raise exception 'Phase 3 workers did not claim all five runs exactly once';
  end if;

  if (
    select count(distinct lease_token)
    from public.profile_review_agent_runs
    where profile_revision_id::text like '93400000-%'
  ) <> 5 then
    raise exception 'Phase 3 workers produced a duplicate lease token';
  end if;

  if (
    select count(*)
    from phase3_rehearsal.state
    where key like 'lease:93400000-%'
  ) <> 5 then
    raise exception 'Phase 3 claim state did not retain all five lease tokens';
  end if;
end;
$$;

-- A token from tenant B cannot load a tenant A run.
begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
do $$
begin
  begin
    perform public.load_profile_review_agent_claimed_source(
      phase3_rehearsal.uuid_value(
        'run:93400000-0000-0000-0000-000000000001'
      ),
      phase3_rehearsal.uuid_value(
        'lease:93400000-0000-0000-0000-000000000006'
      )
    );
    raise exception 'A forged cross-tenant run/token pair loaded source data';
  exception
    when sqlstate '55000' then
      if sqlerrm <> 'Profile Review Agent lease unavailable' then
        raise;
      end if;
  end;
end;
$$;
commit;

-- Complete one providerless synthetic run. The fixture is shaped exactly like
-- independently validated application output; no network/provider is invoked.
begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);

select public.record_profile_review_agent_input(
  phase3_rehearsal.uuid_value(
    'run:93400000-0000-0000-0000-000000000001'
  ),
  phase3_rehearsal.uuid_value(
    'lease:93400000-0000-0000-0000-000000000001'
  ),
  public.load_profile_review_agent_claimed_source(
    phase3_rehearsal.uuid_value(
      'run:93400000-0000-0000-0000-000000000001'
    ),
    phase3_rehearsal.uuid_value(
      'lease:93400000-0000-0000-0000-000000000001'
    )
  ),
  '{
    "input_schema_version":"caprilinks.profile_review.model_input.v1",
    "verticals":["restoration"],
    "profile_fields":[
      {
        "ref":"/policies/0/value",
        "section":"policies",
        "label":"Pricing",
        "value_state":"present",
        "value":"Assessment required before total pricing."
      }
    ],
    "deterministic_findings":[
      {
        "finding_key":"phase3-human-confirmation",
        "code":"human_confirmation_needed",
        "issue_kind":"human_confirmation_required",
        "category":"policy",
        "severity":"warning",
        "primary_field_ref":"/policies/0/value",
        "related_field_refs":[]
      }
    ]
  }'::jsonb
);

select public.mark_profile_review_agent_provider_started(
  phase3_rehearsal.uuid_value(
    'run:93400000-0000-0000-0000-000000000001'
  ),
  phase3_rehearsal.uuid_value(
    'lease:93400000-0000-0000-0000-000000000001'
  )
);

select public.complete_profile_review_agent_run(
  phase3_rehearsal.uuid_value(
    'run:93400000-0000-0000-0000-000000000001'
  ),
  phase3_rehearsal.uuid_value(
    'lease:93400000-0000-0000-0000-000000000001'
  ),
  'gpt-5.6-terra',
  'resp_phase3_mock_success',
  'Synthetic validated output contained no model-only findings.',
  false,
  '[
    {
      "source":"deterministic",
      "code":"human_confirmation_needed",
      "issue_kind":"human_confirmation_required",
      "category":"policy",
      "severity":"warning",
      "vertical":"restoration",
      "title":"Confirm the assessment-based pricing policy",
      "explanation":"The supplied policy should be confirmed by a human reviewer.",
      "requested_correction":"Confirm that the assessment requirement is the intended policy.",
      "requires_human_confirmation":true,
      "primary_field_ref":"/policies/0/value",
      "related_field_refs":[],
      "evidence":[
        {
          "kind":"quoted_text",
          "field_ref":"/policies/0/value",
          "excerpt":"Assessment required before total pricing."
        }
      ]
    }
  ]'::jsonb,
  '{
    "assessment_summary":"Synthetic validated output contained no model-only findings.",
    "finding_limit_reached":false,
    "findings":[]
  }'::jsonb,
  120,
  0,
  40,
  10,
  170,
  25
);
commit;

-- Exercise a visible provider-rate-limit failure without calling a provider.
begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);

select public.record_profile_review_agent_input(
  phase3_rehearsal.uuid_value(
    'run:93400000-0000-0000-0000-000000000003'
  ),
  phase3_rehearsal.uuid_value(
    'lease:93400000-0000-0000-0000-000000000003'
  ),
  public.load_profile_review_agent_claimed_source(
    phase3_rehearsal.uuid_value(
      'run:93400000-0000-0000-0000-000000000003'
    ),
    phase3_rehearsal.uuid_value(
      'lease:93400000-0000-0000-0000-000000000003'
    )
  ),
  '{
    "input_schema_version":"caprilinks.profile_review.model_input.v1",
    "verticals":["hvac"],
    "profile_fields":[],
    "deterministic_findings":[]
  }'::jsonb
);

select public.mark_profile_review_agent_provider_started(
  phase3_rehearsal.uuid_value(
    'run:93400000-0000-0000-0000-000000000003'
  ),
  phase3_rehearsal.uuid_value(
    'lease:93400000-0000-0000-0000-000000000003'
  )
);

select public.fail_profile_review_agent_run(
  phase3_rehearsal.uuid_value(
    'run:93400000-0000-0000-0000-000000000003'
  ),
  phase3_rehearsal.uuid_value(
    'lease:93400000-0000-0000-0000-000000000003'
  ),
  'provider_rate_limit',
  'The mocked provider response was rate limited.',
  429,
  '{
    "stage":"provider_request",
    "code":"provider_rate_limit",
    "retryable":false,
    "attempt_number":1
  }'::jsonb
);
commit;

-- Expiration before provider start is safely reclaimed with a new token and
-- does not create another run or provider attempt.
insert into phase3_rehearsal.state (key, value)
select
  'old_lease:93400000-0000-0000-0000-000000000004',
  value
from phase3_rehearsal.state
where key = 'lease:93400000-0000-0000-0000-000000000004'
on conflict (key) do update
set value = excluded.value;

update public.profile_review_agent_runs
set
  leased_at = clock_timestamp() - interval '4 minutes',
  lease_expires_at = clock_timestamp() - interval '1 minute'
where id = phase3_rehearsal.uuid_value(
  'run:93400000-0000-0000-0000-000000000004'
);

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
with claimed as (
  select value
  from public.claim_profile_review_agent_runs(
    'development',
    'phase3-worker-recovery',
    1,
    180
  ) as claimed_row(value)
)
insert into phase3_rehearsal.state (key, value)
select
  'lease:' || (value ->> 'profile_revision_id'),
  value ->> 'lease_token'
from claimed
on conflict (key) do update
set value = excluded.value;

do $$
begin
  begin
    perform public.load_profile_review_agent_claimed_source(
      phase3_rehearsal.uuid_value(
        'run:93400000-0000-0000-0000-000000000004'
      ),
      phase3_rehearsal.uuid_value(
        'old_lease:93400000-0000-0000-0000-000000000004'
      )
    );
    raise exception 'Expired pre-recovery lease token remained usable';
  exception
    when sqlstate '55000' then
      if sqlerrm <> 'Profile Review Agent lease unavailable' then
        raise;
      end if;
  end;
end;
$$;

select public.cancel_profile_review_agent_run(
  phase3_rehearsal.uuid_value(
    'run:93400000-0000-0000-0000-000000000004'
  ),
  phase3_rehearsal.uuid_value(
    'lease:93400000-0000-0000-0000-000000000004'
  ),
  'worker_shutdown'
);
commit;

-- Expiration after the provider-start boundary is terminal and ambiguous.
begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.record_profile_review_agent_input(
  phase3_rehearsal.uuid_value(
    'run:93400000-0000-0000-0000-000000000005'
  ),
  phase3_rehearsal.uuid_value(
    'lease:93400000-0000-0000-0000-000000000005'
  ),
  public.load_profile_review_agent_claimed_source(
    phase3_rehearsal.uuid_value(
      'run:93400000-0000-0000-0000-000000000005'
    ),
    phase3_rehearsal.uuid_value(
      'lease:93400000-0000-0000-0000-000000000005'
    )
  ),
  '{
    "input_schema_version":"caprilinks.profile_review.model_input.v1",
    "verticals":["restoration"],
    "profile_fields":[],
    "deterministic_findings":[]
  }'::jsonb
);
select public.mark_profile_review_agent_provider_started(
  phase3_rehearsal.uuid_value(
    'run:93400000-0000-0000-0000-000000000005'
  ),
  phase3_rehearsal.uuid_value(
    'lease:93400000-0000-0000-0000-000000000005'
  )
);
commit;

update public.profile_review_agent_runs
set
  leased_at = clock_timestamp() - interval '4 minutes',
  lease_expires_at = clock_timestamp() - interval '1 minute'
where id = phase3_rehearsal.uuid_value(
  'run:93400000-0000-0000-0000-000000000005'
);

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
do $$
declare
  reconciled integer;
begin
  reconciled := public.reconcile_expired_profile_review_agent_runs(
    'development',
    25
  );
  if reconciled <> 1 then
    raise exception
      'Expected one ambiguous post-provider lease reconciliation, found %',
      reconciled;
  end if;
end;
$$;
commit;

-- Closing the database gate prevents the final provider-start transition and
-- the claimed run can be cancelled without any provider activity.
begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.record_profile_review_agent_input(
  phase3_rehearsal.uuid_value(
    'run:93400000-0000-0000-0000-000000000006'
  ),
  phase3_rehearsal.uuid_value(
    'lease:93400000-0000-0000-0000-000000000006'
  ),
  public.load_profile_review_agent_claimed_source(
    phase3_rehearsal.uuid_value(
      'run:93400000-0000-0000-0000-000000000006'
    ),
    phase3_rehearsal.uuid_value(
      'lease:93400000-0000-0000-0000-000000000006'
    )
  ),
  '{
    "input_schema_version":"caprilinks.profile_review.model_input.v1",
    "verticals":["restoration"],
    "profile_fields":[],
    "deterministic_findings":[]
  }'::jsonb
);
commit;

update public.profile_review_agent_settings
set shadow_enabled = false
where environment = 'development';

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
do $$
begin
  begin
    perform public.mark_profile_review_agent_provider_started(
      phase3_rehearsal.uuid_value(
        'run:93400000-0000-0000-0000-000000000006'
      ),
      phase3_rehearsal.uuid_value(
        'lease:93400000-0000-0000-0000-000000000006'
      )
    );
    raise exception 'Closed database gate unexpectedly allowed provider start';
  exception
    when sqlstate '55000' then
      if sqlerrm <> 'Profile Review Agent shadow gate is disabled' then
        raise;
      end if;
  end;
end;
$$;

select public.cancel_profile_review_agent_run(
  phase3_rehearsal.uuid_value(
    'run:93400000-0000-0000-0000-000000000006'
  ),
  phase3_rehearsal.uuid_value(
    'lease:93400000-0000-0000-0000-000000000006'
  ),
  'gate_disabled'
);
commit;

-- A platform manager sees the old run as stale and every read is audited.
begin;
set local role authenticated;
set local search_path = public, extensions, phase3_rehearsal, pg_catalog;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config(
  'request.jwt.claim.sub',
  '93000000-0000-0000-0000-000000000001',
  true
);
do $$
declare
  detail jsonb;
begin
  detail := public.get_profile_review_agent_run(
    phase3_rehearsal.uuid_value(
      'run:93400000-0000-0000-0000-000000000001'
    )
  );
  if detail #>> '{run,is_stale}' <> 'true' then
    raise exception 'Older successful run was not reported as stale';
  end if;

  begin
    perform public.record_profile_review_agent_disposition(
      phase3_rehearsal.uuid_value(
        'run:93400000-0000-0000-0000-000000000001'
      ),
      '93999999-9999-4999-8999-999999999998',
      'dismissed',
      'Synthetic forged-finding isolation probe.',
      null
    );
    raise exception 'A forged finding identifier accepted a disposition';
  exception
    when sqlstate 'P0002' then
      if sqlerrm <> 'Profile Review Agent resource unavailable' then
        raise;
      end if;
  end;
end;
$$;
commit;

-- An organization owner cannot read either a real or forged run identifier.
begin;
set local role authenticated;
set local search_path = public, extensions, phase3_rehearsal, pg_catalog;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config(
  'request.jwt.claim.sub',
  '93000000-0000-0000-0000-000000000002',
  true
);
do $$
begin
  begin
    perform public.get_profile_review_agent_run(
      phase3_rehearsal.uuid_value(
        'run:93400000-0000-0000-0000-000000000001'
      )
    );
    raise exception 'Customer read a real Profile Review Agent run';
  exception
    when insufficient_privilege then
      if sqlerrm <> 'Profile Review Agent resource unavailable' then
        raise;
      end if;
  end;

  begin
    perform public.get_profile_review_agent_run(
      '93999999-9999-9999-9999-999999999999'
    );
    raise exception 'Customer distinguished a forged Profile Review Agent run';
  exception
    when insufficient_privilege then
      if sqlerrm <> 'Profile Review Agent resource unavailable' then
        raise;
      end if;
  end;
end;
$$;
commit;

select 'PHASE3_RUNTIME_LIFECYCLE_OK' as result;
