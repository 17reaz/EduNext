-- Atomic catalogue creation: a failed accession insert must not leave an orphan title.
create or replace function library.create_book_with_copies(
  p_school_id uuid,
  p_title text,
  p_isbn text default null,
  p_author text default null,
  p_publisher text default null,
  p_category text default null,
  p_edition text default null,
  p_publication_year smallint default null,
  p_language text default null,
  p_shelf_location text default null,
  p_description text default null,
  p_accession_prefix text default null,
  p_copy_count integer default 1
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_book_id uuid;
  v_index integer;
  v_count integer := greatest(1, least(coalesce(p_copy_count,1),100));
  v_prefix text := nullif(pg_catalog.btrim(coalesce(p_accession_prefix,'')),'');
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id,'library.catalogue.create') then
    raise exception 'You do not have permission to create catalogue books';
  end if;
  if nullif(pg_catalog.btrim(coalesce(p_title,'')),'') is null then
    raise exception 'Book title is required';
  end if;
  if v_prefix is null then raise exception 'First accession number is required'; end if;
  insert into library.books(school_id,title,isbn,author,publisher,category,edition,publication_year,language,shelf_location,description)
  values (p_school_id,pg_catalog.btrim(p_title),nullif(pg_catalog.btrim(coalesce(p_isbn,'')),''),nullif(pg_catalog.btrim(coalesce(p_author,'')),''),
    nullif(pg_catalog.btrim(coalesce(p_publisher,'')),''),nullif(pg_catalog.btrim(coalesce(p_category,'')),''),
    nullif(pg_catalog.btrim(coalesce(p_edition,'')),''),p_publication_year,nullif(pg_catalog.btrim(coalesce(p_language,'')),''),
    nullif(pg_catalog.btrim(coalesce(p_shelf_location,'')),''),nullif(pg_catalog.btrim(coalesce(p_description,'')),''))
  returning id into v_book_id;
  for v_index in 1..v_count loop
    insert into library.book_copies(school_id,book_id,accession_no,status)
    values (p_school_id,v_book_id,case when v_count=1 then v_prefix else v_prefix || '-' || pg_catalog.lpad(v_index::text,3,'0') end,'available');
  end loop;
  return v_book_id;
exception when unique_violation then
  raise exception 'This ISBN or accession number is already registered in this school';
end;
$$;
revoke all on function library.create_book_with_copies(uuid,text,text,text,text,text,text,smallint,text,text,text,text,integer) from public, anon;
grant execute on function library.create_book_with_copies(uuid,text,text,text,text,text,text,smallint,text,text,text,text,integer) to authenticated;
