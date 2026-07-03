-- Phase 5.2: automatically refresh AI knowledge sources right after a profile
-- revision is approved (requirement 6: "automatic after profile approval if
-- clean" — this is a pure, local recompute with no external calls, so it is
-- safe to run inline). A sync failure must never block the approval itself,
-- so it is wrapped in its own exception handler.

create or replace function public.approve_business_ai_profile_revision(revision_id uuid)
returns public.business_ai_profile_revisions
language plpgsql security definer set search_path = public
as $$
declare approved_revision public.business_ai_profile_revisions; score integer;
begin
  if not public.is_platform_operator() then raise exception 'Platform operations access required'; end if;
  select * into approved_revision from public.business_ai_profile_revisions where id = revision_id for update;
  if approved_revision.id is null then raise exception 'Profile revision not found'; end if;
  if approved_revision.status <> 'in_review' then raise exception 'Only submitted revisions can be approved'; end if;
  update public.business_ai_profile_revisions set status = 'superseded'
  where business_ai_profile_id = approved_revision.business_ai_profile_id and status = 'approved'
    and id <> (select current_revision_id from public.business_ai_profiles where id = approved_revision.business_ai_profile_id);
  update public.business_ai_profile_revisions
  set status = 'approved', approved_by = auth.uid(), approved_at = now(), reviewed_by = auth.uid(), reviewed_at = now(), rejection_reason = null
  where id = revision_id returning * into approved_revision;
  score := public.calculate_profile_completeness(approved_revision);
  update public.business_ai_profiles
  set approved_revision_id = approved_revision.id, working_revision_id = approved_revision.id,
      status = 'activation_pending', profile_strength = score, profile_health = public.profile_health_for_score(score)
  where id = approved_revision.business_ai_profile_id;
  insert into public.managed_activations (organization_id, location_id, business_ai_profile_id, profile_revision_id, status, owner_user_id, profile_health_score)
  values (approved_revision.organization_id, approved_revision.location_id, approved_revision.business_ai_profile_id, approved_revision.id, 'activation_pending', auth.uid(), score)
  on conflict (business_ai_profile_id) do update set profile_revision_id = excluded.profile_revision_id, status = 'activation_pending', owner_user_id = excluded.owner_user_id, profile_health_score = excluded.profile_health_score, updated_at = now();
  insert into public.audit_logs (organization_id, location_id, actor_user_id, action, entity_type, entity_id)
  values (approved_revision.organization_id, approved_revision.location_id, auth.uid(), 'profile_revision.approved', 'business_ai_profile_revision', approved_revision.id);
  begin
    perform public.sync_ai_knowledge_sources(approved_revision.organization_id, approved_revision.location_id);
  exception when others then
    -- Knowledge sync is a derived, recoverable cache. It can always be
    -- regenerated manually later; it must never roll back an approval.
    null;
  end;
  return approved_revision;
end;
$$;
