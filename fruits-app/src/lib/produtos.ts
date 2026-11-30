import "server-only";
import { createPublicClient } from "./supabase/server";
import type { Produto } from "@/app/loja/tipos";

/** Catálogo público: só produtos ativos (o RLS também garante isso). */
export async function listarProdutosAtivos(): Promise<Produto[] | null> {
  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("produtos")
      .select("id, nome, preco, imagem_url")
      .eq("ativo", true)
      .order("id");
    if (error || !data) {
      console.error("[catálogo] Erro do Supabase:", error?.code, error?.message);
      return null;
    }
    return data.map((p) => ({
      id: p.id,
      nome: p.nome,
      preco: Number(p.preco),
      imagem: p.imagem_url ?? "",
    }));
  } catch (e) {
    console.error("[catálogo]", e instanceof Error ? e.message : e);
    return null;
  }
}
