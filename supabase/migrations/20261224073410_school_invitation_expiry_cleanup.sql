-- Expire stale invitations when the Owner opens the invitation list.
create or replace function public.get_school_invitations(p_school_id uuid)
returns table(id uuid,email text,full_name text,employee_code text,role_name text,status text,expires_at timestamptz,created_at timestamptz)
language plpgsql security definer set search_path=''
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.has_school_permission(p_school_id,'staff.invite') then raise exception 'You do not have permission to view school invitations'; end if;
 update identity.school_invitations i set status='expired',updated_at=now() where i.school_id=p_school_id and i.status='pending' and i.expires_at<=now();
 return query select i.id,i.email,i.full_name,i.employee_code,r.name,i.status,i.expires_at,i.created_at from identity.school_invitations i join identity.roles r on r.id=i.role_id where i.school_id=p_school_id order by i.created_at desc;
end; $$;
revoke all on function public.get_school_invitations(uuid) from public,anon;
grant execute on function public.get_school_invitations(uuid) to authenticated;