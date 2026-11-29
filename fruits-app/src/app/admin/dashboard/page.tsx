import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/auth";
import PainelProdutos, { type ProdutoAdmin } from "./PainelProdutos";

async function Painel() {
  const admin = await getAdmin();
  if (!admin) redirect("/admin");

  const { data, error } = await admin.supabase
    .from("produtos")
    .select("id, nome, preco, imagem_url, ativo")
    .order("id");

  const produtos: ProdutoAdmin[] = (data ?? []).map((p) => ({
    id: p.id,
    nome: p.nome,
    preco: Number(p.preco),
    imagem_url: p.imagem_url,
    ativo: p.ativo,
  }));

  return <PainelProdutos produtos={produtos} erroCarregar={!!error} />;
}

export default function AdminDashboard() {
  return (
    <Suspense fallback={<p style={{ padding: 40, fontFamily: "sans-serif" }}>Carregando painel…</p>}>
      <Painel />
    </Suspense>
  );
}
