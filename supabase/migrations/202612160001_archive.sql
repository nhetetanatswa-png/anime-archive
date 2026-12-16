begin;
create table public.members(id uuid primary key references auth.users, role text not null check(role in ('administrator','collaborator','viewer')));
alter table members enable row level security;
grant select on members to authenticated;
create policy self on members for select to authenticated using(id=auth.uid());
create function public.writer() returns boolean language sql stable as $$
 select exists(select from public.members where id=auth.uid() and role in ('administrator','collaborator'))
$$;
create table public.records(
 id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references members,
 kind text not null, title text not null check(length(trim(title))>0),
 fields jsonb not null default '{}', shared boolean not null default false,
 archived boolean not null default false, modified timestamptz not null default clock_timestamp(),
 version int not null default 1, check(not shared or kind not in ('Inbox','Draft','Personal')),
 search tsvector generated always as(to_tsvector('simple',title||' '||kind||' '||fields::text)) stored);
create index records_fts on records using gin(search);
create index records_access on records(owner,kind);
create index records_type on records(kind,modified desc);
create table public.links(src uuid references records, dst uuid references records, relation text not null,primary key(src,dst),check(src<>dst));
create index links_reverse on links(dst);
create table public.revisions(record_id uuid references records,version int, snapshot jsonb not null, changed_by uuid default auth.uid(),primary key(record_id,version));
create table public.workspace_state(owner uuid default auth.uid() primary key references members, data jsonb not null);
alter table workspace_state enable row level security;
create policy own on workspace_state to authenticated using(owner=auth.uid() and writer()) with check(owner=auth.uid() and writer());
alter table records enable row level security;
alter table links enable row level security;
alter table revisions enable row level security;
grant select,insert,update on workspace_state,records to authenticated;
grant select,insert,delete on links to authenticated;
grant select on revisions to authenticated;
create policy readable on records for select to authenticated using(exists(select from members) and (owner=auth.uid() or shared));
create policy author on records for insert to authenticated with check(writer() and owner=auth.uid());
create policy edit on records for update to authenticated using(writer() and (owner=auth.uid() or shared)) with check(writer() and (owner=auth.uid() or shared));
create policy visible on links for select to authenticated using(exists(select from records where id=src) and exists(select from records where id=dst));
create policy connect on links for insert to authenticated with check(writer() and exists(select from records where id=src) and exists(select from records where id=dst));
create policy disconnect on links for delete to authenticated using(writer() and exists(select from records where id=src) and exists(select from records where id=dst));
create policy past on revisions for select to authenticated using(exists(select from records where id=record_id and owner=auth.uid()) and writer());
create function public.track() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.fields->>'Image' is distinct from old.fields->>'Image' and old.owner<>auth.uid() then raise exception 'Only the owner can change images';end if;
 if old.kind='Personal' and new.kind<>'Personal' then raise exception 'Keep personal records private';end if;
 if new.owner<>old.owner or new.id<>old.id or (new.shared<>old.shared and old.owner<>auth.uid()) then raise exception 'Owner only';end if;
 insert into public.revisions(record_id,version,snapshot) values(old.id,old.version,to_jsonb(old)-'search'||jsonb_build_object('edges',(select jsonb_agg(jsonb_build_array(dst,relation)) from public.links where src=old.id)));
 new.version=old.version+1;new.modified=clock_timestamp();return new;
end $$;
create trigger versioning before update on records for each row execute function track();
create function public.save_batch(items jsonb) returns void language plpgsql security invoker set search_path=public as $$
declare x jsonb; uid uuid;
begin
 for x in select * from jsonb_array_elements(items) loop
 uid=(x->>'id')::uuid;
 if (x->>'version')::int=0 then
 insert into records(id,kind,title,fields,shared,archived) values(uid,x->>'kind',x->>'title',x->'fields',(x->>'shared')::boolean,(x->>'archived')::boolean);
 else
 update records set kind=x->>'kind',title=x->>'title',fields=x->'fields',shared=(x->>'shared')::boolean,archived=(x->>'archived')::boolean where id=uid and version=(x->>'version')::int;
 if not found then raise exception 'Conflict or access denied. Reload before editing.';end if;
 delete from links where src=uid;
 end if;
 end loop;
 for x in select * from jsonb_array_elements(items) loop
 insert into links select (x->>'id')::uuid,(edge->>0)::uuid,edge->>1 from jsonb_array_elements(x->'edges') edge;
 end loop;
end $$;
revoke execute on function save_batch(jsonb) from public;
grant execute on function save_batch(jsonb) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('research','research',false,8388608,array['image/jpeg','image/png','image/webp']);
create policy upload_owner on storage.objects for insert to authenticated with check(bucket_id='research' and writer() and split_part(name,'/',1)=auth.uid()::text);
create policy read_asset on storage.objects for select to authenticated using(bucket_id='research' and exists(select from members) and (split_part(name,'/',1)=auth.uid()::text or exists(select from records r where r.fields->>'Image'=storage.objects.name and r.owner::text=split_part(storage.objects.name,'/',1))));
create function public.search_archive(words text) returns setof uuid language sql stable security invoker set search_path=public as $$ select id from records where search @@ websearch_to_tsquery('simple',words) $$;
revoke execute on function public.search_archive(text) from public;
grant execute on function public.search_archive(text) to authenticated;
commit;
