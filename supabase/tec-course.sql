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

create index on tec_course.activity (received_at);
create index on tec_course.activity (participant_id, client_at);
alter table tec_course.enrollment enable row level security;
alter table tec_course.activity enable row level security;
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

create function public.tec_course_join_external()
returns jsonb language plpgsql security definer
set search_path = '' as $$
begin
  if not exists (select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null) then
    raise insufficient_privilege;
  end if;
  insert into tec_course.enrollment (user_id, audience, consented_at)
  values (auth.uid(), 'external', statement_timestamp())
  on conflict (user_id) do update set active = true, consented_at = statement_timestamp()
    where tec_course.enrollment.audience = 'external';
  if not found then raise insufficient_privilege; end if;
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
revoke all on function public.tec_course_join_external() from public, anon, authenticated;
revoke all on function public.tec_course_leave_external() from public, anon, authenticated;
grant execute on function public.tec_course_identity() to authenticated;
grant execute on function public.tec_course_events(jsonb) to authenticated;
grant execute on function public.tec_course_join_external() to authenticated;
grant execute on function public.tec_course_leave_external() to authenticated;

create view tec_course.evaluation_export as
select participant_id, commission, id, visit, view_id, page, client_at, received_at, kind, action,
  ms, position_ms, audience
from tec_course.activity;
revoke all on tec_course.evaluation_export from public, anon, authenticated;

commit;
