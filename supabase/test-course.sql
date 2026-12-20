\set ON_ERROR_STOP on
create role anon;
create role authenticated;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;
\ir tec-course.sql

insert into auth.users values ('00000000-0000-4000-8000-000000000001'), ('00000000-0000-4000-8000-000000000002');
insert into tec_course.enrollment (user_id, commission)
values ('00000000-0000-4000-8000-000000000001', 'Comisi�n de prueba');

set role anon;
do $$ begin
  begin
    perform public.tec_course_identity();
    raise exception 'Una cuenta an�nima no debe entrar';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
do $$ begin
  begin
    perform public.tec_course_identity();
    raise exception 'Una cuenta sin matr�cula no debe entrar';
  exception when insufficient_privilege then null; end;
end $$;

set request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
select public.tec_course_identity();
do $$
declare batch jsonb := jsonb_build_array(jsonb_build_object(
  'id', gen_random_uuid(), 'visit', gen_random_uuid(), 'view', gen_random_uuid(),
  'page', 'obra-de-prueba', 'kind', 'active_time', 'ms', 15000, 'at', statement_timestamp()
));
begin
  perform public.tec_course_events(batch);
  perform public.tec_course_events(batch);
  begin
    perform count(*) from tec_course.evaluation_export;
    raise exception 'Un estudiante no debe poder leer la exportaci�n';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

do $$ begin
  if (select count(*) from tec_course.evaluation_export) <> 1 then
    raise exception 'El evento reintentado debe almacenarse una sola vez';
  end if;
end $$;
