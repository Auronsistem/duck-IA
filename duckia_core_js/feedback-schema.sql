-- DUCK-IA Stage 11: feedback de calidad con revisión humana.
-- No modifica automáticamente pesos neuronales ni convierte respuestas en hechos.
create table if not exists public.duckia_answer_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid,
  message_index integer not null check (message_index >= 0),
  rating smallint not null check (rating in (-1, 1)),
  created_at timestamptz not null default now()
);

alter table public.duckia_answer_feedback enable row level security;

drop policy if exists "Users can insert their own DuckIA feedback" on public.duckia_answer_feedback;
create policy "Users can insert their own DuckIA feedback"
  on public.duckia_answer_feedback for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can read their own DuckIA feedback" on public.duckia_answer_feedback;
create policy "Users can read their own DuckIA feedback"
  on public.duckia_answer_feedback for select
  to authenticated
  using (auth.uid() = user_id);

-- No se habilitan UPDATE ni DELETE desde el cliente.


grant select, insert on public.duckia_answer_feedback to authenticated;
