# Phase 1 Foundation

## Implemented Boundaries

- Ordered database migrations are the schema source of truth.
- Platform roles and organization roles are separate.
- Organizations do not store package or plan state.
- Subscriptions own plan, status, billing period, and entitlements.
- Business AI Profiles use immutable numbered revisions.
- Managed activations and activated services require an approved revision.
- Tenant access is enforced through organization and location membership helpers.
- Platform operations records have dedicated typed tables.
- Customer and admin application routes require an authenticated authorization context.

## Provider Integrations Deferred

OpenAI, Anthropic, Twilio, Stripe, n8n, LangGraph, Resend, Firecrawl, and PostHog are intentionally not connected in Phase 1. Integration records store configuration metadata and secret references, never raw provider secrets.

## Manual Verification

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test
npm.cmd run build
```

When Supabase CLI is available:

```powershell
supabase db reset
supabase gen types typescript --local | Set-Content -Encoding utf8 lib\supabase\database.types.ts
npm.cmd run test
```

