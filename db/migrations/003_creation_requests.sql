-- One form submission belongs to one member. Keep the mapping after a task
-- is deleted so that a delayed retry cannot recreate it.
create table creation_requests (
  team_id text not null references teams(id),
  user_id text not null references "user"(id) on delete cascade,
  request_key uuid not null,
  project_id uuid,
  record_id uuid,
  saved_version integer,
  highest_attempt integer not null default 0 check (highest_attempt >= 0),
  check (highest_attempt = 0 or record_id is not null),
  primary key(team_id,user_id,request_key)
);

alter table creation_requests enable row level security;
alter table creation_requests force row level security;
grant select, insert (team_id,user_id,request_key,project_id),
      update (record_id,saved_version,highest_attempt) on creation_requests to relay_app;
create policy own_creations on creation_requests for all to relay_app
  using (user_id = (select current_setting('relay.user_id', true))
    and team_id in (select team_id from memberships where role in ('owner','editor')))
  with check (user_id = (select current_setting('relay.user_id', true))
    and team_id in (select team_id from memberships where role in ('owner','editor')));
