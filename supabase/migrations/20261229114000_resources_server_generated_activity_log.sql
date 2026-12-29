create or replace function resources.capture_document_event()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_event text; v_school_id uuid; v_document_id uuid; v_folder_id uuid; v_details jsonb:='{}'::jsonb;
begin
 if tg_table_name='documents' then
  if tg_op='INSERT' then
   v_event:='uploaded'; v_school_id:=new.school_id; v_document_id:=new.id;
   v_details:=jsonb_build_object('title',new.title,'file_name',new.file_name,'version_no',new.version_no);
  elsif tg_op='DELETE' then
   v_event:='deleted'; v_school_id:=old.school_id; v_document_id:=old.id;
   v_details:=jsonb_build_object('title',old.title,'file_name',old.file_name,'version_no',old.version_no);
  else
   v_school_id:=new.school_id; v_document_id:=new.id;
   if new.storage_path is distinct from old.storage_path then
    v_event:='version_uploaded'; v_details:=jsonb_build_object('title',new.title,'file_name',new.file_name,'version_no',new.version_no);
   elsif new.archived_at is distinct from old.archived_at then
    v_event:=case when new.archived_at is null then 'restored' else 'archived' end;
    v_details:=jsonb_build_object('title',new.title,'file_name',new.file_name);
   else return new;
   end if;
  end if;
 else
  v_school_id:=case when tg_op='DELETE' then old.school_id else new.school_id end;
  v_folder_id:=case when tg_op='DELETE' then old.id else new.id end;
  if tg_op='INSERT' then v_event:='folder_created'; v_details:=jsonb_build_object('name',new.name);
  elsif tg_op='UPDATE' and new.name is distinct from old.name then v_event:='folder_renamed'; v_details:=jsonb_build_object('name',new.name);
  else return coalesce(new,old);
  end if;
 end if;
 insert into resources.document_events(school_id,document_id,folder_id,event_type,actor_id,details)
 values(v_school_id,v_document_id,v_folder_id,v_event,auth.uid(),v_details);
 if tg_op='DELETE' then return old; end if;
 return new;
end;
$$;
drop trigger if exists resources_documents_event on resources.documents;
create trigger resources_documents_event after insert or update or delete on resources.documents
for each row execute function resources.capture_document_event();
drop trigger if exists resources_folders_event on resources.folders;
create trigger resources_folders_event after insert or update on resources.folders
for each row execute function resources.capture_document_event();
revoke all on function resources.capture_document_event() from public,anon,authenticated;
revoke insert on resources.document_events from authenticated;
drop policy if exists resources_document_events_insert on resources.document_events;
