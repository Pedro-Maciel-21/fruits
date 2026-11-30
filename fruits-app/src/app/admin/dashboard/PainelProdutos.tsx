"use client";

import { startTransition, useActionState, useEffect, useRef, useState, useTransition } from "react";
import { alternarAtivo, excluirProduto, logout, salvarProduto, type Estado } from "../actions";

export interface ProdutoAdmin {
  id: number;
  nome: string;
  preco: number;
  imagem_url: string | null;
  ativo: boolean;
}

const input = { padding: "10px", borderRadius: "4px", border: "1px solid #ddd", width: "100%" } as const;
const btn = { border: "none", padding: "6px 12px", borderRadius: "4px", cursor: "pointer", color: "white" } as const;

export default function PainelProdutos({
  produtos,
  erroCarregar,
}: {
  produtos: ProdutoAdmin[];
  erroCarregar: boolean;
}) {
  const [editando, setEditando] = useState<ProdutoAdmin | null>(null);
  const [estado, acao, salvando] = useActionState<Estado, FormData>(salvarProduto, {});
  const [pendente, iniciar] = useTransition();
  const [erroAcao, setErroAcao] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  // salvou com sucesso: limpa o formulário
  useEffect(() => {
    if (estado.ok) {
      formRef.current?.reset();
      setEditando(null);
    }
  }, [estado]);

  const executar = (fn: () => Promise<Estado>) => {
    setErroAcao("");
    iniciar(async () => {
      const r = await fn();
      if (r.erro) setErroAcao(r.erro);
    });
  };

  const remover = (p: ProdutoAdmin) => {
    if (confirm(`Remover "${p.nome}" do catálogo? Essa ação não pode ser desfeita.`)) {
      executar(() => excluirProduto(p.id));
      if (editando?.id === p.id) setEditando(null);
    }
  };

  return (
    <div style={{ padding: "40px 20px", maxWidth: "900px", margin: "0 auto", fontFamily: "sans-serif" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "32px", gap: 16, flexWrap: "wrap" }}>
        <h1 style={{ color: "#2b6e3c" }}>Painel de Gestão - Fruits</h1>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <a href="/loja" style={{ color: "#2b6e3c", textDecoration: "none", fontWeight: "bold" }}>Ver loja</a>
          <form action={logout}>
            <button type="submit" style={{ ...btn, background: "#e76f51", fontWeight: "bold" }}>Sair</button>
          </form>
        </div>
      </header>

      <section style={{ background: "#f8f9fa", padding: "20px", borderRadius: "8px", marginBottom: "30px" }}>
        <h3>{editando ? `Editando: ${editando.nome}` : "Adicionar Novo Produto"}</h3>

        {/* key: troca de produto recria o formulário com os valores novos */}
        <form
          ref={formRef}
          key={editando?.id ?? "novo"}
          // onSubmit (e não action=): o React NÃO limpa o formulário depois de enviar,
          // então se der erro de validação o dono não perde o que digitou nem a foto escolhida.
          onSubmit={(e) => {
            e.preventDefault();
            const dados = new FormData(e.currentTarget);
            startTransition(() => acao(dados));
          }} style={{ marginTop: 15, display: "grid", gap: 12 }}>
          {editando && <input type="hidden" name="id" value={editando.id} />}

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <input style={{ ...input, flex: 2, minWidth: 180 }} name="nome" placeholder="Nome (ex: Morango)" defaultValue={editando?.nome ?? ""} required maxLength={80} />
            <input style={{ ...input, flex: 1, minWidth: 120 }} name="preco" type="number" step="0.01" min="0" max="99999.99" placeholder="Preço (ex: 7.50)" defaultValue={editando?.preco ?? ""} required />
          </div>

          <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
            {editando?.imagem_url && (
              <img src={editando.imagem_url} alt="" width={48} height={48} style={{ objectFit: "cover", borderRadius: 6 }} />
            )}
            <label style={{ flex: 1, minWidth: 220, fontSize: 14 }}>
              Foto {editando ? "(deixe vazio para manter a atual)" : ""}
              <input style={{ ...input, background: "white", marginTop: 4 }} name="imagem" type="file" accept="image/jpeg,image/png,image/webp" />
              <small style={{ color: "#777" }}>JPG, PNG ou WEBP, até 2 MB.</small>
            </label>
            <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 14 }}>
              <input type="checkbox" name="ativo" defaultChecked={editando ? editando.ativo : true} />
              Disponível na loja
            </label>
          </div>

          {estado.erro && <p role="alert" style={{ color: "#c0392b" }}>{estado.erro}</p>}
          {estado.ok && !editando && <p style={{ color: "#2b6e3c" }}>Produto salvo!</p>}

          <div style={{ display: "flex", gap: 10 }}>
            <button type="submit" disabled={salvando} style={{ ...btn, background: "#2b6e3c", padding: "10px 20px" }}>
              {salvando ? "Salvando..." : editando ? "Salvar alterações" : "Adicionar"}
            </button>
            {editando && (
              <button type="button" onClick={() => setEditando(null)} style={{ ...btn, background: "#888", padding: "10px 20px" }}>
                Cancelar
              </button>
            )}
          </div>
        </form>
      </section>

      <section>
        <h3>Catálogo Atual</h3>
        {erroCarregar && <p style={{ color: "#c0392b" }}>Não foi possível carregar os produtos.</p>}
        {erroAcao && <p role="alert" style={{ color: "#c0392b" }}>{erroAcao}</p>}

        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 15, opacity: pendente ? 0.6 : 1 }}>
            <thead>
              <tr style={{ background: "#2b6e3c", color: "white", textAlign: "left" }}>
                <th style={{ padding: 12 }}>Foto</th>
                <th style={{ padding: 12 }}>Produto</th>
                <th style={{ padding: 12 }}>Preço</th>
                <th style={{ padding: 12 }}>Status</th>
                <th style={{ padding: 12 }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {produtos.length === 0 && (
                <tr><td colSpan={5} style={{ padding: 16, color: "#777" }}>Nenhum produto cadastrado.</td></tr>
              )}
              {produtos.map((p) => (
                <tr key={p.id} style={{ borderBottom: "1px solid #eee" }}>
                  <td style={{ padding: 12 }}>
                    {p.imagem_url ? (
                      <img src={p.imagem_url} alt="" width={44} height={44} style={{ objectFit: "cover", borderRadius: 6 }} />
                    ) : "—"}
                  </td>
                  <td style={{ padding: 12 }}>{p.nome}</td>
                  <td style={{ padding: 12 }}>R$ {p.preco.toFixed(2).replace(".", ",")}</td>
                  <td style={{ padding: 12, color: p.ativo ? "#2b6e3c" : "#888" }}>{p.ativo ? "Disponível" : "Oculto"}</td>
                  <td style={{ padding: 12, display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <button onClick={() => setEditando(p)} style={{ ...btn, background: "#2b6e3c" }}>Editar</button>
                    <button onClick={() => executar(() => alternarAtivo(p.id, !p.ativo))} style={{ ...btn, background: "#f4a261" }}>
                      {p.ativo ? "Ocultar" : "Mostrar"}
                    </button>
                    <button onClick={() => remover(p)} style={{ ...btn, background: "#ff6b6b" }}>Remover</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
