# Portal Data and Authorization

## Tenant Capabilities

| Capability | Owner | Admin | Manager | Staff |
| --- | --- | --- | --- | --- |
| Reply to communications | Yes | Yes | Assigned locations | Assigned locations |
| Assign conversations | Yes | Yes | Assigned locations | No |
| Manage leads | Yes | Yes | Assigned locations | Assigned locations |
| Manage tasks | Yes | Yes | Assigned locations | Assigned locations |
| Invite users | Yes | Yes, except administrators | No | No |
| Change organization settings | Yes | Yes | No | No |

Database RLS is authoritative. `lib/auth/permissions.ts` mirrors the same matrix for UI behavior only.

## Platform Capabilities

- `platform_admin`: every admin capability.
- `operations`: every current operational admin capability.
- `support`: tenant directory, support, reliability, platform health, and customer health.
- `billing_admin`: tenant directory and subscription management.
- `analyst`: analytics, platform health, and customer health without tenant-directory PII.

Every `/admin` domain is mapped to one capability in `lib/auth/admin-permissions.ts` and enforced by middleware through `has_admin_capability`.

## Invitation Security

- PostgreSQL stores only a SHA-256 token hash.
- Raw invitation tokens must be generated and delivered by a future server-only workflow.
- No email provider is connected in this phase.
- Manager and staff invitations require explicit location scopes.
- Invitation acceptance requires an authenticated user whose email matches the invitation.
- Existing active or disabled memberships cannot be overwritten through an invitation.
