-- Never permit a school to lose its final Owner or allow non-owners to remove Owner access.
create or replace function public.set_school_member_roles(p_school_id uuid,p_membership_id uuid,p_role_ids uuid[])
returns boolean language plpgsql security definer set search_path=''
as $$
declare
 v_target_user uuid; v_target_is_owner boolean; v_actor_is_owner boolean; v_selected_owner boolean; v_owner_count integer;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.has_school_permission(p_school_id,'roles.assign') then raise exception 'You do not have permission to assign school roles'; end if;
 if p_role_ids is null or cardinality(p_role_ids)<1 or cardinality(p_role_ids)>10 then raise exception 'Select between one and ten roles'; end if;
 if cardinality(p_role_ids)<>(select count(distinct x) from unnest(p_role_ids) x) then raise exception 'Duplicate role selections are not allowed'; end if;
 select sm.user_id into v_target_user from identity.school_memberships sm where sm.id=p_membership_id and sm.school_id=p_school_id and sm.status='active' for update;
 if v_target_user is null then raise exception 'Active school member not found'; end if;
 if exists(select 1 from unnest(p_role_ids) x where not exists(select 1 from identity.roles r where r.id=x and r.school_id=p_school_id)) then raise exception 'One or more selected roles do not belong to this school'; end if;
 if exists(select 1 from identity.role_permissions rp join identity.permissions p on p.id=rp.permission_id where rp.role_id=any(p_role_ids) and not private.has_school_permission(p_school_id,p.permission_key)) then raise exception 'You may only assign roles whose permissions you already hold'; end if;
 select exists(select 1 from identity.membership_roles mr join identity.roles r on r.id=mr.role_id join identity.school_memberships sm on sm.id=mr.membership_id where sm.school_id=p_school_id and sm.user_id=auth.uid() and sm.status='active' and r.name='Owner') into v_actor_is_owner;
 select exists(select 1 from identity.roles r where r.id=any(p_role_ids) and r.school_id=p_school_id and r.name='Owner') into v_selected_owner;
 select exists(select 1 from identity.membership_roles mr join identity.roles r on r.id=mr.role_id where mr.membership_id=p_membership_id and mr.school_id=p_school_id and r.name='Owner') into v_target_is_owner;
 if v_selected_owner and not v_actor_is_owner then raise exception 'Only an existing school Owner can assign the Owner role'; end if;
 if v_target_is_owner and not v_selected_owner then
   if not v_actor_is_owner then raise exception 'Only a school Owner can remove the Owner role'; end if;
   select count(*) into v_owner_count from identity.school_memberships sm
   join identity.membership_roles mr on mr.membership_id=sm.id and mr.school_id=sm.school_id
   join identity.roles r on r.id=mr.role_id and r.school_id=mr.school_id and r.name='Owner'
   where sm.school_id=p_school_id and sm.status='active';
   if v_owner_count<=1 then raise exception 'The last school Owner cannot be removed'; end if;
 end if;
 delete from identity.membership_roles where membership_id=p_membership_id and school_id=p_school_id;
 insert into identity.membership_roles(school_id,membership_id,role_id) select p_school_id,p_membership_id,x from unnest(p_role_ids) x;
 insert into platform.audit_logs(school_id,actor_id,action,entity_type,entity_id,metadata,created_at)
 values(p_school_id,auth.uid(),'roles.assigned','identity.membership_roles',p_membership_id,jsonb_build_object('role_count',cardinality(p_role_ids),'role_ids',to_jsonb(p_role_ids)),now());
 return true;
end;
$$;
revoke all on function public.set_school_member_roles(uuid,uuid,uuid[]) from public,anon;
grant execute on function public.set_school_member_roles(uuid,uuid,uuid[]) to authenticated;
