import "server-only";
import { createClient } from "./supabase/server";

/**
 * Retorna o admin logado ou null.
 * - getUser() valida o token no servidor do Supabase (getSession() não é confiável).
 * - is_admin() confere a tabela `admins`.
 * Toda página e toda ação do painel chama isto: não depende só do proxy.
 */
export async function getAdmin() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;

  const { data: ehAdmin } = await supabase.rpc("is_admin");
  if (ehAdmin !== true) return null;

  return { supabase, user: data.user };
}
