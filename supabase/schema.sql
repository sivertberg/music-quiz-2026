-- Only the server (service role) touches these tables. RLS is on with no
-- policies, so the public key can't read answers.
create table if not exists game (
  id int primary key default 1 check (id = 1),
  state jsonb not null default '{"phase":"lobby","qid":null,"hint":0}',
  quiz jsonb not null default '{"participants":[],"questions":[]}'
);
insert into game (id) values (1) on conflict do nothing;

create table if not exists teams (
  id uuid primary key default gen_random_uuid(),
  token uuid not null unique default gen_random_uuid(),
  name text not null,
  bonus int not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists teams_name_key on teams (lower(name));

create table if not exists answers (
  team_id uuid not null references teams(id) on delete cascade,
  qid text not null,
  hint int not null default 0,
  payload jsonb not null,
  marks jsonb not null default '{}',
  primary key (team_id, qid, hint)
);

alter table game enable row level security;
alter table teams enable row level security;
alter table answers enable row level security;

grant select, insert, update, delete on game, teams, answers to service_role;
revoke all on game, teams, answers from anon, authenticated;
notify pgrst, 'reload schema';
