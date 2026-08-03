\set ON_ERROR_STOP on

do $$
declare
  role_name text;
  table_name text;
begin
  if not has_function_privilege(
    'authenticated',
    'public.create_pending_subscription(uuid,uuid)',
    'EXECUTE'
  ) or has_function_privilege(
    'anon',
    'public.create_pending_subscription(uuid,uuid)',
    'EXECUTE'
  ) or has_function_privilege(
    'service_role',
    'public.create_pending_subscription(uuid,uuid)',
    'EXECUTE'
  ) then
    raise exception 'create_pending_subscription privilege set is incorrect';
  end if;

  foreach role_name in array array['authenticated', 'service_role']
  loop
    if not has_function_privilege(
      role_name,
      'public.confirm_subscription_payment(uuid,uuid)',
      'EXECUTE'
    ) or not has_function_privilege(
      role_name,
      'public.fail_subscription_payment(uuid)',
      'EXECUTE'
    ) or not has_function_privilege(
      role_name,
      'public.suspend_subscription(uuid)',
      'EXECUTE'
    ) or not has_function_privilege(
      role_name,
      'public.reactivate_subscription(uuid,uuid)',
      'EXECUTE'
    ) then
      raise exception 'Billing lifecycle privileges are incomplete for %', role_name;
    end if;
  end loop;

  foreach role_name in array array['anon']
  loop
    if has_function_privilege(
      role_name,
      'public.confirm_subscription_payment(uuid,uuid)',
      'EXECUTE'
    ) or has_function_privilege(
      role_name,
      'public.fail_subscription_payment(uuid)',
      'EXECUTE'
    ) or has_function_privilege(
      role_name,
      'public.suspend_subscription(uuid)',
      'EXECUTE'
    ) or has_function_privilege(
      role_name,
      'public.reactivate_subscription(uuid,uuid)',
      'EXECUTE'
    ) then
      raise exception 'Anonymous billing lifecycle privilege detected';
    end if;
  end loop;

  if not has_function_privilege(
    'authenticated',
    'public.approve_subscription_activation(uuid)',
    'EXECUTE'
  ) or has_function_privilege(
    'anon',
    'public.approve_subscription_activation(uuid)',
    'EXECUTE'
  ) or has_function_privilege(
    'service_role',
    'public.approve_subscription_activation(uuid)',
    'EXECUTE'
  ) then
    raise exception 'approve_subscription_activation privilege set is incorrect';
  end if;

  if not has_function_privilege(
    'authenticated',
    'public.cancel_subscription(uuid,text,boolean)',
    'EXECUTE'
  ) or has_function_privilege(
    'anon',
    'public.cancel_subscription(uuid,text,boolean)',
    'EXECUTE'
  ) or has_function_privilege(
    'service_role',
    'public.cancel_subscription(uuid,text,boolean)',
    'EXECUTE'
  ) then
    raise exception 'cancel_subscription privilege set is incorrect';
  end if;

  if not has_function_privilege(
    'service_role',
    'public.create_customer_foundation(text,text,text)',
    'EXECUTE'
  ) or has_function_privilege(
    'anon',
    'public.create_customer_foundation(text,text,text)',
    'EXECUTE'
  ) or has_function_privilege(
    'authenticated',
    'public.create_customer_foundation(text,text,text)',
    'EXECUTE'
  ) then
    raise exception 'create_customer_foundation recovery privilege set is incorrect';
  end if;

  if not has_sequence_privilege(
    'service_role',
    'public.invoice_number_seq',
    'USAGE'
  ) or not has_sequence_privilege(
    'service_role',
    'public.invoice_number_seq',
    'SELECT'
  ) or has_sequence_privilege(
    'anon',
    'public.invoice_number_seq',
    'USAGE'
  ) or has_sequence_privilege(
    'authenticated',
    'public.invoice_number_seq',
    'USAGE'
  ) then
    raise exception 'invoice_number_seq privilege set is incorrect';
  end if;

  foreach table_name in array array[
    'subscriptions',
    'billing_plans',
    'billing_events',
    'payment_methods',
    'invoices',
    'invoice_line_items',
    'plan_changes'
  ]
  loop
    foreach role_name in array array['anon', 'authenticated', 'service_role']
    loop
      if has_table_privilege(
        role_name,
        format('public.%I', table_name),
        'INSERT,UPDATE,DELETE'
      ) then
        raise exception
          'Direct billing table write unexpectedly restored: public.% for %',
          table_name,
          role_name;
      end if;
    end loop;
  end loop;

  if exists (
    select 1
    from public.billing_plans
    where package = 'ai_business_operations'
      and is_active
  ) then
    raise exception 'Pro catalog became active during billing unlock';
  end if;

  if exists (
    select 1
    from public.subscriptions
    where scope = 'location'
      and status in (
        'pending_payment', 'pending_activation', 'trialing', 'active',
        'past_due', 'paused', 'suspended'
      )
    group by location_id
    having count(*) > 1
  ) then
    raise exception 'Multiple open subscriptions exist at one location';
  end if;
end;
$$;

select 'BILLING_UNLOCK_ASSERTIONS_OK' as result;
