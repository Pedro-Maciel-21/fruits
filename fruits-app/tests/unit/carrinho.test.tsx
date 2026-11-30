// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, cleanup, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CartProvider, { useCart } from "@/app/loja/CartProvider";
import type { Produto } from "@/app/loja/tipos";

const banana: Produto = { id: 1, nome: "Banana", preco: 5.99, imagem: "" };
const maca: Produto = { id: 2, nome: "Maçã", preco: 8.9, imagem: "" };

function Harness() {
  const { adicionarAoCarrinho, abrirCarrinho, totalItens } = useCart();
  return (
    <div>
      <span data-testid="qtd">{totalItens}</span>
      <button onClick={() => adicionarAoCarrinho(banana)}>add-banana</button>
      <button onClick={() => adicionarAoCarrinho(maca)}>add-maca</button>
      <button onClick={abrirCarrinho}>abrir</button>
    </div>
  );
}

const montar = () => render(<CartProvider><Harness /></CartProvider>);
const modal = () => document.querySelector(".modal-content") as HTMLElement;

describe("Carrinho (RF007, RF008, RF009, RF010)", () => {
  beforeEach(() => {
    vi.spyOn(window, "alert").mockImplementation(() => {});
  });
  afterEach(cleanup);

  it("RF007: começa vazio e adicionar item aumenta o contador", async () => {
    const u = userEvent.setup();
    montar();
    expect(screen.getByTestId("qtd").textContent).toBe("0");
    await u.click(screen.getByText("add-banana"));
    expect(screen.getByTestId("qtd").textContent).toBe("1");
  });

  it("RF007: o mesmo produto duas vezes soma a quantidade (não duplica a linha)", async () => {
    const u = userEvent.setup();
    montar();
    await u.click(screen.getByText("add-banana"));
    await u.click(screen.getByText("add-banana"));
    await u.click(screen.getByText("abrir"));
    expect(screen.getAllByRole("heading", { level: 4 })).toHaveLength(1);
    expect(screen.getByTestId("qtd").textContent).toBe("2");
  });

  it("RF010: revisão mostra itens e total formatado em reais (3 bananas = 17,97)", async () => {
    const u = userEvent.setup();
    montar();
    for (let i = 0; i < 3; i++) await u.click(screen.getByText("add-banana"));
    await u.click(screen.getByText("abrir"));
    expect(modal().textContent).toContain("Banana");
    expect(document.getElementById("carrinho-total")!.textContent).toBe("Total: R$ 17,97");
  });

  it("RF010: total soma produtos diferentes (5,99 + 8,90 = 14,89)", async () => {
    const u = userEvent.setup();
    montar();
    await u.click(screen.getByText("add-banana"));
    await u.click(screen.getByText("add-maca"));
    await u.click(screen.getByText("abrir"));
    expect(document.getElementById("carrinho-total")!.textContent).toBe("Total: R$ 14,89");
  });

  it("carrinho vazio mostra mensagem e total zerado", async () => {
    const u = userEvent.setup();
    montar();
    await u.click(screen.getByText("abrir"));
    expect(modal().textContent).toContain("Sua sacola está vazia.");
    expect(document.getElementById("carrinho-total")!.textContent).toBe("Total: R$ 0,00");
  });

  it("RF008: botão + aumenta e − diminui a quantidade, recalculando o total", async () => {
    const u = userEvent.setup();
    montar();
    await u.click(screen.getByText("add-banana"));
    await u.click(screen.getByText("abrir"));
    await u.click(within(modal()).getByText("+"));
    expect(document.getElementById("carrinho-total")!.textContent).toBe("Total: R$ 11,98");
    await u.click(within(modal()).getByText("−"));
    expect(document.getElementById("carrinho-total")!.textContent).toBe("Total: R$ 5,99");
  });

  it("RF008/RF009: diminuir de 1 para 0 remove o item", async () => {
    const u = userEvent.setup();
    montar();
    await u.click(screen.getByText("add-banana"));
    await u.click(screen.getByText("abrir"));
    await u.click(within(modal()).getByText("−"));
    expect(modal().textContent).toContain("Sua sacola está vazia.");
    expect(screen.getByTestId("qtd").textContent).toBe("0");
  });

  it("RF009: o botão ✕ remove o item inteiro, mesmo com várias unidades", async () => {
    const u = userEvent.setup();
    montar();
    await u.click(screen.getByText("add-banana"));
    await u.click(screen.getByText("add-banana"));
    await u.click(screen.getByText("add-maca"));
    await u.click(screen.getByText("abrir"));
    const botoesRemover = within(modal()).getAllByText("✕");
    await u.click(botoesRemover[0]);
    expect(modal().textContent).not.toContain("Banana");
    expect(modal().textContent).toContain("Maçã");
    expect(screen.getByTestId("qtd").textContent).toBe("1");
  });

  it("Limpar Sacola esvazia tudo", async () => {
    const u = userEvent.setup();
    montar();
    await u.click(screen.getByText("add-banana"));
    await u.click(screen.getByText("abrir"));
    await u.click(within(modal()).getByText("Limpar Sacola"));
    expect(screen.getByTestId("qtd").textContent).toBe("0");
  });

  it("fechar o modal pelo X", async () => {
    const u = userEvent.setup();
    montar();
    await u.click(screen.getByText("abrir"));
    expect(modal()).not.toBeNull();
    await u.click(document.querySelector(".modal-close")!);
    expect(modal()).toBeNull();
  });
});

describe("Finalização do pedido pelo WhatsApp (RF014, RF016, RF017, RF020, RF021, RNF008)", () => {
  let abrir: ReturnType<typeof vi.spyOn>;
  let alerta: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    abrir = vi.spyOn(window, "open").mockImplementation(() => null);
    alerta = vi.spyOn(window, "alert").mockImplementation(() => {});
  });
  afterEach(cleanup);

  async function prepararCarrinho() {
    const u = userEvent.setup();
    montar();
    await u.click(screen.getByText("add-banana"));
    await u.click(screen.getByText("add-banana"));
    await u.click(screen.getByText("add-maca"));
    await u.click(screen.getByText("abrir"));
    return u;
  }
  const textoEnviado = () => {
    const url = String(abrir.mock.calls[0][0]);
    return decodeURIComponent(url.split("?text=")[1]);
  };

  it("RF021: o formulário de finalização só aparece com itens no carrinho", async () => {
    const u = userEvent.setup();
    montar();
    await u.click(screen.getByText("abrir"));
    expect(screen.queryByText("Finalizar Pedido")).toBeNull();
  });

  it("exige o nome do cliente antes de enviar", async () => {
    const u = await prepararCarrinho();
    await u.click(screen.getByText(/Enviar via WhatsApp/));
    expect(alerta).toHaveBeenCalled();
    expect(abrir).not.toHaveBeenCalled();
  });

  it("RNF008: a mensagem contém cliente, todos os itens, quantidades e o total correto", async () => {
    const u = await prepararCarrinho();
    await u.type(screen.getByPlaceholderText("Seu Nome completo"), "Maria Souza");
    await u.click(screen.getByText(/Enviar via WhatsApp/));
    const url = String(abrir.mock.calls[0][0]);
    expect(url.startsWith("https://wa.me/558899991234?text=")).toBe(true);
    const t = textoEnviado();
    expect(t).toContain("Maria Souza");
    expect(t).toContain("2x Banana - R$ 11,98");
    expect(t).toContain("1x Maçã - R$ 8,90");
    expect(t).toContain("TOTAL DA COMPRA: R$ 20,88");
  });

  it("RF014: sem endereço = retirada na loja", async () => {
    const u = await prepararCarrinho();
    await u.type(screen.getByPlaceholderText("Seu Nome completo"), "Ana");
    await u.click(screen.getByText(/Enviar via WhatsApp/));
    expect(textoEnviado()).toContain("Retirada na Loja");
  });

  it("RF014: com endereço = entrega nesse endereço", async () => {
    const u = await prepararCarrinho();
    await u.type(screen.getByPlaceholderText("Seu Nome completo"), "Ana");
    await u.type(screen.getByPlaceholderText(/Endereço de Entrega/), "Rua A, 10 - Centro");
    await u.click(screen.getByText(/Enviar via WhatsApp/));
    expect(textoEnviado()).toContain("Rua A, 10 - Centro");
    expect(textoEnviado()).not.toContain("Retirada na Loja");
  });

  it("RF016: PIX é a forma de pagamento padrão", async () => {
    const u = await prepararCarrinho();
    await u.type(screen.getByPlaceholderText("Seu Nome completo"), "Ana");
    await u.click(screen.getByText(/Enviar via WhatsApp/));
    expect(textoEnviado()).toContain("Pagamento:* PIX");
  });

  it("RF016: as 3 formas de pagamento estão disponíveis (PIX, cartão, dinheiro)", async () => {
    await prepararCarrinho();
    const select = screen.getByRole("combobox") as HTMLSelectElement;
    expect(Array.from(select.options).map((o) => o.value)).toEqual(["PIX", "Cartão", "Dinheiro"]);
  });

  it("RF020: pagamento com cartão na entrega é registrado", async () => {
    const u = await prepararCarrinho();
    await u.type(screen.getByPlaceholderText("Seu Nome completo"), "Ana");
    await u.selectOptions(screen.getByRole("combobox"), "Cartão");
    await u.click(screen.getByText(/Enviar via WhatsApp/));
    expect(textoEnviado()).toContain("Pagamento:* Cartão");
  });

  it("RF017: campo de troco só aparece para dinheiro", async () => {
    const u = await prepararCarrinho();
    expect(screen.queryByPlaceholderText(/troco/i)).toBeNull();
    await u.selectOptions(screen.getByRole("combobox"), "Dinheiro");
    expect(screen.getByPlaceholderText(/troco/i)).not.toBeNull();
  });

  it("RF017: o valor do troco vai na mensagem", async () => {
    const u = await prepararCarrinho();
    await u.type(screen.getByPlaceholderText("Seu Nome completo"), "Ana");
    await u.selectOptions(screen.getByRole("combobox"), "Dinheiro");
    await u.type(screen.getByPlaceholderText(/troco/i), "50");
    await u.click(screen.getByText(/Enviar via WhatsApp/));
    expect(textoEnviado()).toContain("Troco para:* R$ 50");
  });

  it("RF017: troco digitado não vaza se trocar para cartão", async () => {
    const u = await prepararCarrinho();
    await u.type(screen.getByPlaceholderText("Seu Nome completo"), "Ana");
    await u.selectOptions(screen.getByRole("combobox"), "Dinheiro");
    await u.type(screen.getByPlaceholderText(/troco/i), "50");
    await u.selectOptions(screen.getByRole("combobox"), "Cartão");
    await u.click(screen.getByText(/Enviar via WhatsApp/));
    expect(textoEnviado()).not.toContain("Troco");
  });
});
