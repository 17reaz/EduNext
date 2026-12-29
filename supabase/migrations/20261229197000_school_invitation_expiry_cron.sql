-- Issue #86: expire invitations independently of owner list views.
create extension if not exists pg_cron with schema pg_catalog;

create or replace function public.expire_school_invitations()
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_expired integer;
begin
  update identity.school_invitations
  set status = 'expired', updated_at = now()
  where status = 'pending' and expires_at <= now();
  get diagnostics v_expired = row_count;
  return v_expired;
end
$function$;

revoke all on function public.expire_school_invitations() from public, anon, authenticated;

do $schedule$
declare
  v_job_id bigint;
begin
  for v_job_id in select jobid from cron.job where jobname = 'expire-school-invitations'
  loop
    perform cron.unschedule(v_job_id);
  end loop;
  perform cron.schedule(
    'expire-school-invitations',
    '*/15 * * * *',
    'select public.expire_school_invitations();'
  );
end
$schedule$;
