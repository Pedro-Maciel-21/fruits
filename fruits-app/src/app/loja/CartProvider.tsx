"use client";

import { createContext, useContext, useState } from "react";
import type { Produto } from "./tipos";

interface ItemCarrinho extends Produto {
  quantidade: number;
}

interface CartContextValue {
  totalItens: number;
  abrirCarrinho: () => void;
  adicionarAoCarrinho: (produto: Produto) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart deve ser usado dentro de <CartProvider>");
  return ctx;
}

export default function CartProvider({ children }: { children: React.ReactNode }) {
  // Estados do Carrinho
  const [carrinho, setCarrinho] = useState<ItemCarrinho[]>([]);
  const [modalAberto, setModalAberto] = useState(false);

  // Estados do Formulário de Checkout (WhatsApp)
  const [nomeCliente, setNomeCliente] = useState("");
  const [endereco, setEndereco] = useState("");
  const [metodoPagamento, setMetodoPagamento] = useState("PIX");
  const [precisaTroco, setPrecisaTroco] = useState("");

  // Cálculos do Carrinho
  const totalItens = carrinho.reduce((acc, item) => acc + item.quantidade, 0);
  const totalValor = carrinho.reduce((acc, item) => acc + item.preco * item.quantidade, 0);

  // Funções do Carrinho
  const adicionarAoCarrinho = (produto: Produto) => {
    setCarrinho((prev) => {
      const existente = prev.find((item) => item.id === produto.id);
      if (existente) {
        return prev.map((item) =>
          item.id === produto.id ? { ...item, quantidade: item.quantidade + 1 } : item
        );
      }
      return [...prev, { ...produto, quantidade: 1 }];
    });
  };

  const removerItem = (id: number) => {
    setCarrinho((prev) =>
      prev
        .map((item) => (item.id === id ? { ...item, quantidade: item.quantidade - 1 } : item))
        .filter((item) => item.quantidade > 0)
    );
  };

  const excluirItem = (id: number) => {
    setCarrinho((prev) => prev.filter((item) => item.id !== id));
  };

  const formatarPreco = (valor: number) => {
    return valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // Função para Enviar Pedido via WhatsApp
  const enviarPedidoWhatsApp = () => {
    if (!nomeCliente || carrinho.length === 0) {
      alert("Por favor, preencha seu nome e adicione itens à sacola antes de enviar o pedido.");
      return;
    }

    const telefoneHortifruti = "558899991234"; // Substitua pelo número real do comércio
    
    let textoPedido = `🛒 *NOVO PEDIDO - FRUITS*\n\n`;
    textoPedido += `👤 *Cliente:* ${nomeCliente}\n`;
    textoPedido += `📍 *Endereço:* ${endereco ? endereco : 'Retirada na Loja'}\n`;
    textoPedido += `💳 *Pagamento:* ${metodoPagamento}\n`;
    
    if (metodoPagamento === "Dinheiro" && precisaTroco) {
      textoPedido += `💵 *Troco para:* R$ ${precisaTroco}\n`;
    }
    
    textoPedido += `\n*ITENS DA SACOLA:*\n`;
    carrinho.forEach((item) => {
      textoPedido += `▪ ${item.quantidade}x ${item.nome} - R$ ${formatarPreco(item.preco * item.quantidade)}\n`;
    });

    textoPedido += `\n💰 *TOTAL DA COMPRA: R$ ${formatarPreco(totalValor)}*`;

    const textoCodificado = encodeURIComponent(textoPedido);
    const urlWhatsApp = `https://wa.me/${telefoneHortifruti}?text=${textoCodificado}`;
    
    window.open(urlWhatsApp, '_blank');
  };

  return (
    <CartContext.Provider
      value={{ totalItens, abrirCarrinho: () => setModalAberto(true), adicionarAoCarrinho }}
    >
      {children}

      {/* MODAL DA SACOLA E CHECKOUT VIA WHATSAPP */}
      {modalAberto && (
        <div className="modal active" onClick={() => setModalAberto(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <span className="modal-close" onClick={() => setModalAberto(false)}>&times;</span>
            <h2>Sua Sacola</h2>
            
            <div id="carrinho-lista" style={{ margin: "15px 0", maxHeight: "250px", overflowY: "auto", paddingRight: "10px" }}>
              {carrinho.length === 0 ? (
                <p>Sua sacola está vazia.</p>
              ) : (
                carrinho.map((item) => (
                  <div key={item.id} className="item-carrinho" style={{ borderBottom: '1px solid #eee', padding: '10px 0' }}>
                    <div className="info" style={{ flex: 1 }}>
                      <h4 style={{ margin: '0 0 5px 0', color: '#333' }}>{item.nome}</h4>
                      <span style={{ color: '#2b6e3c', fontWeight: 'bold' }}>R$ {formatarPreco(item.preco)}</span>
                    </div>
                    <div className="quantidade" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <button onClick={() => removerItem(item.id)} style={{ width: '28px', height: '28px', borderRadius: '50%', border: 'none', background: '#eaf7e6', color: '#2b6e3c', cursor: 'pointer', fontWeight: 'bold' }}>−</button>
                      <span>{item.quantidade}</span>
                      <button onClick={() => adicionarAoCarrinho(item)} style={{ width: '28px', height: '28px', borderRadius: '50%', border: 'none', background: '#eaf7e6', color: '#2b6e3c', cursor: 'pointer', fontWeight: 'bold' }}>+</button>
                    </div>
                    <button className="remover" onClick={() => excluirItem(item.id)} style={{ background: '#ff6b6b', color: 'white', border: 'none', padding: '5px 10px', borderRadius: '4px', cursor: 'pointer', marginLeft: '15px' }}>✕</button>
                  </div>
                ))
              )}
            </div>

            <div id="carrinho-total" style={{ fontSize: "1.3rem", fontWeight: "bold", textAlign: "right", margin: "15px 0", color: "#333" }}>
              Total: R$ {formatarPreco(totalValor)}
            </div>
            
            {/* FORMULÁRIO PARA O WHATSAPP */}
            {carrinho.length > 0 && (
              <div className="checkout-form" style={{ background: "#f8f9fa", padding: "15px", borderRadius: "10px", marginTop: "15px", border: "1px solid #eaeaea" }}>
                <h3 style={{ fontSize: "1.1rem", marginBottom: "12px", color: "#333" }}>Finalizar Pedido</h3>
                
                <input 
                  type="text" 
                  placeholder="Seu Nome completo" 
                  value={nomeCliente}
                  onChange={(e) => setNomeCliente(e.target.value)}
                  style={{ width: "100%", padding: "10px", marginBottom: "12px", borderRadius: "6px", border: "1px solid #ddd", fontSize: "0.95rem" }}
                  required
                />
                
                <input 
                  type="text" 
                  placeholder="Endereço de Entrega (Vazio = Retirada)" 
                  value={endereco}
                  onChange={(e) => setEndereco(e.target.value)}
                  style={{ width: "100%", padding: "10px", marginBottom: "12px", borderRadius: "6px", border: "1px solid #ddd", fontSize: "0.95rem" }}
                />

                <select 
                  value={metodoPagamento} 
                  onChange={(e) => setMetodoPagamento(e.target.value)}
                  style={{ width: "100%", padding: "10px", marginBottom: "12px", borderRadius: "6px", border: "1px solid #ddd", fontSize: "0.95rem", backgroundColor: "white" }}
                >
                  <option value="PIX">Pagamento via PIX</option>
                  <option value="Cartão">Cartão de Crédito/Débito (Na entrega)</option>
                  <option value="Dinheiro">Dinheiro vivo</option>
                </select>

                {metodoPagamento === "Dinheiro" && (
                  <input 
                    type="text" 
                    placeholder="Precisa de troco para quanto?" 
                    value={precisaTroco}
                    onChange={(e) => setPrecisaTroco(e.target.value)}
                    style={{ width: "100%", padding: "10px", marginBottom: "12px", borderRadius: "6px", border: "1px solid #ddd", fontSize: "0.95rem" }}
                  />
                )}

                <button 
                  onClick={enviarPedidoWhatsApp}
                  style={{ width: "100%", padding: "12px", background: "#25D366", color: "white", border: "none", borderRadius: "8px", fontWeight: "bold", fontSize: "1rem", cursor: "pointer", display: "flex", justifyContent: "center", alignItems: "center", gap: "8px", marginTop: "10px" }}
                >
                  <i className="fab fa-whatsapp" style={{ fontSize: "1.2rem" }}></i> Enviar via WhatsApp
                </button>
              </div>
            )}
            
            {carrinho.length > 0 && (
              <button 
                className="btn-limpar" 
                onClick={() => setCarrinho([])}
                style={{ width: "100%", padding: "10px", background: "transparent", color: "#e74c3c", border: "1px solid #e74c3c", borderRadius: "8px", marginTop: "15px", cursor: "pointer", fontWeight: "bold" }}
              >
                Limpar Sacola
              </button>
            )}
          </div>
        </div>
      )}
    </CartContext.Provider>
  );
}
