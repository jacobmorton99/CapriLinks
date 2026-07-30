\set ON_ERROR_STOP on

do $$
declare
  name_before text;
  hash_before text;
  name_after text;
  hash_after text;
begin
  name_before := public.profile_review_agent_input_material_jsonb(
    'a3a40000-0000-0000-0000-000000000005'
  ) ->> 'business_name';
  hash_before := public.compute_profile_review_agent_input_sha256(
    'a3a40000-0000-0000-0000-000000000005'
  );

  if name_before <> 'Submitted Revision Name' then
    raise exception 'Precondition failed: expected the submitted revision name before mutation, found %', name_before;
  end if;

  update public.business_ai_profiles
  set business_name = 'Mutated Live Name Should Not Leak'
  where id = 'a3a30000-0000-0000-0000-000000000005';

  name_after := public.profile_review_agent_input_material_jsonb(
    'a3a40000-0000-0000-0000-000000000005'
  ) ->> 'business_name';
  hash_after := public.compute_profile_review_agent_input_sha256(
    'a3a40000-0000-0000-0000-000000000005'
  );

  if name_after <> 'Submitted Revision Name' then
    raise exception 'Mutable-profile business_name leaked into the Profile Review Agent input material: %', name_after;
  end if;

  if hash_after <> hash_before then
    raise exception 'Mutating the live profile business_name changed the frozen review input snapshot hash';
  end if;
end;
$$;

select 'PHASE3A_MUTABLE_NAME_GUARD_OK' as result;
