// Variáveis só do servidor (sem NEXT_PUBLIC_): nada disso vai para o navegador.
export function getSupabaseEnv() {
  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return { url, anonKey };
}
