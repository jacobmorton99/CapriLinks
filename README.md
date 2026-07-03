# Business AI Control Center

Multi-tenant SaaS foundation for business communication, Business AI Profiles, locations, subscriptions, activation, and internal platform operations.

## Stack

- Next.js 15, React 19, TypeScript, Tailwind CSS
- Supabase Auth and PostgreSQL
- PostgreSQL Row Level Security

## Database Source Of Truth

The ordered files in `supabase/migrations` are authoritative. `supabase/schema.sql` is only a compatibility notice and must not receive schema changes.

```text
202606120001_extensions_and_enums.sql
202606120002_identity_and_tenancy.sql
202606120003_profiles_subscriptions_and_activation.sql
202606120004_customer_operations.sql
202606120005_platform_operations.sql
202606120006_functions_and_rls.sql
202606120007_api_privileges.sql
202606120008_profile_status_enums.sql
202606120009_profile_vertical_slice.sql
202606120010_profile_runtime_separation.sql
202606120011_restore_api_access.sql
202606130001_harden_anonymous_api_access.sql
202606130002_communications_runtime_phase1.sql
202606130003_communications_runtime_phase2.sql
202606130004_communications_runtime_phase3.sql
202606130005_communications_runtime_hardening.sql
202606130006_sms_outbound_safety_gate.sql
202606140001_portal_data_authorization_hardening.sql
```

Apply locally after installing the Supabase CLI:

```powershell
supabase start
supabase db reset
supabase test db
```

For a linked hosted project:

```powershell
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

## Generated Database Types

`lib/supabase/database.types.ts` currently mirrors every migration table and RPC. Once Supabase is running or linked, replace it with CLI-generated types:

Some Supabase CLI versions require `SUPABASE_ACCESS_TOKEN` even for local generation. Set it only in your current PowerShell session and never commit it.

```powershell
supabase gen types typescript --local | Set-Content -Encoding utf8 lib\supabase\database.types.ts
```

For a hosted project:

```powershell
supabase gen types typescript --project-id YOUR_PROJECT_REF | Set-Content -Encoding utf8 lib\supabase\database.types.ts
```

Then run:

```powershell
npm.cmd run test
npm.cmd run typecheck
```

## Environment

Copy `.env.local.example` to `.env.local` and provide Supabase values. Never commit `.env.local` or service-role credentials.

The service-role key is server-only. Never use it in a browser component or a variable prefixed with `NEXT_PUBLIC_`.

Outbound SMS is fail-closed. Keep `COMMUNICATION_SMS_OUTBOUND_MODE=disabled` unless an approved test or production launch procedure is active. `COMMUNICATION_SMS_TEST_ALLOWLIST` is server-only and accepts comma-separated E.164 numbers.

Local demo bypasses are opt-in:

```dotenv
BACC_ENABLE_DEV_ADMIN=true
BACC_ENABLE_DEV_CUSTOMER=true
```

They are ignored when `NODE_ENV=production`.

## Roles

Global platform roles are stored in `user_platform_roles`:

- `platform_admin`
- `operations`
- `support`
- `billing_admin`
- `analyst`

Tenant roles are stored in `organization_memberships` and optionally scoped through `location_memberships`:

- `owner`
- `admin`
- `manager`
- `staff`

Signup metadata never grants a trusted role.

## Local Development On Windows

PowerShell may block `npm.ps1` under restricted execution policies. Use `npm.cmd`:

```powershell
cd "C:\Users\admin\Desktop\CC PROJECT"
npm.cmd install
npm.cmd run dev
```

Run validation sequentially:

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test
```

Stop the dev server before a production build. Next dev and Next build share `.next`, and building while dev is active can leave stale chunks.

```powershell
# Stop the terminal running npm.cmd run dev first.
Remove-Item -LiteralPath .next -Recurse -Force -ErrorAction SilentlyContinue
npm.cmd run build
npm.cmd run dev
```

Do not run `build` and `typecheck` concurrently because both can read or regenerate `.next/types`.

## Demo Seed

`supabase/seed.sql` creates local-only auth users, a platform administrator, an RLS-valid tenant, locations, memberships, an approved Business AI Profile revision, subscription, activation, and operational records.

Credentials are documented at the top of the seed file and are only for local Supabase.

## Communications Operations

- Hosted SMS launch and rollback: `docs/hosted-sms-operational-runbook.md`
- Deferred provider/channel architecture: `docs/communications-future-channel-roadmap.md`

## Product Roadmap

- Proposal-first, provider-neutral Customer AI Assistant: `docs/customer-ai-assistant-roadmap.md`
