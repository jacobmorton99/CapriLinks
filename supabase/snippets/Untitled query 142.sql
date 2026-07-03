select 
  o.name as org,
  l.name as location,
  s.service_type,
  s.status,
  s.activated_at
from activated_services s
join organizations o on o.id = s.organization_id
join locations l on l.id = s.location_id
where s.service_type = 'communication_hub'
order by s.activated_at desc;
