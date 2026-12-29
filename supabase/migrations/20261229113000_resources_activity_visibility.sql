drop policy if exists resources_document_events_select on resources.document_events;
create policy resources_document_events_select on resources.document_events for select to authenticated
using(private.has_school_table_permission(school_id,'resources','documents','view') and
 (document_id is null or exists(select 1 from resources.documents d where d.school_id=document_events.school_id and d.id=document_events.document_id
  and private.can_view_resource_document(d.school_id,d.visibility))));
