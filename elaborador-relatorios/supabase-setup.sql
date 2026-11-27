-- Elaborador de Relatórios RT: tabelas, pasta de imagens e permissões.
-- Cole tudo no SQL Editor do projeto elaborador-relatorio e clique em Run. Pode rodar mais de uma vez.

-- Quem pode usar o elaborador (um e-mail por linha)
create table if not exists public.rt_membros(
  email text primary key,
  criado_em timestamptz not null default now()
);
alter table public.rt_membros enable row level security;

create or replace function public.rt_sou_membro() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.rt_membros m
                where lower(m.email) = lower(coalesce(auth.jwt()->>'email','')));
$$;
revoke all on function public.rt_sou_membro() from public, anon;
grant execute on function public.rt_sou_membro() to authenticated;

-- Dados do elaborador (cadastro, contratos, relatórios, áreas comuns)
create table if not exists public.rt_docs(
  path text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
alter table public.rt_docs enable row level security;
drop policy if exists rt_docs_membros on public.rt_docs;
create policy rt_docs_membros on public.rt_docs for all to authenticated
  using ((select public.rt_sou_membro())) with check ((select public.rt_sou_membro()));
grant select, insert, update, delete on public.rt_docs to authenticated;

-- Pasta privada de imagens (até 25 MB por arquivo)
insert into storage.buckets(id, name, public, file_size_limit)
values ('rt-imagens', 'rt-imagens', false, 26214400)
on conflict (id) do nothing;
drop policy if exists rt_img_ler on storage.objects;
drop policy if exists rt_img_enviar on storage.objects;
drop policy if exists rt_img_alterar on storage.objects;
drop policy if exists rt_img_apagar on storage.objects;
create policy rt_img_ler on storage.objects for select to authenticated
  using (bucket_id = 'rt-imagens' and (select public.rt_sou_membro()));
create policy rt_img_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'rt-imagens' and (select public.rt_sou_membro()));
create policy rt_img_alterar on storage.objects for update to authenticated
  using (bucket_id = 'rt-imagens' and (select public.rt_sou_membro()));
create policy rt_img_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'rt-imagens' and (select public.rt_sou_membro()));

-- Libera o primeiro usuário. Para incluir outras pessoas, repita esta linha com o e-mail delas.
insert into public.rt_membros(email) values ('dihegorc@gmail.com') on conflict do nothing;
