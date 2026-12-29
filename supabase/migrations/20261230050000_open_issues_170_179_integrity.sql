-- Batch: open issues #170-#179. Enforce domain invariants at the database boundary.

-- #170: uncertain gateway outcomes must be representable in the delivery log.
ALTER TABLE public.sms_delivery_logs DROP CONSTRAINT IF EXISTS sms_delivery_logs_status_check;
ALTER TABLE public.sms_delivery_logs
  ADD CONSTRAINT sms_delivery_logs_status_check
  CHECK (status IN ('processing','accepted','failed','review'));

-- #171: keep SMS payloads bounded even for direct DB/RPC callers.
ALTER TABLE public.sms_delivery_logs
  ADD CONSTRAINT sms_delivery_logs_recipient_bounds
    CHECK (length(btrim(recipient)) BETWEEN 1 AND 32) NOT VALID,
  ADD CONSTRAINT sms_delivery_logs_message_bounds
    CHECK (length(btrim(message)) BETWEEN 1 AND 1000) NOT VALID;

CREATE OR REPLACE FUNCTION public.sms_reserve_credit(
  p_school_id uuid,p_recipient text,p_message text,p_sms_units integer,p_user_id uuid
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE v_balance integer; v_log_id uuid; v_recipient text; v_message text;
BEGIN
  IF coalesce(auth.jwt()->>'role','') <> 'service_role' THEN RAISE EXCEPTION 'service role required'; END IF;
  v_recipient := btrim(coalesce(p_recipient,''));
  v_message := btrim(coalesce(p_message,''));
  IF length(v_recipient) NOT BETWEEN 1 AND 32 THEN RAISE EXCEPTION 'Recipient must contain 1 to 32 characters'; END IF;
  IF length(v_message) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'Message must contain 1 to 1000 characters'; END IF;
  IF p_sms_units IS NULL OR p_sms_units<1 OR p_sms_units>100 THEN RAISE EXCEPTION 'Invalid SMS units'; END IF;
  SELECT credit_balance INTO v_balance FROM public.sms_wallets WHERE school_id=p_school_id FOR UPDATE;
  IF NOT FOUND OR v_balance<p_sms_units THEN RAISE EXCEPTION 'Insufficient SMS credits'; END IF;
  UPDATE public.sms_wallets SET credit_balance=credit_balance-p_sms_units,updated_at=now() WHERE school_id=p_school_id;
  INSERT INTO public.sms_delivery_logs(school_id,recipient,message,sms_units,status,created_by)
    VALUES(p_school_id,v_recipient,v_message,p_sms_units,'processing',p_user_id) RETURNING id INTO v_log_id;
  INSERT INTO public.sms_credit_ledger(school_id,transaction_type,credits,reference_id,note,created_by)
    VALUES(p_school_id,'debit',p_sms_units,v_log_id,'SMS credit reserved for outgoing message',p_user_id);
  RETURN v_log_id;
END;
$fn$;
REVOKE ALL ON FUNCTION public.sms_reserve_credit(uuid,text,text,integer,uuid) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sms_reserve_credit(uuid,text,text,integer,uuid) TO service_role;

-- #172-#173: transport route fee and lifecycle values.
ALTER TABLE transport.routes
  ADD CONSTRAINT transport_routes_monthly_fee_nonnegative CHECK (monthly_fee >= 0) NOT VALID,
  ADD CONSTRAINT transport_routes_status_valid CHECK (status IN ('active','inactive','suspended')) NOT VALID;

-- #174: normalized item names are unique within a school. A trigger avoids a
-- migration-time failure if legacy duplicate names already exist and serializes races.
CREATE OR REPLACE FUNCTION inventory.prevent_duplicate_item_name()
RETURNS trigger LANGUAGE plpgsql SET search_path=''
AS $fn$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.school_id::text||':item-name:'||lower(btrim(NEW.name)),0));
  IF EXISTS (
    SELECT 1 FROM inventory.items i
    WHERE i.school_id=NEW.school_id AND lower(btrim(i.name))=lower(btrim(NEW.name))
      AND i.id IS DISTINCT FROM NEW.id
  ) THEN RAISE EXCEPTION 'An inventory item with this name already exists in this school'; END IF;
  RETURN NEW;
END;
$fn$;
DROP TRIGGER IF EXISTS inventory_items_unique_normalized_name ON inventory.items;
CREATE TRIGGER inventory_items_unique_normalized_name
BEFORE INSERT OR UPDATE OF school_id,name ON inventory.items
FOR EACH ROW EXECUTE FUNCTION inventory.prevent_duplicate_item_name();

-- #175: a student can have at most one linked alumni record per school.
CREATE OR REPLACE FUNCTION alumni.prevent_duplicate_student_record()
RETURNS trigger LANGUAGE plpgsql SET search_path=''
AS $fn$
BEGIN
  IF NEW.student_id IS NULL THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.school_id::text||':alumni-student:'||NEW.student_id::text,0));
  IF EXISTS (
    SELECT 1 FROM alumni.records a
    WHERE a.school_id=NEW.school_id AND a.student_id=NEW.student_id
      AND a.id IS DISTINCT FROM NEW.id
  ) THEN RAISE EXCEPTION 'This student already has an alumni record in this school'; END IF;
  RETURN NEW;
END;
$fn$;
DROP TRIGGER IF EXISTS alumni_records_unique_student ON alumni.records;
CREATE TRIGGER alumni_records_unique_student
BEFORE INSERT OR UPDATE OF school_id,student_id ON alumni.records
FOR EACH ROW EXECUTE FUNCTION alumni.prevent_duplicate_student_record();

-- #176-#178: constrain known workflow values. NOT VALID keeps legacy rows readable
-- while PostgreSQL immediately enforces the rules for all new/changed rows.
ALTER TABLE communications.messages
  ADD CONSTRAINT communications_messages_channel_valid
    CHECK (channel IN ('internal','sms','email','push')) NOT VALID;
ALTER TABLE admin_service.requests
  ADD CONSTRAINT admin_service_requests_status_valid
    CHECK (status IN ('open','in_progress','completed','cancelled')) NOT VALID;
ALTER TABLE resources.documents
  ADD CONSTRAINT resources_documents_visibility_valid
    CHECK (visibility IN ('school','staff','students','parents','private')) NOT VALID;

-- #179: follow-up cannot predate the event being followed up.
ALTER TABLE discipline.student_inspections
  ADD CONSTRAINT discipline_inspection_followup_not_before_event
    CHECK (follow_up_date IS NULL OR follow_up_date >= inspection_date) NOT VALID;
ALTER TABLE discipline.parent_contacts
  ADD CONSTRAINT discipline_contact_followup_not_before_event
    CHECK (follow_up_date IS NULL OR follow_up_date >= contacted_at::date) NOT VALID;

-- #170: explicit state transitions for uncertain gateway outcomes and admin resolution.
CREATE OR REPLACE FUNCTION public.sms_mark_send_review(p_log_id uuid,p_provider_response text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
BEGIN
  IF coalesce(auth.jwt()->>'role','') <> 'service_role' THEN RAISE EXCEPTION 'service role required'; END IF;
  UPDATE public.sms_delivery_logs
    SET status='review', provider_response=left(coalesce(p_provider_response,'Gateway outcome uncertain'),500)
    WHERE id=p_log_id AND status='processing';
END;
$fn$;

CREATE OR REPLACE FUNCTION public.sms_resolve_send_review(
  p_log_id uuid,p_delivered boolean,p_provider_response text
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE v_log public.sms_delivery_logs%rowtype;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_edunext_platform_admin() THEN
    RAISE EXCEPTION 'Platform administrator access required';
  END IF;
  IF p_delivered IS NULL THEN RAISE EXCEPTION 'A delivery outcome is required'; END IF;
  SELECT * INTO v_log FROM public.sms_delivery_logs WHERE id=p_log_id FOR UPDATE;
  IF NOT FOUND OR v_log.status<>'review' THEN RAISE EXCEPTION 'SMS log is no longer awaiting review'; END IF;
  UPDATE public.sms_delivery_logs
    SET status=CASE WHEN p_delivered THEN 'accepted' ELSE 'failed' END,
        provider_response=left(coalesce(p_provider_response,''),500),finalized_at=now()
    WHERE id=p_log_id;
  IF NOT p_delivered THEN
    UPDATE public.sms_wallets SET credit_balance=credit_balance+v_log.sms_units,updated_at=now()
      WHERE school_id=v_log.school_id;
    INSERT INTO public.sms_credit_ledger(school_id,transaction_type,credits,reference_id,note,created_by)
      VALUES(v_log.school_id,'refund',v_log.sms_units,p_log_id,
        'Refund after platform admin confirmed SMS non-delivery',v_log.created_by);
  END IF;
END;
$fn$;
REVOKE ALL ON FUNCTION public.sms_mark_send_review(uuid,text) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sms_mark_send_review(uuid,text) TO service_role;
REVOKE ALL ON FUNCTION public.sms_resolve_send_review(uuid,boolean,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.sms_resolve_send_review(uuid,boolean,text) TO authenticated;

COMMENT ON CONSTRAINT sms_delivery_logs_status_check ON public.sms_delivery_logs
  IS 'Includes review for uncertain gateway outcomes awaiting manual reconciliation.';
