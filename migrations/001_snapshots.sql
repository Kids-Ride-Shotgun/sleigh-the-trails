create table if not exists snapshots (
  id serial primary key,
  captured_at timestamptz not null default now(),
  source text not null,
  payload jsonb not null
);

create index if not exists snapshots_captured_at_idx on snapshots (captured_at desc);
