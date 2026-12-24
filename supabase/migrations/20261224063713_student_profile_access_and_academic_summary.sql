drop policy if exists student_documents_member_select on people.student_documents;
create policy student_documents_member_select on people.student_documents
for select to authenticated using(private.has_school_permission(school_id,'students.view'));

create or replace function public.get_school_student_profile(p_school_id uuid,p_student_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_result jsonb;
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id,'students.view') then raise exception 'You do not have permission to view this student'; end if;
  select jsonb_build_object('student',to_jsonb(s)||jsonb_build_object('class_name',ce.class_name,'section_name',ce.section_name),
    'guardians',coalesce((select jsonb_agg(jsonb_build_object('full_name',g.full_name,'phone',g.phone,'email',g.email,'occupation',g.occupation,'relationship',sg.relationship,'is_primary',sg.is_primary) order by sg.is_primary desc nulls last)
      from people.student_guardians sg join people.guardians g on g.school_id=sg.school_id and g.id=sg.guardian_id where sg.school_id=s.school_id and sg.student_id=s.id),'[]'::jsonb),
    'documents',coalesce((select jsonb_agg(to_jsonb(d) order by d.created_at desc) from people.student_documents d where d.school_id=s.school_id and d.student_id=s.id),'[]'::jsonb),
    'enrollments',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'roll_number',e.roll_number,'status',e.enrollment_status,'enrolled_at',e.enrolled_at,'session_id',e.session_id,'class_name',c.name,'section_name',sec.name) order by e.enrolled_at desc)
      from people.student_enrollments e left join academics.classes c on c.school_id=e.school_id and c.id=e.class_id
      left join academics.sections sec on sec.school_id=e.school_id and sec.id=e.section_id where e.school_id=s.school_id and e.student_id=s.id),'[]'::jsonb))
  into v_result from people.students s
  left join lateral (select cl.name as class_name,se.name as section_name from people.student_enrollments en
    join academics.classes cl on cl.school_id=en.school_id and cl.id=en.class_id
    left join academics.sections se on se.school_id=en.school_id and se.id=en.section_id
    where en.school_id=s.school_id and en.student_id=s.id and en.enrollment_status='active'
    order by en.enrolled_at desc nulls last limit 1) ce on true
  where s.school_id=p_school_id and s.id=p_student_id;
  if v_result is null then raise exception 'Student not found'; end if;
  return v_result;
end;
$$;
revoke all on function public.get_school_student_profile(uuid,uuid) from public,anon;
grant execute on function public.get_school_student_profile(uuid,uuid) to authenticated;
