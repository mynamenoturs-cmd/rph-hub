-- Aggregate totals for the administrator. File identifiers are limited to
-- the caller's own books. Do not expose object names or signed links.
create function public.rph_storage_monitor()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or public.is_admin() is not true then
    raise insufficient_privilege using message='Admin only';
  end if;
  return jsonb_build_object(
    'storageBytes',(select coalesce(sum((metadata->>'size')::bigint),0) from storage.objects),
    'dbBytes',pg_catalog.pg_database_size(current_database()),
    'missingPaths',(select count(*) from public.source_documents where storage_path is null and source_type in ('textbook','activity_book')),
    'books',coalesce((
      select jsonb_agg(jsonb_build_object('id',d.id,'bytes',(o.metadata->>'size')::bigint,'version',d.updated_at))
      from public.source_documents d join storage.objects o on o.bucket_id='source-files'
        and o.name=case when d.storage_bucket='source-files' then d.storage_path
                        when d.storage_bucket='r2' then d.metadata->'safe_move'->>'original' end
      where d.teacher_id=auth.uid() and d.source_type in ('textbook','activity_book')
        and d.updated_at is not null and d.storage_path is not null
        and split_part(o.name,'/',1)=auth.uid()::text
        and (o.metadata->>'size')::bigint=d.file_size and d.file_size>0
        and not exists(select 1 from public.source_documents other where other.id<>d.id
          and ((other.storage_bucket='source-files' and other.storage_path=o.name)
               or other.metadata->'safe_move'->>'original'=o.name))
    ),'[]'::jsonb)
  );
end;
$$;
revoke all on function public.rph_storage_monitor() from public, anon, authenticated;
grant execute on function public.rph_storage_monitor() to authenticated;
