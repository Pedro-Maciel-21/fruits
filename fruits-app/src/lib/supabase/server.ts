import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient as createJsClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getSupabaseEnv } from "./env";
import { opcoesSeguras } from "./cookies";

/** Cliente com a sessão do usuário (cookies). Usado no painel admin. */
export async function createClient() {
  const cookieStore = await cookies(); // antes de tudo: marca a rota como dinâmica
  const env = getSupabaseEnv();
  if (!env) throw new Error("Supabase não configurado (.env.local).");

  return createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(list) {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, opcoesSeguras(options)));
        } catch {
          // chamado de um Server Component: o proxy já renova a sessão.
        }
      },
    },
  });
}

/** Cliente anônimo, sem sessão. Usado só para ler o catálogo público. */
export function createPublicClient() {
  const env = getSupabaseEnv();
  if (!env) throw new Error("Supabase não configurado (.env.local).");
  return createJsClient(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
