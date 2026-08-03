-- Retires the old $399 Standard tier (communication_hub) from the self-serve
-- catalog per docs/caprilinks-phase0-reconciliation-2026-07.md §2: it is no
-- longer part of the public package ladder (Standard is now the repositioned
-- ai_front_desk tier at $599/mo). getBillingPlans() / RPC get_billing_plans()
-- only return is_active = true rows, so this removes it from the /billing
-- self-serve selector without touching any existing subscription or
-- activated_services row.
--
-- ai_business_operations_monthly is deliberately left untouched (still
-- is_active = false). It is still scope = 'organization' while the
-- reconciliation doc's multi-location rule expects Standard/Pro to be
-- purchasable per location — activating real self-serve Pro checkout on an
-- org-scoped row would ship a commercial surface that doesn't match that
-- rule. That is tracked as a separate, later decision, not resolved here.
--
-- Annual variants are left untouched, matching the precedent set by
-- 202607090002_update_standard_pro_pricing.sql — nothing in the current UI
-- surfaces them.

update public.billing_plans
set is_active = false
where plan_code = 'communication_hub_monthly';
