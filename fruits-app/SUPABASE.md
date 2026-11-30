# Configurando o Supabase (passo a passo)

1. **Criar o projeto** em https://supabase.com (grátis serve).
2. **Rodar o banco:** Supabase > SQL Editor > New query > cole o conteúdo de `supabase/schema.sql` > Run.
3. **Criar o usuário do dono:** Authentication > Users > Add user > e-mail + senha forte (marque *Auto Confirm User*).
4. **Dar permissão de admin ao dono:** no SQL Editor, rode (trocando o e-mail):
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'dono@seudominio.com';
   ```
5. **Desligar cadastro público:** Authentication > Sign In / Providers > desative **"Allow new users to sign up"**.
6. **Chaves:** Project Settings > API. Copie `.env.local.example` para `.env.local` e preencha
   `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` (chave publishable ou anon). **Nunca** use a `service_role`.
7. `npm install` e `npm run dev`. Painel em `/admin`.

## Recomendado antes de publicar
- Authentication > Attack Protection: ligar **CAPTCHA** (Turnstile/hCaptcha) e manter os limites de tentativas.
- Authentication > Policies: senha mínima de 12 caracteres.
- Ligar **MFA** para a conta do dono, se possível.
- Na hospedagem (ex.: Vercel), cadastrar `SUPABASE_URL` e `SUPABASE_ANON_KEY` nas variáveis de ambiente.
