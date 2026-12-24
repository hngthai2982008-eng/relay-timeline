create table teams (
  id text primary key,
  name text not null
);
-- Each demo account has exactly one active team.
create table memberships (
  user_id text primary key references "user"(id) on delete cascade,
  team_id text not null references teams(id),
  role text not null check (role in ('viewer','editor','owner'))
);
create index memberships_team on memberships (team_id);
create table projects (
  id uuid primary key default gen_random_uuid(),
  team_id text not null references teams(id),
  name text not null check (char_length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now(),
  unique(team_id,id)
);
create index projects_recent on projects (team_id,created_at desc);
create table tasks (
  id uuid primary key default gen_random_uuid(),
  team_id text not null,
  project_id uuid not null,
  title text not null check (char_length(trim(title)) between 1 and 100),
  start_date date not null check (start_date between date '1900-01-01' and date '9999-12-31'),
  duration integer not null check (duration between 1 and 3650),
  depends_on uuid,
  version integer not null default 1 check (version > 0),
  check (start_date + (duration - 1) <= date '9999-12-31'),
  check (depends_on <> id),
  unique(project_id,id),
  foreign key (team_id,project_id) references projects(team_id,id) on delete cascade,
  foreign key (project_id,depends_on) references tasks(project_id,id)
);
create index tasks_schedule on tasks (team_id,project_id,start_date);
create index tasks_dependencies on tasks (project_id,depends_on);
grant select on memberships, teams, projects, tasks to relay_app;
grant insert (team_id,name), update (name) on projects to relay_app;
grant insert (team_id,project_id,title,start_date,duration,depends_on),
      update (title,start_date,duration,depends_on,version), delete on tasks to relay_app;

alter table teams enable row level security;
alter table memberships enable row level security;
alter table projects enable row level security;
alter table tasks enable row level security;
alter table teams force row level security;
alter table memberships force row level security;
alter table projects force row level security;
alter table tasks force row level security;

create policy own_membership on memberships for select to relay_app
  using (user_id = (select current_setting('relay.user_id', true)));
create policy own_team on teams for select to relay_app
  using (id in (select team_id from memberships));
create policy project_read on projects for select to relay_app
  using (team_id in (select team_id from memberships));
create policy project_write on projects for all to relay_app
  using (team_id in (select team_id from memberships where role in ('owner','editor')))
  with check (team_id in (select team_id from memberships where role in ('owner','editor')));

-- Separate the team boundary from the per-operation role checks.
create policy task_team on tasks as restrictive for all to relay_app
  using (team_id in (select team_id from memberships))
  with check (team_id in (select team_id from memberships));
create policy task_read on tasks for select to relay_app
  using (exists (select 1 from memberships));
create policy task_insert on tasks for insert to relay_app
  with check (team_id in (select team_id from memberships where role in ('owner','editor')));
create policy task_delete on tasks for delete to relay_app
  using (team_id in (select team_id from memberships where role in ('owner','editor')));
create policy task_update on tasks for update to relay_app
  using (team_id in (select team_id from memberships))
  with check (team_id in (select team_id from memberships));
create policy task_editor on tasks as restrictive for update to relay_app
  using (team_id in (select team_id from memberships where role in ('editor','owner')))
  with check (team_id in (select team_id from memberships where role in ('editor','owner')));
