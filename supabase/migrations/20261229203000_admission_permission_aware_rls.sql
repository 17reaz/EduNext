-- Issue #125: replace membership-only Admission RLS with table/action-specific permissions.
insert into identity.permissions(permission_key, description)
values
  ('admission.create.create', 'Create admission records and collections'),
  ('admission.update.update', 'Update admission records and collections'),
  ('admission.delete.delete', 'Delete admission records and collections'),
  ('admission.manage.manage', 'Manage admission workflows and settings')
on conflict (permission_key) do update set description = excluded.description;

insert into identity.role_permissions(role_id, permission_id)
select r.id, p.id
from identity.roles r
join identity.permissions p on p.permission_key in (
  'admission.create.create','admission.update.update',
  'admission.delete.delete','admission.manage.manage'
)
where r.name in ('Owner','Admin','Principal','Admission Officer')
on conflict do nothing;

-- Remove the broad policy that allowed every school member to perform every action.
drop policy if exists tenant_member_manage on admission.assessments;
drop policy if exists tenant_member_manage on admission.question_papers;
drop policy if exists tenant_member_manage on admission.collections;
drop policy if exists tenant_member_manage on admission.school_settings;

-- Assessments
create policy admission_assessments_select on admission.assessments
for select to authenticated
using (private.is_school_member(school_id) and private.has_school_permission(school_id, 'admission.assessments.view'));
create policy admission_assessments_insert on admission.assessments
for insert to authenticated
with check (private.is_school_member(school_id) and (
  private.has_school_permission(school_id, 'admission.create.create')
  or private.has_school_permission(school_id, 'admission.manage.manage')
));
create policy admission_assessments_update on admission.assessments
for update to authenticated
using (private.is_school_member(school_id) and (
  private.has_school_permission(school_id, 'admission.update.update')
  or private.has_school_permission(school_id, 'admission.manage.manage')
))
with check (private.is_school_member(school_id) and (
  private.has_school_permission(school_id, 'admission.update.update')
  or private.has_school_permission(school_id, 'admission.manage.manage')
));
create policy admission_assessments_delete on admission.assessments
for delete to authenticated
using (private.is_school_member(school_id) and (
  private.has_school_permission(school_id, 'admission.delete.delete')
  or private.has_school_permission(school_id, 'admission.manage.manage')
));

-- Question papers
create policy admission_question_papers_select on admission.question_papers
for select to authenticated
using (private.is_school_member(school_id) and private.has_school_permission(school_id, 'admission.question_papers.view'));
create policy admission_question_papers_insert on admission.question_papers
for insert to authenticated
with check (private.is_school_member(school_id) and (
  private.has_school_permission(school_id, 'admission.create.create')
  or private.has_school_permission(school_id, 'admission.manage.manage')
));
create policy admission_question_papers_update on admission.question_papers
for update to authenticated
using (private.is_school_member(school_id) and (
  private.has_school_permission(school_id, 'admission.update.update')
  or private.has_school_permission(school_id, 'admission.manage.manage')
))
with check (private.is_school_member(school_id) and (
  private.has_school_permission(school_id, 'admission.update.update')
  or private.has_school_permission(school_id, 'admission.manage.manage')
));
create policy admission_question_papers_delete on admission.question_papers
for delete to authenticated
using (private.is_school_member(school_id) and (
  private.has_school_permission(school_id, 'admission.delete.delete')
  or private.has_school_permission(school_id, 'admission.manage.manage')
));

-- Financial collections
create policy admission_collections_select on admission.collections
for select to authenticated
using (private.is_school_member(school_id) and private.has_school_permission(school_id, 'admission.collections.view'));
create policy admission_collections_insert on admission.collections
for insert to authenticated
with check (private.is_school_member(school_id) and (
  private.has_school_permission(school_id, 'admission.create.create')
  or private.has_school_permission(school_id, 'admission.manage.manage')
));
create policy admission_collections_update on admission.collections
for update to authenticated
using (private.is_school_member(school_id) and (
  private.has_school_permission(school_id, 'admission.update.update')
  or private.has_school_permission(school_id, 'admission.manage.manage')
))
with check (private.is_school_member(school_id) and (
  private.has_school_permission(school_id, 'admission.update.update')
  or private.has_school_permission(school_id, 'admission.manage.manage')
));
create policy admission_collections_delete on admission.collections
for delete to authenticated
using (private.is_school_member(school_id) and (
  private.has_school_permission(school_id, 'admission.delete.delete')
  or private.has_school_permission(school_id, 'admission.manage.manage')
));

-- School-level admission settings are readable with the settings view permission and writable only by managers.
create policy admission_settings_select on admission.school_settings
for select to authenticated
using (private.is_school_member(school_id) and private.has_school_permission(school_id, 'admission.settings.view'));
create policy admission_settings_insert on admission.school_settings
for insert to authenticated
with check (private.is_school_member(school_id) and private.has_school_permission(school_id, 'admission.manage.manage'));
create policy admission_settings_update on admission.school_settings
for update to authenticated
using (private.is_school_member(school_id) and private.has_school_permission(school_id, 'admission.manage.manage'))
with check (private.is_school_member(school_id) and private.has_school_permission(school_id, 'admission.manage.manage'));
create policy admission_settings_delete on admission.school_settings
for delete to authenticated
using (private.is_school_member(school_id) and private.has_school_permission(school_id, 'admission.manage.manage'));
