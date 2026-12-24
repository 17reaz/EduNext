-- Require the verified platform reviewer identity from the protected Edge Function.
drop function if exists public.sms_approve_recharge(uuid,boolean,text);
create function public.sms_approve_recharge(p_request_id uuid,p_approve boolean,p_review_note text,p_reviewed_by uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare v_request public.sms_recharge_requests%rowtype;
begin
 if coalesce(current_setting('request.jwt.claim.role',true),'') <> 'service_role' then raise exception 'service role required'; end if;
 if p_reviewed_by is null then raise exception 'Reviewer is required'; end if;
 select * into v_request from public.sms_recharge_requests where id=p_request_id for update;
 if not found or v_request.status<>'pending' then raise exception 'Recharge request is no longer pending'; end if;
 update public.sms_recharge_requests set status=case when p_approve then 'approved' else 'rejected' end,
 reviewed_by=p_reviewed_by,reviewed_at=now(),review_note=left(p_review_note,500) where id=p_request_id;
 if p_approve then
  insert into public.sms_wallets(school_id,credit_balance) values(v_request.school_id,v_request.requested_credits)
  on conflict(school_id) do update set credit_balance=public.sms_wallets.credit_balance+excluded.credit_balance,updated_at=now();
  insert into public.sms_credit_ledger(school_id,transaction_type,credits,reference_id,note,created_by)
  values(v_request.school_id,'recharge',v_request.requested_credits,v_request.id,
  'Manual recharge approved: '||v_request.payment_method||' / '||v_request.transaction_id,p_reviewed_by);
 end if;
end; $$;
revoke all on function public.sms_approve_recharge(uuid,boolean,text,uuid) from public,anon,authenticated;
grant execute on function public.sms_approve_recharge(uuid,boolean,text,uuid) to service_role;