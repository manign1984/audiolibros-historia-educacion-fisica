\set ON_ERROR_STOP on
create role anon;
create role authenticated;
create schema auth;
create table auth.users (id uuid primary key, email_confirmed_at timestamptz default statement_timestamp());
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;
\ir tec-course.sql

insert into auth.users (id) values ('00000000-0000-4000-8000-000000000001'), ('00000000-0000-4000-8000-000000000002');
insert into tec_course.enrollment (user_id, commission)
values ('00000000-0000-4000-8000-000000000001', 'Comisión de prueba');

set role anon;
do $$ begin
  begin
    perform public.tec_course_identity();
    raise exception 'Una cuenta anónima no debe entrar';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
do $$ begin
  begin
    perform public.tec_course_identity();
    raise exception 'Una cuenta sin matrícula no debe entrar';
  exception when insufficient_privilege then null; end;
end $$;

set request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
select public.tec_course_identity();
do $$ begin
  begin
    perform public.tec_course_join_external('{"first_name":"Caso","last_name":"Prueba"}', true);
    raise exception 'Una matrícula de cursada no debe cambiar de modalidad';
  exception when insufficient_privilege then null; end;
end $$;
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
    raise exception 'Un estudiante no debe poder leer la exportación';
  exception when insufficient_privilege then null; end;
end $$;
set request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
do $$
declare
  sample jsonb := '{"first_name":"Caso","last_name":"Prueba","age":24,"sex":"prefer_not","gender":"nonbinary","study_institution":"Institución de prueba","study_program":"Carrera de prueba","visit_purpose":"study"}';
  registered jsonb;
begin
  begin
    perform public.tec_course_join_external(sample, false);
    raise exception 'El alta externa requiere conformidad expresa';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.tec_course_join_external('{"first_name":"Caso","last_name":" "}', true);
    raise exception 'Un perfil incompleto no debe activar el registro';
  exception when not_null_violation then null; end;
  begin
    perform public.tec_course_identity();
    raise exception 'Un alta incompleta debe revertir la matrícula';
  exception when insufficient_privilege then null; end;
  registered := public.tec_course_join_external(sample, true);
  if registered->>'audience' <> 'external' then
    raise exception 'La colaboración opcional requiere una cuenta externa';
  end if;
  if (public.tec_course_join_external(sample, true)->>'id') is distinct from (registered->>'id') then
    raise exception 'Un reintento debe conservar el código de participante';
  end if;
  begin
    perform count(*) from tec_course.evaluation_profiles;
    raise exception 'La cuenta externa no debe poder leer perfiles de investigación';
  exception when insufficient_privilege then null; end;
  perform public.tec_course_leave_external();
  begin
    perform public.tec_course_identity();
    raise exception 'Salir de la colaboración debe suspender el registro';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

do $$ begin
  if (select count(*) from tec_course.evaluation_export) <> 1 then
    raise exception 'El evento reintentado debe almacenarse una sola vez';
  end if;
  if not exists (select 1 from tec_course.evaluation_profiles
    where age_band = '18–24' and sex = 'prefer_not' and gender = 'nonbinary' and visit_purpose = 'study') then
    raise exception 'El perfil de análisis debe conservar las variables del estudio';
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'tec_course'
    and table_name = 'evaluation_profiles' and column_name in ('user_id', 'first_name', 'last_name', 'email', 'age')) then
    raise exception 'La vista de análisis no debe incluir datos identificatorios directos ni edad exacta';
  end if;
end $$;
