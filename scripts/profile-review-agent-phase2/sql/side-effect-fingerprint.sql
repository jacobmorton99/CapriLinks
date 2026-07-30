select encode(
  extensions.digest(
    convert_to(
      jsonb_build_object(
        'subscriptions', (
          select coalesce(jsonb_agg(to_jsonb(row_record) order by row_record.id), '[]'::jsonb)
          from public.subscriptions row_record
        ),
        'billing_plans', (
          select coalesce(jsonb_agg(to_jsonb(row_record) order by row_record.id), '[]'::jsonb)
          from public.billing_plans row_record
        ),
        'billing_events', (
          select coalesce(jsonb_agg(to_jsonb(row_record) order by row_record.id), '[]'::jsonb)
          from public.billing_events row_record
        ),
        'payment_methods', (
          select coalesce(jsonb_agg(to_jsonb(row_record) order by row_record.id), '[]'::jsonb)
          from public.payment_methods row_record
        ),
        'invoices', (
          select coalesce(jsonb_agg(to_jsonb(row_record) order by row_record.id), '[]'::jsonb)
          from public.invoices row_record
        ),
        'invoice_line_items', (
          select coalesce(jsonb_agg(to_jsonb(row_record) order by row_record.id), '[]'::jsonb)
          from public.invoice_line_items row_record
        ),
        'plan_changes', (
          select coalesce(jsonb_agg(to_jsonb(row_record) order by row_record.id), '[]'::jsonb)
          from public.plan_changes row_record
        ),
        'managed_activations', (
          select coalesce(jsonb_agg(to_jsonb(row_record) order by row_record.id), '[]'::jsonb)
          from public.managed_activations row_record
        ),
        'activated_services', (
          select coalesce(jsonb_agg(to_jsonb(row_record) order by row_record.id), '[]'::jsonb)
          from public.activated_services row_record
        ),
        'profiles', (
          select coalesce(jsonb_agg(to_jsonb(row_record) order by row_record.id), '[]'::jsonb)
          from public.business_ai_profiles row_record
        ),
        'profile_revisions_without_legacy_column', (
          select coalesce(
            jsonb_agg(
              to_jsonb(row_record) - 'ai_prescreen'
              order by row_record.id
            ),
            '[]'::jsonb
          )
          from public.business_ai_profile_revisions row_record
        ),
        'messages', (
          select coalesce(jsonb_agg(to_jsonb(row_record) order by row_record.id), '[]'::jsonb)
          from public.messages row_record
        ),
        'communication_outbox', (
          select coalesce(jsonb_agg(to_jsonb(row_record) order by row_record.id), '[]'::jsonb)
          from public.communication_outbox row_record
        ),
        'email_outbox', (
          select coalesce(jsonb_agg(to_jsonb(row_record) order by row_record.id), '[]'::jsonb)
          from public.email_outbox row_record
        ),
        'notifications', (
          select coalesce(jsonb_agg(to_jsonb(row_record) order by row_record.id), '[]'::jsonb)
          from public.notifications row_record
        ),
        'user_platform_roles', (
          select coalesce(
            jsonb_agg(
              to_jsonb(row_record)
              order by row_record.user_id, row_record.role
            ),
            '[]'::jsonb
          )
          from public.user_platform_roles row_record
        ),
        'organization_memberships', (
          select coalesce(jsonb_agg(to_jsonb(row_record) order by row_record.id), '[]'::jsonb)
          from public.organization_memberships row_record
        ),
        'location_memberships', (
          select coalesce(jsonb_agg(to_jsonb(row_record) order by row_record.id), '[]'::jsonb)
          from public.location_memberships row_record
        ),
        'shared_audit_logs', (
          select coalesce(jsonb_agg(to_jsonb(row_record) order by row_record.id), '[]'::jsonb)
          from public.audit_logs row_record
        )
      )::text,
      'UTF8'
    ),
    'sha256'
  ),
  'hex'
);
