-- Map finance table RLS checks to the page permissions in the Accounts navigation.
create or replace function private.has_school_table_permission(p_school_id uuid,p_schema_name text,p_table_name text,p_action text)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare v_module text;v_action text;v_view_permission text;v_page_slug text;v_keys text[];
begin
 if auth.uid() is null or p_action not in('view','create','update','delete') then return false;end if;
 v_action:=p_action;
 v_module:=case when p_schema_name='academics' then 'academic' when p_schema_name='assessment' then 'exam' when p_schema_name='finance' then 'accounts'
 when p_schema_name='admission' then 'admission' when p_schema_name='discipline' then 'discipline' when p_schema_name='library' then 'library'
 when p_schema_name='transport' then 'transport' when p_schema_name='inventory' then 'inventory' when p_schema_name='communications' then 'communications'
 when p_schema_name='resources' then 'resources' when p_schema_name='admin_service' then 'admin-service' when p_schema_name='alumni' then 'alumni'
 when p_schema_name='people' and p_table_name in('staff','staff_profiles','staff_documents') then 'staff' when p_schema_name='people' then 'students'
 when p_schema_name='operations' and p_table_name like '%attendance%' then 'students' when p_schema_name='operations' and p_table_name like '%transport%' then 'transport'
 when p_schema_name='operations' and p_table_name like '%inventory%' then 'inventory' when p_schema_name='operations' and p_table_name like '%document%' then 'resources'
 when p_schema_name='operations' then 'admin-service' else null end;
 if v_module is null then return false;end if;
 if p_action='view' then
  v_view_permission:=case
   when v_module='students' and p_table_name like '%attendance%' then 'students.take_attendance.view' when v_module='students' then 'students.records.view'
   when v_module='staff' then 'staff.view' when v_module='academic' and p_table_name like '%routine%' then 'academic.routines.view'
   when v_module='academic' and p_table_name like '%substitution%' then 'academic.substitutions.view' when v_module='academic' and p_table_name like '%assignment%' then 'academic.teacher_assignments.view'
   when v_module='academic' and p_table_name like '%lesson%' then 'academic.lesson_plans.view' when v_module='academic' and p_table_name like '%syllabus%' then 'academic.syllabus.view'
   when v_module='academic' and p_table_name like '%curriculum_plan%' then 'academic.curriculum_plan.view' when v_module='academic' and p_table_name like '%curriculum_framework%' then 'academic.curriculum_frameworks.view'
   when v_module='academic' and p_table_name like '%book_list%' then 'academic.book_list.view' when v_module='academic' and p_table_name like '%migration%' then 'academic.session_migration.view'
   when v_module='academic' then 'academic.overview.view' when v_module='exam' then 'exam.exam_management.view'
   when p_schema_name='finance' and p_table_name in('fee_categories','fee_structures') then 'accounts.fee_setup.view'
   when p_schema_name='finance' and p_table_name='fee_invoices' then 'accounts.invoices.view'
   when p_schema_name='finance' and p_table_name in('payments','payment_allocations') then 'accounts.payment_collections.view'
   when p_schema_name='finance' and p_table_name='invoice_items' then 'accounts.group_invoices.view'
   when p_schema_name='finance' and p_table_name='expenses' then 'accounts.expenses_disbursements.view'
   when p_schema_name='finance' and p_table_name='fee_concessions' then 'accounts.fee_concessions.view'
   when p_schema_name='finance' and p_table_name='chart_of_accounts' then 'accounts.chart_of_accounts.view'
   when p_schema_name='finance' and p_table_name in('journal_entries','journal_lines') then 'accounts.vouchers.view'
   when p_schema_name='finance' and p_table_name='bank_accounts' then 'accounts.bank_cash.view'
   when p_schema_name='finance' and p_table_name='bank_statement_lines' then 'accounts.reconciliation.view'
   when p_schema_name='finance' and p_table_name='fiscal_years' then 'accounts.settings.view'
   when v_module='accounts' then 'accounts.overview.view'
   when v_module='admission' and p_table_name='applicants' then 'admission.applicants.view'
   when v_module='admission' and p_table_name='assessments' then 'admission.assessments.view'
   when v_module='admission' and p_table_name='question_papers' then 'admission.question_papers.view'
   when v_module='admission' and p_table_name='collections' then 'admission.collections.view'
   when v_module='admission' then 'admission.settings.view' when v_module='discipline' then 'discipline.incident_reports.view'
   when v_module='library' and p_table_name like '%loan%' then 'library.circulation.view' when v_module='library' then 'library.catalogue.view'
   when v_module='transport' and p_table_name like '%route%' then 'transport.passenger_assignments.view' when v_module='transport' then 'transport.settings.view'
   when v_module='inventory' and p_table_name like '%movement%' then 'inventory.stock_operations.view' when v_module='inventory' then 'inventory.items_stock.view'
   when v_module='communications' then 'communications.messages.view' when v_module='resources' then 'resources.documents.view'
   when v_module='admin-service' then 'admin-service.service_requests.view' when v_module='alumni' then 'alumni.records.view' else null end;
  if p_schema_name='finance' then v_keys:=array['accounts.manage.manage',v_view_permission]; else v_keys:=array[v_module||'.manage.manage',v_view_permission,v_module||'.overview.view',v_module||'.view']; end if;
  if p_schema_name='academics' then v_keys:=v_keys||array['admission.applicants.view','admission.assessments.view','admission.question_papers.view','exam.exam_management.view'];
  elsif p_schema_name='people' and v_module='students' then v_keys:=v_keys||array['admission.applicants.view','admission.assessments.view','accounts.payment_collections.view','library.circulation.view','transport.passenger_assignments.view','discipline.incident_reports.view'];
  elsif p_schema_name='people' and v_module='staff' then v_keys:=v_keys||array['hr.employees.view','hr.attendance.view','academic.routines.view','academic.teacher_assignments.view','transport.settings.view'];end if;
 else
  v_page_slug:=case when p_schema_name='finance' and p_table_name in('fee_categories','fee_structures') then 'fee_setup'
   when p_schema_name='finance' and p_table_name='fee_invoices' then 'invoices'
   when p_schema_name='finance' and p_table_name in('payments','payment_allocations') then 'payment_collections'
   when p_schema_name='finance' and p_table_name='invoice_items' then 'group_invoices'
   when p_schema_name='finance' and p_table_name='expenses' then 'expenses_disbursements'
   when p_schema_name='finance' and p_table_name='fee_concessions' then 'fee_concessions'
   when p_schema_name='finance' and p_table_name='chart_of_accounts' then 'chart_of_accounts'
   when p_schema_name='finance' and p_table_name in('journal_entries','journal_lines') then 'vouchers'
   when p_schema_name='finance' and p_table_name='bank_accounts' then 'bank_cash'
   when p_schema_name='finance' and p_table_name='bank_statement_lines' then 'reconciliation'
   when p_schema_name='finance' and p_table_name='fiscal_years' then 'settings' else null end;
  v_keys:=array[v_module||'.manage.manage',v_module||'.'||v_action||'.'||v_action,v_module||'.'||v_action];
  if v_page_slug is not null then v_keys:=v_keys||array[v_module||'.'||v_page_slug||'.'||v_action];end if;
 end if;
 return exists(select 1 from unnest(v_keys) candidate(permission_key) where candidate.permission_key is not null and private.has_school_permission(p_school_id,candidate.permission_key));
end $$;