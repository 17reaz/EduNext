-- Prevent payment renewal requests for the zero-price trial plan.
create or replace function platform.request_renewal(p_school_id uuid,p_plan_id uuid,p_billing_months smallint,p_payment_method text,p_payment_reference text default null,p_payment_note text default null) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_plan platform.subscription_plans%rowtype; v_subscription_id uuid; v_transaction_id uuid; v_amount numeric;
begin
 if not private.is_school_member(p_school_id) then raise exception 'Active school membership required'; end if;
 if p_billing_months not in (1,3,6,12) then raise exception 'Billing duration must be 1, 3, 6 or 12 months'; end if;
 if p_payment_method not in ('bank_transfer','mobile_banking','cash','card','other') then raise exception 'Unsupported payment method'; end if;
 select * into v_plan from platform.subscription_plans where id=p_plan_id and is_active=true;
 if not found then raise exception 'Selected plan is unavailable'; end if;
 if v_plan.price <= 0 then raise exception 'Free plans do not require a payment renewal request'; end if;
 if v_plan.billing_cycle='quarterly' and p_billing_months not in (3,6,12) then raise exception 'Quarterly plans require at least 3 months'; elsif v_plan.billing_cycle='yearly' and p_billing_months <> 12 then raise exception 'Yearly plans require a 12-month term'; end if;
 v_amount := case v_plan.billing_cycle when 'quarterly' then v_plan.price * (p_billing_months / 3.0) when 'yearly' then v_plan.price * (p_billing_months / 12.0) else v_plan.price * p_billing_months end;
 select id into v_subscription_id from platform.subscriptions where school_id=p_school_id order by started_at desc nulls last limit 1;
 insert into platform.billing_transactions(school_id,subscription_id,plan_id,billing_months,amount,status,payment_method,payment_reference,payment_note) values(p_school_id,v_subscription_id,p_plan_id,p_billing_months,v_amount,'pending',p_payment_method,nullif(trim(coalesce(p_payment_reference,'')),''),nullif(trim(coalesce(p_payment_note,'')),'')) returning id into v_transaction_id;
 return v_transaction_id;
end; $$;
revoke all on function platform.request_renewal(uuid,uuid,smallint,text,text,text) from public,anon;
grant execute on function platform.request_renewal(uuid,uuid,smallint,text,text,text) to authenticated;
