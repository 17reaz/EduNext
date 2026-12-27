-- Help & Support: school-scoped knowledge base and support tickets.
insert into identity.permissions(permission_key,description) values
  ('help-support.manage.manage','Manage help articles and answer support tickets')
on conflict (permission_key) do nothing;
insert into identity.role_permissions(role_id,permission_id)
select r.id,p.id from identity.roles r cross join identity.permissions p
where r.name in ('Owner','Admin') and p.permission_key='help-support.manage.manage'
on conflict do nothing;

create table public.support_articles (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 3 and 150),
  category text not null default 'General' check (char_length(btrim(category)) between 1 and 60),
  body text not null check (char_length(btrim(body)) between 10 and 20000),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  requester_id uuid not null default auth.uid() references auth.users(id),
  requester_name text,
  subject text not null check (char_length(btrim(subject)) between 3 and 150),
  description text not null check (char_length(btrim(description)) between 10 and 5000),
  priority text not null default 'medium' check (priority in ('low','medium','high')),
  status text not null default 'open' check (status in ('open','in_progress','waiting','resolved','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id,id)
);
create table public.support_ticket_messages (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  ticket_id uuid not null,
  author_id uuid not null default auth.uid() references auth.users(id),
  is_staff boolean not null default false,
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  created_at timestamptz not null default now(),
  foreign key (school_id,ticket_id) references public.support_tickets(school_id,id) on delete cascade
);
create index support_articles_school_idx on public.support_articles(school_id,updated_at desc);
create index support_tickets_school_idx on public.support_tickets(school_id,updated_at desc);
create index support_messages_ticket_idx on public.support_ticket_messages(ticket_id,created_at);

create function private.can_manage_support(p_school_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$ select private.is_school_member(p_school_id)
  and private.has_school_permission(p_school_id,'help-support.manage.manage') $$;
revoke all on function private.can_manage_support(uuid) from public,anon;
grant execute on function private.can_manage_support(uuid) to authenticated;

create function private.support_ticket_before_write()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  if tg_op='INSERT' then
    new.requester_id := auth.uid();
    new.status := 'open';
    new.created_at := now();
    select full_name into new.requester_name from identity.profiles where id=auth.uid();
  elsif pg_trigger_depth()=1 and not private.can_manage_support(old.school_id) then
    -- A requester may only close or reopen their own ticket.
    if new.status not in ('open','closed')
       or (to_jsonb(new)-'status'-'updated_at') is distinct from (to_jsonb(old)-'status'-'updated_at') then
      raise exception 'You can only close or reopen this ticket';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger support_ticket_before_write before insert or update on public.support_tickets
  for each row execute function private.support_ticket_before_write();

create function private.support_message_before_insert()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  new.author_id := auth.uid();
  new.created_at := now();
  new.is_staff := private.can_manage_support(new.school_id)
    and not exists(select 1 from public.support_tickets where id=new.ticket_id and requester_id=auth.uid());
  return new;
end $$;
create trigger support_message_before_insert before insert on public.support_ticket_messages
  for each row execute function private.support_message_before_insert();

create function private.support_message_after_insert()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  update public.support_tickets
    set status = case when new.is_staff then 'waiting' else 'open' end
    where id=new.ticket_id;
  return new;
end $$;
create trigger support_message_after_insert after insert on public.support_ticket_messages
  for each row execute function private.support_message_after_insert();

alter table public.support_articles enable row level security;
alter table public.support_tickets enable row level security;
alter table public.support_ticket_messages enable row level security;
revoke all on public.support_articles, public.support_tickets, public.support_ticket_messages from anon, authenticated;
grant select,insert,update,delete on public.support_articles to authenticated;
grant select,insert on public.support_tickets to authenticated;
grant update (status) on public.support_tickets to authenticated;
grant select,insert on public.support_ticket_messages to authenticated;

create policy support_articles_read on public.support_articles for select to authenticated
  using ((is_published and private.is_school_member(school_id)) or private.can_manage_support(school_id));
create policy support_articles_insert on public.support_articles for insert to authenticated
  with check (private.can_manage_support(school_id));
create policy support_articles_update on public.support_articles for update to authenticated
  using (private.can_manage_support(school_id)) with check (private.can_manage_support(school_id));
create policy support_articles_delete on public.support_articles for delete to authenticated
  using (private.can_manage_support(school_id));

create policy support_tickets_read on public.support_tickets for select to authenticated
  using ((requester_id=(select auth.uid()) and private.is_school_member(school_id)) or private.can_manage_support(school_id));
create policy support_tickets_insert on public.support_tickets for insert to authenticated
  with check (requester_id=(select auth.uid()) and private.is_school_member(school_id));
create policy support_tickets_update on public.support_tickets for update to authenticated
  using ((requester_id=(select auth.uid()) and private.is_school_member(school_id)) or private.can_manage_support(school_id))
  with check ((requester_id=(select auth.uid()) and private.is_school_member(school_id)) or private.can_manage_support(school_id));

-- The ticket subquery is itself filtered by the ticket read policy.
create policy support_messages_read on public.support_ticket_messages for select to authenticated
  using (exists(select 1 from public.support_tickets t where t.id=ticket_id and t.school_id=support_ticket_messages.school_id));
create policy support_messages_insert on public.support_ticket_messages for insert to authenticated
  with check (author_id=(select auth.uid()) and exists(select 1 from public.support_tickets t
    where t.id=ticket_id and t.school_id=support_ticket_messages.school_id and t.status<>'closed'));
