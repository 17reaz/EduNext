drop policy if exists staff_inbox_recipient_read on communications.message_recipients;
create policy staff_inbox_recipient_read on communications.message_recipients
for select to authenticated using (recipient_user_id = (select auth.uid()));