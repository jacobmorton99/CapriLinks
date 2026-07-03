select routine_name
from information_schema.routines
where routine_schema = 'public'
  and routine_name in (
    'admin_create_communication_endpoint',
    'admin_update_communication_endpoint_status',
    'activate_business_ai_profile',
    'approve_business_ai_profile_revision',
    'ingest_inbound_sms'
  )
order by routine_name;
