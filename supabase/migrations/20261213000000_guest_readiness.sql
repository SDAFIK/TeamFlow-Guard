create function public.tf_guest_readiness() returns boolean
language sql stable security invoker set search_path = '' as 'select true';
revoke all on function public.tf_guest_readiness() from public;
grant execute on function public.tf_guest_readiness() to anon;
