begin;

create schema if not exists tec_course;
revoke all on schema tec_course from public, anon, authenticated;

create table tec_course.enrollment (
  user_id uuid primary key references auth.users(id) on delete restrict,
  participant_id uuid not null default gen_random_uuid() unique,
  commission text check (char_length(commission) between 1 and 80),
  audience text not null default 'course' check (audience in ('course', 'external')),
  consented_at timestamptz,
  check ((audience = 'course' and commission is not null and consented_at is null)
    or (audience = 'external' and commission is null and consented_at is not null)),
  active boolean not null default true
);

create table tec_course.activity (
  participant_id uuid not null references tec_course.enrollment(participant_id),
  audience text not null check (audience in ('course', 'external')),
  commission text,
  id uuid not null,
  visit uuid not null,
  view_id uuid not null,
  page text not null check (page ~ '^[a-z0-9-]{1,100}$'),
  client_at timestamptz not null,
  received_at timestamptz not null default statement_timestamp(),
  kind text not null check (kind in (
    'sign_in', 'sign_out', 'page_open', 'page_restore', 'connected_time', 'active_time', 'click', 'reader_open',
    'list_add', 'list_remove', 'note_create', 'note_update', 'note_delete',
    'audio_playing', 'audio_pause', 'audio_seeked', 'audio_ended', 'audio_time'
  )),
  action text check (action ~ '^[a-z0-9_-]{1,100}$'),
  ms integer check (ms between 1 and 120000),
  position_ms integer check (position_ms between 0 and 172800000),
  primary key (participant_id, id),
  check ((kind in ('connected_time', 'active_time', 'audio_time')) = (ms is not null)),
  check ((kind like 'audio_%') = (position_ms is not null)),
  check ((kind in ('click', 'list_add', 'list_remove')) = (action is not null))
);

create table tec_course.external_profile (
  user_id uuid primary key references tec_course.enrollment(user_id) on delete cascade,
  first_name text not null check (char_length(first_name) between 1 and 100),
  last_name text not null check (char_length(last_name) between 1 and 100),
  age integer check (age between 0 and 125),
  sex text check (sex in ('female', 'male', 'intersex', 'other', 'prefer_not')),
  gender text check (gender in ('woman', 'man', 'nonbinary', 'other', 'prefer_not')),
  study_institution text check (char_length(study_institution) <= 160),
  study_program text check (char_length(study_program) <= 160),
  visit_purpose text check (visit_purpose in ('study', 'teaching', 'research', 'personal', 'other', 'prefer_not'))
);

create index on tec_course.activity (received_at);
create index on tec_course.activity (participant_id, client_at);
alter table tec_course.enrollment enable row level security;
alter table tec_course.activity enable row level security;
alter table tec_course.external_profile enable row level security;
revoke all on all tables in schema tec_course from public, anon, authenticated;

create function public.tec_course_identity()
returns jsonb language plpgsql stable security definer
set search_path = '' as $$
declare participant jsonb;
begin
  select jsonb_build_object('id', participant_id, 'audience', audience, 'commission', commission)
    into participant from tec_course.enrollment
    where user_id = auth.uid() and active;
  if participant is null then
    raise insufficient_privilege using message = 'Cuenta sin matrícula activa';
  end if;
  return participant;
end;
$$;

create function public.tec_course_join_external(profile jsonb, consent boolean)
returns jsonb language plpgsql security definer
set search_path = '' as $$
begin
  if not exists (select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null) then
    raise insufficient_privilege;
  end if;
  if consent is distinct from true or jsonb_typeof(profile) is distinct from 'object' then
    raise invalid_parameter_value using message = 'Se necesita un perfil y la conformidad de la persona';
  end if;
  insert into tec_course.enrollment (user_id, audience, consented_at)
  values (auth.uid(), 'external', statement_timestamp())
  on conflict (user_id) do update set active = true, consented_at = statement_timestamp()
    where tec_course.enrollment.audience = 'external';
  if not found then raise insufficient_privilege; end if;
  insert into tec_course.external_profile (
    user_id, first_name, last_name, age, sex, gender, study_institution, study_program, visit_purpose
  ) values (
    auth.uid(), nullif(btrim(profile->>'first_name'), ''), nullif(btrim(profile->>'last_name'), ''),
    nullif(profile->>'age', '')::integer, nullif(profile->>'sex', ''), nullif(profile->>'gender', ''),
    nullif(btrim(profile->>'study_institution'), ''), nullif(btrim(profile->>'study_program'), ''),
    nullif(profile->>'visit_purpose', '')
  )
  on conflict (user_id) do update set
    first_name = excluded.first_name, last_name = excluded.last_name, age = excluded.age,
    sex = excluded.sex, gender = excluded.gender, study_institution = excluded.study_institution,
    study_program = excluded.study_program, visit_purpose = excluded.visit_purpose;
  return public.tec_course_identity();
end;
$$;

create function public.tec_course_leave_external()
returns void language sql security definer
set search_path = '' as $$
  update tec_course.enrollment set active = false
    where user_id = auth.uid() and audience = 'external';
$$;

create function public.tec_course_events(batch jsonb)
returns void language plpgsql security definer
set search_path = '' as $$
declare identity jsonb := public.tec_course_identity();
begin
  if batch is null or jsonb_typeof(batch) <> 'array' or jsonb_array_length(batch) not between 1 and 40 then
    raise invalid_parameter_value using message = 'Lote inválido';
  end if;
  if pg_column_size(batch) > 32000 then
    raise invalid_parameter_value using message = 'Lote demasiado grande';
  end if;
  insert into tec_course.activity (
    participant_id, audience, commission, id, visit, view_id, page, client_at, kind, action, ms, position_ms
  )
  select (identity->>'id')::uuid, identity->>'audience', identity->>'commission',
    id, visit, "view", page, "at", kind, action, ms, position_ms
    from jsonb_to_recordset(batch) as row_data(
      id uuid, visit uuid, "view" uuid, page text, "at" timestamptz,
      kind text, action text, ms integer, position_ms integer
    )
    where "at" between statement_timestamp() - interval '2 days' and statement_timestamp() + interval '10 minutes'
  on conflict (participant_id, id) do nothing;
end;
$$;

revoke all on function public.tec_course_identity() from public, anon, authenticated;
revoke all on function public.tec_course_events(jsonb) from public, anon, authenticated;
revoke all on function public.tec_course_join_external(jsonb, boolean) from public, anon, authenticated;
revoke all on function public.tec_course_leave_external() from public, anon, authenticated;
grant execute on function public.tec_course_identity() to authenticated;
grant execute on function public.tec_course_events(jsonb) to authenticated;
grant execute on function public.tec_course_join_external(jsonb, boolean) to authenticated;
grant execute on function public.tec_course_leave_external() to authenticated;

create view tec_course.evaluation_export as
select participant_id, commission, id, visit, view_id, page, client_at, received_at, kind, action,
  ms, position_ms, audience
from tec_course.activity;
revoke all on tec_course.evaluation_export from public, anon, authenticated;

create view tec_course.evaluation_profiles as
select enrollment.participant_id,
  case
    when profile.age < 18 then 'menos de 18'
    when profile.age < 25 then '18–24'
    when profile.age < 35 then '25–34'
    when profile.age < 45 then '35–44'
    when profile.age < 55 then '45–54'
    when profile.age < 65 then '55–64'
    when profile.age >= 65 then '65 o más'
  end as age_band,
  profile.sex, profile.gender, profile.study_institution, profile.study_program, profile.visit_purpose
from tec_course.external_profile as profile
join tec_course.enrollment as enrollment using (user_id);
revoke all on tec_course.evaluation_profiles from public, anon, authenticated;

commit;
