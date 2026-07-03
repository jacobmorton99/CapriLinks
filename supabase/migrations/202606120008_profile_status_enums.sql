alter type public.profile_status add value if not exists 'activation_pending' after 'in_review';
alter type public.activation_status add value if not exists 'activation_pending' before 'activation_running';
