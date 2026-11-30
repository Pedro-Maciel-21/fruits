// Só no servidor: nada disso vai para o navegador (o código do cliente nunca lê estas variáveis).
// Aceita os nomes novos (publishable) e antigos (anon), com ou sem NEXT_PUBLIC_.
const limpar = (v?: string) => v?.trim().replace(/^["']|["']$/g, "") || undefined;

export function getSupabaseEnv() {
  const url = limpar(process.env.SUPABASE_URL) ?? limpar(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const anonKey =
    limpar(process.env.SUPABASE_PUBLISHABLE_KEY) ??
    limpar(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) ??
    limpar(process.env.SUPABASE_ANON_KEY) ??
    limpar(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  if (!url || !anonKey) return null;
  return { url, anonKey };
}
