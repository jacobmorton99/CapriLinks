-- Phase 5.1: adds the "ai_front_desk_manage" admin capability backing
-- lib/auth/admin-permissions.ts (routes /admin/ai-front-desk to platform_admin,
-- operations, and support). See 202606160012/202606160013 for the identical
-- communication_manage precedent — the Postgres admin_capability enum must be
-- updated in its own isolated migration (ALTER TYPE ... ADD VALUE cannot be
-- referenced in the same transaction it is added in); the next migration
-- updates has_admin_capability() to use it.

alter type public.admin_capability add value if not exists 'ai_front_desk_manage';
