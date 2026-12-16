begin;
revoke all on members,records,revisions,workspace_state,links from public,anon,authenticated;
grant select on members,revisions to authenticated;
grant select,insert,update on workspace_state,records to authenticated;
grant select,insert,delete on links to authenticated;
create table public.project_readers(
 project_id uuid references records not null,
 recipient uuid references members not null,
 primary key(project_id,recipient)
);
alter table project_readers enable row level security;
revoke all on project_readers from public,anon,authenticated;
grant select on project_readers to authenticated;
create policy recipients on project_readers for select to authenticated using(recipient=auth.uid());
create policy restricted on records for select to authenticated using(
 kind='Project' and not archived and exists(select from members) and exists(select from project_readers where project_id=records.id)
);
create function public.project_access(project uuid, member_id uuid, enabled boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from public.records r join public.members m on m.id=r.owner where r.id=project and r.kind='Project' and r.owner=auth.uid() and m.role<>'viewer') then raise exception 'Project owner required'; end if;
 if enabled then insert into public.project_readers values(project,member_id) on conflict do nothing;
 else delete from public.project_readers where project_id=project and recipient=member_id;
 end if;
end $$;
create function public.set_member(member_id uuid, new_role text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid()=member_id or not exists(select from public.members where id=auth.uid() and role='administrator') then raise exception 'Another administrator required'; end if;
 insert into public.members values(member_id,new_role) on conflict(id) do update set role=excluded.role;
end $$;
revoke execute on function public.project_access(uuid,uuid,boolean),public.set_member(uuid,text) from public;
grant execute on function public.project_access(uuid,uuid,boolean),public.set_member(uuid,text) to authenticated;
drop policy connect on links; drop policy disconnect on links;
create policy connect on links for insert to authenticated with check(writer() and exists(select from records where id=src and (shared or owner=auth.uid())) and exists(select from records where id=dst));
create policy disconnect on links for delete to authenticated using(writer() and exists(select from records where id=src and (shared or owner=auth.uid())) and exists(select from records where id=dst));
commit;
