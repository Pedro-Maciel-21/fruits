"use client";

import type { Produto } from "../tipos";
import { useCart } from "../CartProvider";

export default function ProdutosGrid({ produtos }: { produtos: Produto[] }) {
  const { adicionarAoCarrinho } = useCart();

  const formatarPreco = (valor: number) =>
    valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  if (produtos.length === 0) {
    return <p className="fx-subtitle">Nenhum produto disponível no momento.</p>;
  }

  return (
    <div className="fx-grid-produtos">
      {produtos.map((prod) => (
        <article key={prod.id} className="fx-card-produto">
          <figure className="fx-card-img">
            {prod.imagem ? (
              <img src={prod.imagem} alt={prod.nome} />
            ) : (
              <div className="fx-card-img-vazio"><i className="far fa-image"></i></div>
            )}
          </figure>
          <div className="fx-card-body">
            <h2 className="fx-card-nome">{prod.nome}</h2>
            <p className="fx-card-preco">R$ {formatarPreco(prod.preco)}</p>
            <button className="fx-btn-add" onClick={() => adicionarAoCarrinho(prod)}>
              <i className="fas fa-plus"></i> Adicionar ao Carrinho
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
