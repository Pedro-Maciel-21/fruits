import { describe, it, expect, vi, beforeEach } from "vitest";

const order = vi.fn();
const eq = vi.fn(() => ({ order }));
const select = vi.fn(() => ({ eq }));
const from = vi.fn(() => ({ select }));

vi.mock("@/lib/supabase/server", () => ({
  createPublicClient: () => ({ from }),
}));

import { listarProdutosAtivos } from "@/lib/produtos";

describe("listarProdutosAtivos (RF004, RF005, RF006)", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("consulta só produtos ativos, ordenados por id", async () => {
    order.mockResolvedValue({ data: [], error: null });
    await listarProdutosAtivos();
    expect(from).toHaveBeenCalledWith("produtos");
    expect(eq).toHaveBeenCalledWith("ativo", true);
    expect(order).toHaveBeenCalledWith("id");
  });

  it("converte os campos para o formato da loja (nome, preço numérico, imagem)", async () => {
    order.mockResolvedValue({
      data: [{ id: 1, nome: "Banana", preco: "5.99", imagem_url: "https://x/y.jpg" }],
      error: null,
    });
    expect(await listarProdutosAtivos()).toEqual([
      { id: 1, nome: "Banana", preco: 5.99, imagem: "https://x/y.jpg" },
    ]);
  });

  it("produto sem foto vira imagem vazia (a loja mostra um ícone)", async () => {
    order.mockResolvedValue({ data: [{ id: 2, nome: "Alface", preco: 3.2, imagem_url: null }], error: null });
    const r = await listarProdutosAtivos();
    expect(r?.[0].imagem).toBe("");
  });

  it("catálogo vazio retorna lista vazia (e não null)", async () => {
    order.mockResolvedValue({ data: [], error: null });
    expect(await listarProdutosAtivos()).toEqual([]);
  });

  it("erro do banco retorna null e registra no terminal", async () => {
    order.mockResolvedValue({ data: null, error: { code: "42P01", message: "relation does not exist" } });
    expect(await listarProdutosAtivos()).toBeNull();
    expect(console.error).toHaveBeenCalled();
  });

  it("falha de rede (exceção) retorna null", async () => {
    order.mockRejectedValue(new Error("fetch failed"));
    expect(await listarProdutosAtivos()).toBeNull();
  });
});
