create table if not exists public.transactions (
  id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (type in ('income', 'expense')),
  bucket_type text not null default 'OPERATIONAL'
    check (bucket_type in ('OPERATIONAL', 'EMERGENCY', 'INVESTMENT')),
  is_locked boolean not null default false,
  title text not null,
  amount numeric(14, 2) not null check (amount >= 0),
  category text not null,
  date date not null,
  time time without time zone not null,
  notes text,
  payment_method text not null default 'cash'
    check (payment_method in ('cash', 'qris', 'bank_transfer', 'debit_card', 'credit_card')),
  receipt_image text,
  items jsonb,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.tasks (
  id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  description text not null default '',
  due_date date,
  due_time time without time zone,
  is_completed boolean not null default false,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  completed_at bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.notes (
  id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  content text not null default '',
  category text,
  is_pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.chat_messages (
  id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Keep edit timestamps reliable for direct Supabase updates as well as the app client.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists tasks_set_updated_at on public.tasks;
create trigger tasks_set_updated_at before update on public.tasks
for each row execute function public.set_updated_at();

drop trigger if exists notes_set_updated_at on public.notes;
create trigger notes_set_updated_at before update on public.notes
for each row execute function public.set_updated_at();

create index if not exists transactions_user_date_idx
  on public.transactions (user_id, date desc, time desc);
create index if not exists tasks_user_due_date_idx
  on public.tasks (user_id, due_date, due_time);
create index if not exists notes_user_updated_at_idx
  on public.notes (user_id, updated_at desc);
create index if not exists chat_messages_user_created_at_idx
  on public.chat_messages (user_id, created_at asc);

alter table public.transactions enable row level security;
alter table public.tasks enable row level security;
alter table public.notes enable row level security;
alter table public.chat_messages enable row level security;

drop policy if exists "Users manage their own transactions" on public.transactions;
create policy "Users manage their own transactions"
  on public.transactions
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage their own tasks" on public.tasks;
create policy "Users manage their own tasks"
  on public.tasks
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage their own notes" on public.notes;
create policy "Users manage their own notes"
  on public.notes
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage their own chat messages" on public.chat_messages;
create policy "Users manage their own chat messages"
  on public.chat_messages
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update, delete on public.transactions to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, update, delete on public.notes to authenticated;
grant select, insert, update, delete on public.chat_messages to authenticated;
