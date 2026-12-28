-- Return only the request fields required by collection screens.
-- This deliberately does not grant collections.view direct SELECT access to requests.
begin;

drop function if exists public.get_admin_service_collection_request_labels(uuid);

create function public.get_admin_service_collection_request_labels(p_school_id uuid)
returns table (
  id uuid,
  request_no text,
  title text,
  requester_name text,
  fee_amount numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null
    or not private.has_school_permission(p_school_id, 'admin-service.collections.view') then
    raise exception 'You do not have permission to view Admin Service collections' using errcode = '42501';
  end if;

  return query
    select r.id, r.request_no, r.title, r.requester_name, r.fee_amount
    from admin_service.requests r
    where r.school_id = p_school_id
    order by r.request_no;
end;
$$;

revoke all on function public.get_admin_service_collection_request_labels(uuid) from public, anon;
grant execute on function public.get_admin_service_collection_request_labels(uuid) to authenticated;

commit;
