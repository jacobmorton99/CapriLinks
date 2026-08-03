-- AI-authored messages are runtime output, not merely profile-linked records.
-- Bind every new AI message to the exact currently active profile revision and
-- active Pro service; caller-supplied UUIDs alone are never authority.

create or replace function public.enforce_active_ai_message_revision()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and old.actor_type = 'ai_agent' then
    if new.actor_type <> old.actor_type
       or new.organization_id <> old.organization_id
       or new.location_id <> old.location_id
       or new.conversation_id <> old.conversation_id
       or new.business_ai_profile_id is distinct from old.business_ai_profile_id
       or new.profile_revision_id is distinct from old.profile_revision_id
    then
      raise exception 'AI message provenance is immutable';
    end if;
  end if;

  if new.actor_type <> 'ai_agent' then
    return new;
  end if;

  -- Preserve the table check's stable SQLSTATE/message for missing linkage.
  -- Once both identifiers exist, this trigger provides the stronger runtime
  -- authority check below.
  if new.business_ai_profile_id is null or new.profile_revision_id is null then
    return new;
  end if;

  if not exists (
    select 1
    from public.business_ai_profiles profile
    join public.business_ai_profile_revisions revision
      on revision.id = new.profile_revision_id
     and revision.business_ai_profile_id = profile.id
     and revision.organization_id = profile.organization_id
     and revision.location_id = profile.location_id
    join public.managed_activations activation
      on activation.business_ai_profile_id = profile.id
     and activation.organization_id = profile.organization_id
     and activation.location_id = profile.location_id
     and activation.active_profile_revision_id = revision.id
    join public.activated_services service
      on service.business_ai_profile_id = profile.id
     and service.profile_revision_id = revision.id
     and service.organization_id = profile.organization_id
     and service.location_id = profile.location_id
     and service.service_type = 'ai_front_desk'
     and service.status = 'active'
    join public.conversations conversation
      on conversation.id = new.conversation_id
     and conversation.organization_id = profile.organization_id
     and conversation.location_id = profile.location_id
     and conversation.business_ai_profile_id = profile.id
    where profile.id = new.business_ai_profile_id
      and profile.organization_id = new.organization_id
      and profile.location_id = new.location_id
      and profile.current_revision_id = revision.id
  ) or not public.check_entitlement(
    new.organization_id,
    'ai_front_desk',
    new.location_id
  ) then
    raise exception 'AI-authored messages require the exact active profile revision and Pro service';
  end if;

  return new;
end;
$$;

drop trigger if exists enforce_active_ai_message_revision on public.messages;
create trigger enforce_active_ai_message_revision
before insert or update of
  actor_type,
  organization_id,
  location_id,
  conversation_id,
  business_ai_profile_id,
  profile_revision_id
on public.messages
for each row execute function public.enforce_active_ai_message_revision();

revoke all on function public.enforce_active_ai_message_revision()
  from public, anon, authenticated;
