create or replace function public.track_public_application(p_school_slug text,p_application_no text,p_contact text)
returns jsonb language plpgsql stable security definer set search_path='' as $function$
declare v_result jsonb;
begin
  select jsonb_build_object('application_no',s.application_no,'application_type',s.application_type,
    'full_name',s.full_name,'status',case when s.status='more_information_required' then s.status when s.admission_applicant_id is not null then a.status else s.status end,
    'submitted_at',s.created_at)
  into v_result
  from public.application_submissions s join core.schools c on c.id=s.school_id
  left join admission.applicants a on a.school_id=s.school_id and a.id=s.admission_applicant_id
  where c.slug=lower(btrim(p_school_slug)) and s.application_no=upper(btrim(p_application_no))
    and (lower(coalesce(s.email,''))=lower(btrim(p_contact)) or s.phone=regexp_replace(btrim(p_contact),'[[:space:]-]','','g'));
  return v_result;
end; $function$;
create or replace function public.get_application_notification_context(p_submission_id uuid,p_upload_token text default null)
returns jsonb language plpgsql stable security definer set search_path='' as $function$
declare v_s public.application_submissions%rowtype; v_cfg public.application_portal_settings%rowtype;
begin
 select * into v_s from public.application_submissions where id=p_submission_id;
 if not found then raise exception 'Application not found.'; end if;
 if p_upload_token is not null and v_s.upload_token_hash is not null
   and v_s.upload_token_expires_at>=now()
   and v_s.upload_token_hash=encode(pg_catalog.sha256(convert_to(p_upload_token,'UTF8')),'hex') then
   null;
 elsif auth.uid() is not null and private.has_school_permission(v_s.school_id,'applications.manage.manage') then
   null;
 else
   raise exception 'Notification request is not authorized.';
 end if;
 select * into v_cfg from public.application_portal_settings where school_id=v_s.school_id;
 return jsonb_build_object('school_id',v_s.school_id,'application_no',v_s.application_no,'application_type',v_s.application_type,
 'full_name',v_s.full_name,'email',v_s.email,'phone',v_s.phone,'status',case when v_s.status='more_information_required' then v_s.status when v_s.admission_applicant_id is not null then (select a.status from admission.applicants a where a.id=v_s.admission_applicant_id and a.school_id=v_s.school_id) else v_s.status end,
 'notification_email',v_cfg.notification_email,'notification_phone',v_cfg.notification_phone,'school_name',(select s.name from core.schools s where s.id=v_s.school_id));
end; $function$;
