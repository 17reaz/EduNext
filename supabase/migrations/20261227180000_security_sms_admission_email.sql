-- 1) SMS RPCs: request.jwt.claim.role is a legacy setting that current PostgREST no longer sets.
--    Read the role from the JWT claims instead. Function bodies are otherwise unchanged.
do $mig$
declare f record; v_def text;
begin
  for f in
    select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname like 'sms\_%' and p.prosrc like '%request.jwt.claim.role%'
  loop
    v_def := replace(pg_get_functiondef(f.oid),
      $old$current_setting('request.jwt.claim.role',true)$old$, $new$(auth.jwt()->>'role')$new$);
    v_def := replace(v_def,
      $old$current_setting('request.jwt.claim.role', true)$old$, $new$(auth.jwt()->>'role')$new$);
    execute v_def;
  end loop;
end $mig$;

-- 2) Admission: a fresh replay of the repo re-creates member-wide policies after the
--    permission fix. Re-apply the permission policies (same as the live database).
do $mig$
declare t text;
begin
  foreach t in array array['applicants','assessments','question_papers','collections','school_settings'] loop
    execute format('drop policy if exists tenant_member_manage on admission.%I',t);
    execute format('drop policy if exists tenant_member_select on admission.%I',t);
    execute format('drop policy if exists permission_insert on admission.%I',t);
    execute format('drop policy if exists permission_update on admission.%I',t);
    execute format('drop policy if exists permission_delete on admission.%I',t);
    execute format($p$create policy tenant_member_select on admission.%I for select to authenticated using (private.has_school_table_permission(school_id,'admission',%L,'view'))$p$,t,t);
    execute format($p$create policy permission_insert on admission.%I for insert to authenticated with check (private.has_school_table_permission(school_id,'admission',%L,'create'))$p$,t,t);
    execute format($p$create policy permission_update on admission.%I for update to authenticated using (private.has_school_table_permission(school_id,'admission',%L,'update')) with check (private.has_school_table_permission(school_id,'admission',%L,'update'))$p$,t,t,t);
    execute format($p$create policy permission_delete on admission.%I for delete to authenticated using (private.has_school_table_permission(school_id,'admission',%L,'delete'))$p$,t,t);
  end loop;
end $mig$;

-- 3) Applicant numbers: restore the locked version on a fresh replay.
create or replace function admission.generate_applicant_number(p_school_id uuid)
returns text language plpgsql security definer set search_path=''
as $fn$
declare v_number text; v_year text:=to_char(current_date,'YYYY');
begin
  if auth.uid() is null or not private.is_school_member(p_school_id) then
    raise exception 'Not authorized';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_school_id::text||':'||v_year,0));
  select 'APP-'||v_year||'-'||lpad((coalesce(max(split_part(applicant_no,'-',3)::bigint),0)+1)::text,5,'0')
    into v_number
    from admission.applicants
    where school_id=p_school_id and applicant_no like 'APP-'||v_year||'-%';
  return v_number;
end;
$fn$;

-- 4) Email: cap each school and each sender at 100 attempts per 24 hours, and stop
--    clients from erasing the log that the cap counts.
revoke update, delete on communications.email_logs from authenticated;

create or replace function public.can_send_school_email(p_school_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_school_permission(p_school_id, 'communications.email.send')
    and (select count(*) from communications.email_logs
          where school_id = p_school_id and created_at > now() - interval '24 hours') < 100
    and (select count(*) from communications.email_logs
          where created_by = (select auth.uid()) and created_at > now() - interval '24 hours') < 100;
$$;
