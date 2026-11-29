-- =====================================================================
-- FRUITS · banco de dados + segurança (Supabase)
-- Cole este arquivo inteiro em: Supabase > SQL Editor > New query > Run
-- Pode rodar mais de uma vez sem problema.
-- =====================================================================

-- 1) TABELA DE PRODUTOS ------------------------------------------------
create table if not exists public.produtos (
  id          bigint generated always as identity primary key,
  nome        text          not null check (char_length(nome) between 1 and 80),
  preco       numeric(10,2) not null check (preco >= 0 and preco < 100000),
  imagem_url  text          check (imagem_url is null or char_length(imagem_url) <= 500),
  ativo       boolean       not null default true,   -- false = escondido da loja
  created_at  timestamptz   not null default now()
);

alter table public.produtos enable row level security;

-- 2) LISTA DE ADMINISTRADORES -----------------------------------------
-- Só quem está aqui pode alterar o catálogo.
-- RLS ligado e SEM nenhuma policy = ninguém lê/escreve pela API.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

-- 3) FUNÇÃO "SOU ADMIN?" ----------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admins a where a.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- 4) PERMISSÕES DA TABELA PRODUTOS (RLS) ------------------------------
-- visitante: só LÊ produtos ativos. Nunca escreve.
revoke insert, update, delete on public.produtos from anon;

drop policy if exists "publico le produtos ativos" on public.produtos;
create policy "publico le produtos ativos"
  on public.produtos for select
  to anon, authenticated
  using (ativo = true);

drop policy if exists "admin le tudo" on public.produtos;
create policy "admin le tudo"
  on public.produtos for select
  to authenticated
  using (public.is_admin());

drop policy if exists "admin insere" on public.produtos;
create policy "admin insere"
  on public.produtos for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "admin edita" on public.produtos;
create policy "admin edita"
  on public.produtos for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "admin remove" on public.produtos;
create policy "admin remove"
  on public.produtos for delete
  to authenticated
  using (public.is_admin());

-- 5) IMAGENS DOS PRODUTOS (Storage) -----------------------------------
-- Bucket público para leitura (as fotos aparecem na loja),
-- mas só admin envia/troca/apaga. Limite 2 MB, só jpg/png/webp.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('produtos', 'produtos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = 2097152,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "admin ve imagens" on storage.objects;
create policy "admin ve imagens"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'produtos' and public.is_admin());

drop policy if exists "admin envia imagens" on storage.objects;
create policy "admin envia imagens"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'produtos' and public.is_admin());

drop policy if exists "admin troca imagens" on storage.objects;
create policy "admin troca imagens"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'produtos' and public.is_admin())
  with check (bucket_id = 'produtos' and public.is_admin());

drop policy if exists "admin apaga imagens" on storage.objects;
create policy "admin apaga imagens"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'produtos' and public.is_admin());

-- 6) PRODUTOS INICIAIS (só entra se a tabela estiver vazia) -----------
insert into public.produtos (nome, preco, imagem_url)
select v.nome, v.preco, v.imagem_url
from (values
  ('Banana',      5.99, 'https://images.unsplash.com/photo-1571501679680-de32f1e7aad4?w=600&q=80'),
  ('Maçã',        8.90, 'https://images.unsplash.com/photo-1560806887-1e4cd0b6fac6?w=600&q=80'),
  ('Laranja',     4.50, 'https://images.unsplash.com/photo-1549888834-3ec93abae044?w=600&q=80'),
  ('Alface',      3.20, 'https://images.unsplash.com/photo-1622206151226-18ca2c9ab4a1?w=600&q=80'),
  ('Tomate',      6.90, 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=600&q=80'),
  ('Cenoura',     4.90, 'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?w=600&q=80'),
  ('Abacaxi',     7.50, 'https://images.unsplash.com/photo-1550258987-190a2d41a8ba?w=600&q=80'),
  ('Batata-doce', 5.90, 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=600&q=80')
) as v (nome, preco, imagem_url)
where not exists (select 1 from public.produtos);

-- 7) TORNAR O DONO ADMINISTRADOR --------------------------------------
-- Primeiro crie o usuário em: Supabase > Authentication > Users > Add user
-- (e-mail + senha forte, marque "Auto Confirm User").
-- Depois rode UMA vez, trocando pelo e-mail do dono:
--
-- insert into public.admins (user_id)
-- select id from auth.users where email = 'dono@seudominio.com';
