-- Sets real pricing for Standard and Pro and activates them for self-serve
-- checkout. Pro+ pricing is set but stays inactive — Pro+ is contact-gated
-- (see app/contact, /setup, app/packages, app/pricing) and must never appear
-- in the self-serve plan selector on /billing (getBillingPlans() / RPC
-- get_billing_plans() only returns is_active = true rows). Annual variants
-- are left untouched — nothing in the current UI surfaces them.

update public.billing_plans
set recurring_price_cents = 39900, activation_fee_cents = 0, is_active = true
where plan_code = 'communication_hub_monthly';

update public.billing_plans
set recurring_price_cents = 59900, activation_fee_cents = 29900, is_active = true
where plan_code = 'ai_front_desk_monthly';

update public.billing_plans
set recurring_price_cents = 149900, activation_fee_cents = 79900, is_active = false
where plan_code = 'ai_business_operations_monthly';
