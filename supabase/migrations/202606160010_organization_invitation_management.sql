-- Phase 3: user invitation / team management app-layer support.
-- The invitation table and create/accept/revoke RPCs already exist
-- (202606140001_portal_data_authorization_hardening.sql). This migration adds the
-- two read RPCs the customer Settings UI needs: a capability-gated invitation list
-- (organization_invitations has no direct authenticated grants) and a member
-- identity lookup so the UI can show names/emails instead of raw user_id values.

-- ─── LIST PENDING/HISTORICAL INVITATIONS ──────────────────────────────────────

create or replace function public.list_organization_invitations(target_organization_id uuid)
returns table (
  id uuid,
  email text,
  role public.organization_role,
  status public.organization_invitation_status,
  invited_by uuid,
  expires_at timestamptz,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_organization_capability(target_organization_id, null, 'invite_users') then
    raise exception 'Organization invitation access required';
  end if;

  return query
  select
    invitation.id,
    invitation.email,
    invitation.role,
    invitation.status,
    invitation.invited_by,
    invitation.expires_at,
    invitation.created_at
  from public.organization_invitations invitation
  where invitation.organization_id = target_organization_id
  order by invitation.created_at desc;
end;
$$;

-- ─── MEMBER IDENTITY LOOKUP ────────────────────────────────────────────────────
-- user_profiles RLS only allows self-read, so teammates cannot see each other's
-- name/email through a direct select. This mirrors list_assignable_communication_members:
-- security definer, scoped to the caller's organization membership.

create or replace function public.list_organization_member_identities(target_organization_id uuid)
returns table (
  user_id uuid,
  email text,
  full_name text,
  role public.organization_role,
  status public.membership_status,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_org_member(target_organization_id) then
    raise exception 'Organization membership required';
  end if;

  return query
  select
    membership.user_id,
    profile.email,
    profile.full_name,
    membership.role,
    membership.status,
    membership.created_at
  from public.organization_memberships membership
  left join public.user_profiles profile on profile.id = membership.user_id
  where membership.organization_id = target_organization_id
  order by membership.created_at;
end;
$$;

revoke all on function public.list_organization_invitations(uuid) from public, anon;
revoke all on function public.list_organization_member_identities(uuid) from public, anon;
grant execute on function public.list_organization_invitations(uuid) to authenticated, service_role;
grant execute on function public.list_organization_member_identities(uuid) to authenticated, service_role;
