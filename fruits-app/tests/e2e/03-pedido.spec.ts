import { test, expect } from "@playwright/test";
import { resetar, irPara, adicionar, abrirCarrinho, espionarWhatsApp, ultimaUrlWhatsApp } from "./helpers";

test.beforeEach(async ({ request, page }) => {
  await resetar(request);
  await espionarWhatsApp(page);
  await irPara(page, "/loja/produtos");
  await adicionar(page, "Banana", 2);
  await adicionar(page, "Maçã");
  await abrirCarrinho(page);
});

const enviar = (page: import("@playwright/test").Page) => page.getByRole("button", { name: /Enviar via WhatsApp/ }).click();

test.describe("Finalização do pedido (RF014, RF016, RF017, RF020, RF021, RNF008)", () => {
  test("[RF021] antes de enviar, o cliente revisa itens, total e preenche o formulário", async ({ page }) => {
    await expect(page.getByText("Finalizar Pedido")).toBeVisible();
    await expect(page.locator(".item-carrinho")).toHaveCount(2);
    await expect(page.locator("#carrinho-total")).toHaveText("Total: R$ 20,88");
  });

  test("[RF021] não deixa enviar sem o nome do cliente", async ({ page }) => {
    await enviar(page);
    const alertas: string[] = await page.evaluate(() => (window as any).__alertas);
    expect(alertas.join()).toMatch(/preencha seu nome/i);
    expect(await page.evaluate(() => (window as any).__abertas.length)).toBe(0);
  });

  test("[RNF008] o pedido enviado contém cliente, itens, quantidades e total corretos", async ({ page }) => {
    await page.getByPlaceholder("Seu Nome completo").fill("Maria Souza");
    await enviar(page);
    const { url, texto } = await ultimaUrlWhatsApp(page);
    expect(url).toContain("https://wa.me/558899991234?text=");
    expect(texto).toContain("Maria Souza");
    expect(texto).toContain("2x Banana - R$ 11,98");
    expect(texto).toContain("1x Maçã - R$ 8,90");
    expect(texto).toContain("TOTAL DA COMPRA: R$ 20,88");
  });

  test("[RNF008] acentos e emojis do pedido chegam íntegros (sem corromper)", async ({ page }) => {
    await page.getByPlaceholder("Seu Nome completo").fill("José d'Ávila & Filhos");
    await enviar(page);
    const { texto } = await ultimaUrlWhatsApp(page);
    expect(texto).toContain("José d'Ávila & Filhos");
    expect(texto).toContain("🛒");
  });

  test("[RF014] sem endereço, o pedido é de retirada na loja", async ({ page }) => {
    await page.getByPlaceholder("Seu Nome completo").fill("Ana");
    await enviar(page);
    expect((await ultimaUrlWhatsApp(page)).texto).toContain("Retirada na Loja");
  });

  test("[RF014] com endereço, o pedido é de entrega naquele endereço", async ({ page }) => {
    await page.getByPlaceholder("Seu Nome completo").fill("Ana");
    await page.getByPlaceholder(/Endereço de Entrega/).fill("Rua Cícero Alencar Araripe, 123 - Centro");
    await enviar(page);
    const { texto } = await ultimaUrlWhatsApp(page);
    expect(texto).toContain("Rua Cícero Alencar Araripe, 123 - Centro");
    expect(texto).not.toContain("Retirada na Loja");
  });

  test("[RF016] o cliente escolhe entre PIX, Cartão e Dinheiro (PIX é o padrão)", async ({ page }) => {
    const select = page.locator(".checkout-form select");
    await expect(select).toHaveValue("PIX");
    await expect(select.locator("option")).toHaveText([
      "Pagamento via PIX",
      "Cartão de Crédito/Débito (Na entrega)",
      "Dinheiro vivo",
    ]);
  });

  test("[RF020] pagamento com cartão no recebimento é registrado no pedido", async ({ page }) => {
    await page.getByPlaceholder("Seu Nome completo").fill("Ana");
    await page.locator(".checkout-form select").selectOption("Cartão");
    await enviar(page);
    expect((await ultimaUrlWhatsApp(page)).texto).toContain("Pagamento:* Cartão");
  });

  test("[RF017] o campo de troco só aparece para pagamento em dinheiro", async ({ page }) => {
    await expect(page.getByPlaceholder(/troco/i)).toHaveCount(0);
    await page.locator(".checkout-form select").selectOption("Dinheiro");
    await expect(page.getByPlaceholder(/troco/i)).toBeVisible();
    await page.locator(".checkout-form select").selectOption("Cartão");
    await expect(page.getByPlaceholder(/troco/i)).toHaveCount(0);
  });

  test("[RF017] o valor do troco vai no pedido", async ({ page }) => {
    await page.getByPlaceholder("Seu Nome completo").fill("Ana");
    await page.locator(".checkout-form select").selectOption("Dinheiro");
    await page.getByPlaceholder(/troco/i).fill("50");
    await enviar(page);
    expect((await ultimaUrlWhatsApp(page)).texto).toContain("Troco para:* R$ 50");
  });
});
