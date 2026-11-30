import { test, expect } from "@playwright/test";
import { resetar, irPara, loginAdmin, estadoDoBanco } from "./helpers";

test.beforeEach(async ({ request }) => resetar(request));

test.describe("Catálogo (RF004, RF005, RF006, RN003)", () => {
  test("[RF004] o cliente acessa o catálogo pelo menu, sem fazer login", async ({ page }) => {
    await irPara(page, "/loja");
    await page.getByRole("link", { name: "Produtos", exact: true }).click();
    await expect(page).toHaveURL(/\/loja\/produtos$/);
    await expect(page.getByRole("heading", { name: "Catálogo de Produtos" })).toBeVisible();
    await expect(page.locator(".fx-card-produto")).toHaveCount(8);
  });

  test("[RF005] cada produto mostra nome, preço em reais, foto e botão de adicionar", async ({ page }) => {
    await irPara(page, "/loja/produtos");
    const banana = page.locator(".fx-card-produto", { hasText: "Banana" });
    await expect(banana.locator(".fx-card-nome")).toHaveText("Banana");
    await expect(banana.locator(".fx-card-preco")).toHaveText("R$ 5,99");
    await expect(banana.locator("img")).toBeVisible();
    await expect(banana.getByRole("button", { name: "Adicionar ao Carrinho" })).toBeEnabled();
    // a imagem realmente carregou (não ficou quebrada)
    const larg = await banana.locator("img").evaluate((i: HTMLImageElement) => i.naturalWidth);
    expect(larg).toBeGreaterThan(0);
  });

  test("[RF005] preços dos 8 produtos conferem com o Figma", async ({ page }) => {
    await irPara(page, "/loja/produtos");
    const esperado: Record<string, string> = {
      Banana: "R$ 5,99", "Maçã": "R$ 8,90", Laranja: "R$ 4,50", Alface: "R$ 3,20",
      Tomate: "R$ 6,90", Cenoura: "R$ 4,90", Abacaxi: "R$ 7,50", "Batata-doce": "R$ 5,90",
    };
    for (const [nome, preco] of Object.entries(esperado)) {
      await expect(page.locator(".fx-card-produto", { hasText: nome }).locator(".fx-card-preco")).toHaveText(preco);
    }
  });

  test("[RF006][RN003] produto indisponível não aparece no catálogo do cliente", async ({ page, request, browser }) => {
    await loginAdmin(page);
    await expect(page).toHaveURL(/\/admin\/dashboard/);
    await page.locator("tbody tr", { hasText: "Tomate" }).getByRole("button", { name: "Ocultar" }).click();
    await expect(page.locator("tbody tr", { hasText: "Tomate" })).toContainText("Oculto");

    // visitante em outro navegador (sem sessão)
    const visitante = await browser.newPage();
    await irPara(visitante, "http://localhost:3100/loja/produtos");
    await expect(visitante.locator(".fx-card-produto")).toHaveCount(7);
    await expect(visitante.locator(".fx-card-produto", { hasText: "Tomate" })).toHaveCount(0);
    await visitante.close();

    const banco = await estadoDoBanco(request);
    expect(banco.produtos.find((p) => p.nome === "Tomate")?.ativo).toBe(false);
  });

  test("[RF006] ao mostrar de novo, o produto volta ao catálogo", async ({ page }) => {
    await loginAdmin(page);
    const linha = page.locator("tbody tr", { hasText: "Tomate" });
    await linha.getByRole("button", { name: "Ocultar" }).click();
    await expect(linha).toContainText("Oculto");
    await linha.getByRole("button", { name: "Mostrar" }).click();
    await expect(linha).toContainText("Disponível");
    await irPara(page, "/loja/produtos");
    await expect(page.locator(".fx-card-produto", { hasText: "Tomate" })).toHaveCount(1);
  });

  test("[RF004] navegação: todas as páginas do Figma abrem e destacam o menu", async ({ page }) => {
    const paginas: [string, string, string][] = [
      ["/loja", "Home", "Boas vindas ao Fruits!"],
      ["/loja/produtos", "Produtos", "Catálogo de Produtos"],
      ["/loja/sobre", "Sobre", "Sobre o Fruits"],
      ["/loja/servicos", "Serviços", "Nossos serviços"],
      ["/loja/contato", "Contato", "Fale Conosco"],
    ];
    for (const [url, menu, titulo] of paginas) {
      await irPara(page, url);
      await expect(page.getByRole("heading", { name: titulo, level: 1 })).toBeVisible();
      await expect(page.getByRole("link", { name: menu, exact: true })).toHaveAttribute("aria-current", "page");
    }
  });

  test("a raiz / leva direto à loja (não existe login de cliente)", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/loja$/);
    await expect(page.locator('input[type="password"]')).toHaveCount(0);
  });
});
