-- lib/auth/admin-permissions.ts already defines a "communication_manage" admin
-- capability (mapped to platform_admin/operations/support, routing /admin/communications)
-- but the public.admin_capability Postgres enum was never updated to match, so
-- has_admin_capability('communication_manage') fails with an invalid enum value at the
-- database layer. middleware.ts has silently relied on its has_admin_capability RPC
-- failing and falling back to a direct user_platform_roles query ever since. This
-- migration closes that gap so the RPC works directly, as Phase 4's test-message
-- action requires.
--
-- Additive-only: ALTER TYPE ... ADD VALUE never removes existing values, and per
-- Postgres restrictions the new value cannot be referenced in the same transaction
-- it is added in — that reference lives in the next migration file.

alter type public.admin_capability add value if not exists 'communication_manage';
