import { test, expect } from "@playwright/test";
import { resetar, irPara, adicionar, abrirCarrinho, textoDoCarrinho, totalDoModal } from "./helpers";

test.beforeEach(async ({ request, page }) => {
  await resetar(request);
  await irPara(page, "/loja/produtos");
});

test.describe("Carrinho (RF007, RF008, RF009, RF010)", () => {
  test("[RF007] começa em 'Carrinho 0' e o contador sobe ao adicionar", async ({ page }) => {
    await expect(textoDoCarrinho(page)).toContainText("Carrinho 0");
    await adicionar(page, "Banana");
    await expect(textoDoCarrinho(page)).toContainText("Carrinho 1");
    await adicionar(page, "Maçã", 2);
    await expect(textoDoCarrinho(page)).toContainText("Carrinho 3");
  });

  test("[RF010] a revisão lista os itens e mostra o total (2 bananas + 1 maçã = R$ 20,88)", async ({ page }) => {
    await adicionar(page, "Banana", 2);
    await adicionar(page, "Maçã");
    await abrirCarrinho(page);
    await expect(page.locator(".item-carrinho")).toHaveCount(2);
    await expect(page.locator(".item-carrinho", { hasText: "Banana" })).toContainText("R$ 5,99");
    await expect(totalDoModal(page)).toHaveText("Total: R$ 20,88");
  });

  test("[RF008] botões + e − alteram a quantidade e o total é recalculado na hora", async ({ page }) => {
    await adicionar(page, "Banana");
    await abrirCarrinho(page);
    const item = page.locator(".item-carrinho", { hasText: "Banana" });
    await item.getByRole("button", { name: "+" }).click();
    await expect(item.locator(".quantidade span")).toHaveText("2");
    await expect(totalDoModal(page)).toHaveText("Total: R$ 11,98");
    await item.getByRole("button", { name: "−" }).click();
    await expect(item.locator(".quantidade span")).toHaveText("1");
    await expect(totalDoModal(page)).toHaveText("Total: R$ 5,99");
  });

  test("[RF008][RF009] diminuir até zero remove o item", async ({ page }) => {
    await adicionar(page, "Banana");
    await abrirCarrinho(page);
    await page.locator(".item-carrinho").getByRole("button", { name: "−" }).click();
    await expect(page.locator(".item-carrinho")).toHaveCount(0);
    await expect(page.locator(".modal-content")).toContainText("Sua sacola está vazia.");
  });

  test("[RF009] o ✕ remove o item inteiro e mantém os outros", async ({ page }) => {
    await adicionar(page, "Banana", 3);
    await adicionar(page, "Alface");
    await abrirCarrinho(page);
    await page.locator(".item-carrinho", { hasText: "Banana" }).getByRole("button", { name: "✕" }).click();
    await expect(page.locator(".item-carrinho")).toHaveCount(1);
    await expect(totalDoModal(page)).toHaveText("Total: R$ 3,20");
    await page.locator(".modal-close").click();
    await expect(textoDoCarrinho(page)).toContainText("Carrinho 1");
  });

  test("[RF010] o carrinho continua ao navegar entre as páginas", async ({ page }) => {
    await adicionar(page, "Cenoura", 2);
    await page.getByRole("link", { name: "Sobre" }).click();
    await expect(page).toHaveURL(/\/loja\/sobre/);
    await expect(textoDoCarrinho(page)).toContainText("Carrinho 2");
    await abrirCarrinho(page);
    await expect(page.locator(".item-carrinho", { hasText: "Cenoura" })).toBeVisible();
  });

  test("[RF009] 'Limpar Sacola' esvazia o carrinho", async ({ page }) => {
    await adicionar(page, "Banana");
    await abrirCarrinho(page);
    await page.getByRole("button", { name: "Limpar Sacola" }).click();
    await expect(page.locator(".modal-content")).toContainText("Sua sacola está vazia.");
    await expect(totalDoModal(page)).toHaveText("Total: R$ 0,00");
  });

  test("fecha a sacola clicando fora dela", async ({ page }) => {
    await abrirCarrinho(page);
    await page.locator(".modal").click({ position: { x: 5, y: 5 } });
    await expect(page.locator(".modal-content")).toHaveCount(0);
  });
});
