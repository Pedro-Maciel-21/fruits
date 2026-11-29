import { Suspense } from "react";
import { connection } from "next/server";
import { listarProdutosAtivos } from "@/lib/produtos";
import ProdutosGrid from "./ProdutosGrid";

async function Catalogo() {
  await connection(); // sempre busca o catálogo atual a cada visita (nunca fica congelado no build)
  const produtos = await listarProdutosAtivos();
  if (produtos === null) {
    return <p className="fx-subtitle">Não foi possível carregar o catálogo agora. Tente novamente em instantes.</p>;
  }
  return <ProdutosGrid produtos={produtos} />;
}

export default function Produtos() {
  return (
    <section className="fx-container fx-section">
      <h1 className="fx-title">Catálogo de Produtos</h1>
      <p className="fx-subtitle">Selecionados com cuidado direto dos produtores locais</p>

      <Suspense fallback={<p className="fx-subtitle">Carregando produtos…</p>}>
        <Catalogo />
      </Suspense>
    </section>
  );
}
