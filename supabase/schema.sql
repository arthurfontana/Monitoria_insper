-- =====================================================================
-- Monitoria Insper · Racionalidade Financeira — respostas dos grupos
--
-- Pode rodar no MESMO projeto Supabase de outro app (ex.: o app de inglês):
-- este script só CRIA objetos novos com prefixo "monitoria_" e não altera,
-- renomeia nem apaga nada que já exista. Pode ser executado mais de uma vez.
--
-- Como usar: Supabase → SQL Editor → New query → cole tudo → Run.
-- =====================================================================

-- 1) Tabela principal: uma linha por (empresa, turma, campo)
create table if not exists public.monitoria_respostas (
  empresa    text        not null check (char_length(empresa) between 1 and 40),
  turma      text        not null default 'principal' check (char_length(turma) between 1 and 40),
  campo      text        not null check (char_length(campo) between 1 and 60),
  valor      text        not null default '' check (char_length(valor) <= 20000),
  autor      text        check (char_length(autor) <= 60),
  updated_at timestamptz not null default now(),
  primary key (empresa, turma, campo)
);

comment on table public.monitoria_respostas is
  'Monitoria Insper: respostas dos grupos nos formulários de análise de empresas.';

-- 2) Histórico de versões (rede de segurança: nada salvo se perde ao ser sobrescrito)
create table if not exists public.monitoria_respostas_historico (
  id         bigint generated always as identity primary key,
  empresa    text not null,
  turma      text not null,
  campo      text not null,
  valor      text not null,
  autor      text,
  salvo_em   timestamptz not null default now()
);
create index if not exists monitoria_hist_idx
  on public.monitoria_respostas_historico (empresa, turma, campo, salvo_em desc);

-- 3) O servidor define o horário (o navegador não pode falsificar) e grava o histórico
create or replace function public.monitoria_respostas_before_write()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create or replace function public.monitoria_respostas_after_write()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.monitoria_respostas_historico (empresa, turma, campo, valor, autor, salvo_em)
  values (new.empresa, new.turma, new.campo, new.valor, new.autor, new.updated_at);
  return null;
end $$;

drop trigger if exists monitoria_respostas_bw on public.monitoria_respostas;
create trigger monitoria_respostas_bw
  before insert or update on public.monitoria_respostas
  for each row execute function public.monitoria_respostas_before_write();

drop trigger if exists monitoria_respostas_aw on public.monitoria_respostas;
create trigger monitoria_respostas_aw
  after insert or update on public.monitoria_respostas
  for each row execute function public.monitoria_respostas_after_write();

-- 4) Segurança (RLS). Os alunos não fazem login: a chave pública (anon /
--    publishable) só consegue LER, INSERIR e ATUALIZAR respostas das 7 empresas.
--    Ninguém apaga pelo site, e o histórico não é legível pela chave pública.
alter table public.monitoria_respostas enable row level security;
alter table public.monitoria_respostas_historico enable row level security;

drop policy if exists monitoria_select on public.monitoria_respostas;
create policy monitoria_select on public.monitoria_respostas
  for select to anon, authenticated using (true);

drop policy if exists monitoria_insert on public.monitoria_respostas;
create policy monitoria_insert on public.monitoria_respostas
  for insert to anon, authenticated
  with check (empresa in ('totvs','via_varejo','ambev','klabin','ultra','alpargatas','magalu'));

drop policy if exists monitoria_update on public.monitoria_respostas;
create policy monitoria_update on public.monitoria_respostas
  for update to anon, authenticated
  using (true)
  with check (empresa in ('totvs','via_varejo','ambev','klabin','ultra','alpargatas','magalu'));

revoke all on public.monitoria_respostas from anon, authenticated;
grant select, insert, update on public.monitoria_respostas to anon, authenticated;
revoke all on public.monitoria_respostas_historico from anon, authenticated;

-- 5) Tempo real: publica as mudanças da tabela para as páginas abertas
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'monitoria_respostas'
  ) then
    alter publication supabase_realtime add table public.monitoria_respostas;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Consultas úteis para o professor (rodar no SQL Editor):
--
-- Respostas atuais de uma empresa:
--   select campo, autor, updated_at, valor from public.monitoria_respostas
--   where empresa = 'totvs' order by campo;
--
-- Recuperar uma versão antiga de um campo:
--   select salvo_em, autor, valor from public.monitoria_respostas_historico
--   where empresa = 'totvs' and campo = 'm1' order by salvo_em desc;
--
-- Zerar as respostas de uma turma (ex.: novo semestre):
--   delete from public.monitoria_respostas where turma = 'principal';
-- ---------------------------------------------------------------------
