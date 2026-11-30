import { test, expect } from "@playwright/test";
import { resetar, irPara, loginAdmin, estadoDoBanco, ADMIN, CLIENTE, PNG, MOCK } from "./helpers";

test.beforeEach(async ({ request }) => resetar(request));

const formProduto = (page: import("@playwright/test").Page) => page.locator("form").filter({ has: page.locator('input[name="nome"]') });

async function cadastrar(page: import("@playwright/test").Page, nome: string, preco: string, comFoto = true) {
  await page.fill('input[name="nome"]', nome);
  await page.fill('input[name="preco"]', preco);
  if (comFoto) await page.setInputFiles('input[name="imagem"]', { name: "foto.png", mimeType: "image/png", buffer: PNG });
  await page.getByRole("button", { name: "Adicionar", exact: true }).click();
}

test.describe("Login e logout do administrador (RF002, RF003)", () => {
  test("[RF002] admin com e-mail e senha corretos entra no painel", async ({ page }) => {
    await loginAdmin(page);
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    await expect(page.getByRole("heading", { name: /Painel de Gestão/ })).toBeVisible();
    await expect(page.locator("tbody tr")).toHaveCount(8);
  });

  test("[RF002] senha errada mostra erro genérico e não cria sessão", async ({ page, request }) => {
    await loginAdmin(page, { email: ADMIN.email, senha: "errada123" });
    await expect(page.locator('p[role="alert"]')).toHaveText("E-mail ou senha incorretos.");
    await expect(page).toHaveURL(/\/admin$/);
    expect((await estadoDoBanco(request)).sessoes).toBe(0);
  });

  test("[RF002] e-mail inexistente mostra a MESMA mensagem (não revela quem tem conta)", async ({ page }) => {
    await loginAdmin(page, { email: "ninguem@fruits.test", senha: "qualquer123" });
    await expect(page.locator('p[role="alert"]')).toHaveText("E-mail ou senha incorretos.");
  });

  test("[RF002] usuário comum (não admin) com senha certa NÃO entra e a sessão é encerrada", async ({ page, request }) => {
    await loginAdmin(page, CLIENTE);
    await expect(page.locator('p[role="alert"]')).toHaveText("E-mail ou senha incorretos.");
    await expect(page).toHaveURL(/\/admin$/);
    await page.goto("/admin/dashboard");
    await expect(page).toHaveURL(/\/admin$/);
    expect((await estadoDoBanco(request)).sessoes).toBe(0);
  });

  test("[RF002] abrir /admin/dashboard direto, sem login, volta para a tela de login", async ({ page }) => {
    await page.goto("/admin/dashboard");
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByText("Acesso Lojista")).toBeVisible();
  });

  test("[RF002] campos de e-mail e senha são obrigatórios e a senha fica oculta", async ({ page }) => {
    await irPara(page, "/admin");
    await expect(page.locator('input[name="senha"]')).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: /Entrar no Painel/ }).click();
    await expect(page).toHaveURL(/\/admin$/);
    const invalido = await page.locator('input[name="email"]').evaluate((i: HTMLInputElement) => !i.validity.valid);
    expect(invalido).toBe(true);
  });

  test("[RF003] 'Sair' encerra a sessão e o painel deixa de abrir", async ({ page, request }) => {
    await loginAdmin(page);
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    await page.getByRole("button", { name: "Sair" }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await page.goto("/admin/dashboard");
    await expect(page).toHaveURL(/\/admin$/);
    expect((await estadoDoBanco(request)).sessoes).toBe(0);
  });

  test("[RF003] depois de sair, o botão Voltar não reabre o painel (sem cache)", async ({ page }) => {
    await loginAdmin(page);
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    await page.getByRole("button", { name: "Sair" }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await page.goBack();
    await expect(page.getByRole("heading", { name: /Painel de Gestão/ })).toHaveCount(0);
  });
});

test.describe("Gestão do catálogo pelo dono (RF023, RF024)", () => {
  test.beforeEach(async ({ page }) => {
    await loginAdmin(page);
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
  });

  test("[RF023] cadastra produto com foto e ele aparece na loja com o preço certo", async ({ page, request }) => {
    await cadastrar(page, "Morango", "9.90");
    await expect(page.locator("tbody tr", { hasText: "Morango" })).toContainText("R$ 9,90");

    const banco = await estadoDoBanco(request);
    const novo = banco.produtos.find((p) => p.nome === "Morango")!;
    expect(novo.preco).toBe(9.9);
    expect(novo.imagem_url).toContain("/storage/v1/object/public/produtos/");
  });

  test("[RF023] produto novo nasce disponível e aparece no catálogo do cliente", async ({ page, browser }) => {
    await expect(page.locator('input[name="ativo"]')).toBeChecked();
    await cadastrar(page, "Morango", "9.90");
    await expect(page.locator("tbody tr", { hasText: "Morango" })).toContainText("Disponível");

    const visitante = await browser.newPage();
    await irPara(visitante, "http://localhost:3100/loja/produtos");
    const card = visitante.locator(".fx-card-produto", { hasText: "Morango" });
    await expect(card.locator(".fx-card-preco")).toHaveText("R$ 9,90");
    const larg = await card.locator("img").evaluate((i: HTMLImageElement) => i.naturalWidth);
    expect(larg).toBeGreaterThan(0);
    await visitante.close();
  });

  test("[RF023] a foto enviada vai para o Storage", async ({ page, request }) => {
    const antes = (await estadoDoBanco(request)).storage.length;
    await cadastrar(page, "Morango", "9.90");
    await expect(page.locator("tbody tr", { hasText: "Morango" })).toBeVisible();
    expect((await estadoDoBanco(request)).storage.length).toBe(antes + 1);
  });

  test("[RF023] cadastra sem foto e a loja mostra o ícone no lugar", async ({ page, browser }) => {
    await cadastrar(page, "Caju", "4.00", false);
    await expect(page.locator("tbody tr", { hasText: "Caju" })).toBeVisible();
    const visitante = await browser.newPage();
    await irPara(visitante, "http://localhost:3100/loja/produtos");
    const card = visitante.locator(".fx-card-produto", { hasText: "Caju" });
    await expect(card.locator(".fx-card-img-vazio")).toBeVisible();
    await visitante.close();
  });

  test("[RF023] editar: muda nome e preço", async ({ page, request }) => {
    await page.locator("tbody tr", { hasText: "Alface" }).getByRole("button", { name: "Editar" }).click();
    await expect(page.getByText("Editando: Alface")).toBeVisible();
    await page.fill('input[name="nome"]', "Alface Crespa");
    await page.fill('input[name="preco"]', "3.75");
    await page.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page.locator("tbody tr", { hasText: "Alface Crespa" })).toContainText("R$ 3,75");
    const banco = await estadoDoBanco(request);
    expect(banco.produtos.filter((p) => p.nome.startsWith("Alface"))).toHaveLength(1);
  });

  test("[RF023] editar com nova foto troca a imagem e apaga a antiga do Storage", async ({ page, request }) => {
    await cadastrar(page, "Uva", "12.00");
    await expect(page.locator("tbody tr", { hasText: "Uva" })).toBeVisible();
    const antes = (await estadoDoBanco(request)).storage.length;
    await page.locator("tbody tr", { hasText: "Uva" }).getByRole("button", { name: "Editar" }).click();
    await page.setInputFiles('input[name="imagem"]', { name: "nova.png", mimeType: "image/png", buffer: PNG });
    await page.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page.getByText("Editando: Uva")).toHaveCount(0);
    expect((await estadoDoBanco(request)).storage.length).toBe(antes); // +1 nova, -1 antiga
  });

  test("[RF024] 'Ocultar' indisponibiliza o produto e 'Mostrar' reativa", async ({ page, request }) => {
    const linha = page.locator("tbody tr", { hasText: "Laranja" });
    await linha.getByRole("button", { name: "Ocultar" }).click();
    await expect(linha).toContainText("Oculto");
    expect((await estadoDoBanco(request)).produtos.find((p) => p.nome === "Laranja")?.ativo).toBe(false);
    await linha.getByRole("button", { name: "Mostrar" }).click();
    await expect(linha).toContainText("Disponível");
    expect((await estadoDoBanco(request)).produtos.find((p) => p.nome === "Laranja")?.ativo).toBe(true);
  });

  test("remover: pede confirmação, apaga o produto e a foto", async ({ page, request }) => {
    await cadastrar(page, "Pera", "6.00");
    await expect(page.locator("tbody tr", { hasText: "Pera" })).toBeVisible();
    const antes = await estadoDoBanco(request);

    // cancelar NÃO apaga
    page.once("dialog", (d) => d.dismiss());
    await page.locator("tbody tr", { hasText: "Pera" }).getByRole("button", { name: "Remover" }).click();
    await expect(page.locator("tbody tr", { hasText: "Pera" })).toHaveCount(1);

    // confirmar apaga
    page.once("dialog", (d) => d.accept());
    await page.locator("tbody tr", { hasText: "Pera" }).getByRole("button", { name: "Remover" }).click();
    await expect(page.locator("tbody tr", { hasText: "Pera" })).toHaveCount(0);
    const depois = await estadoDoBanco(request);
    expect(depois.produtos.length).toBe(antes.produtos.length - 1);
    expect(depois.storage.length).toBe(antes.storage.length - 1);
  });

  test("[RF023] o servidor rejeita preço vazio mesmo se a validação do navegador for burlada", async ({ page, request }) => {
    const antes = (await estadoDoBanco(request)).produtos.length;
    await formProduto(page).evaluate((f: HTMLFormElement) => (f.noValidate = true));
    await page.fill('input[name="nome"]', "Sem preço");
    await page.getByRole("button", { name: "Adicionar", exact: true }).click();
    await expect(page.locator('p[role="alert"]')).toContainText(/preço válido/i);
    expect((await estadoDoBanco(request)).produtos.length).toBe(antes);
  });

  test("[RF023] o servidor rejeita nome em branco mesmo burlando o navegador", async ({ page, request }) => {
    const antes = (await estadoDoBanco(request)).produtos.length;
    await formProduto(page).evaluate((f: HTMLFormElement) => (f.noValidate = true));
    await page.fill('input[name="nome"]', "   ");
    await page.fill('input[name="preco"]', "5");
    await page.getByRole("button", { name: "Adicionar", exact: true }).click();
    await expect(page.locator('p[role="alert"]')).toContainText(/nome/i);
    expect((await estadoDoBanco(request)).produtos.length).toBe(antes);
  });

  test("[RF023] arquivo de texto disfarçado de .jpg é recusado", async ({ page, request }) => {
    const antes = await estadoDoBanco(request);
    await page.fill('input[name="nome"]', "Falso");
    await page.fill('input[name="preco"]', "5");
    await page.setInputFiles('input[name="imagem"]', { name: "falso.jpg", mimeType: "image/jpeg", buffer: Buffer.from("isto é só texto") });
    await page.getByRole("button", { name: "Adicionar", exact: true }).click();
    await expect(page.locator('p[role="alert"]')).toContainText(/JPG, PNG ou WEBP/);
    const depois = await estadoDoBanco(request);
    expect(depois.produtos.length).toBe(antes.produtos.length);
    expect(depois.storage.length).toBe(antes.storage.length);
  });

  test("[RF023] após um erro de validação, o que o dono digitou NÃO some do formulário", async ({ page }) => {
    await page.fill('input[name="nome"]', "Uva Rubi");
    await page.fill('input[name="preco"]', "12.50");
    await page.setInputFiles('input[name="imagem"]', { name: "falso.jpg", mimeType: "image/jpeg", buffer: Buffer.from("texto") });
    await page.getByRole("button", { name: "Adicionar", exact: true }).click();
    await expect(page.locator('p[role="alert"]')).toBeVisible();
    await expect(page.locator('input[name="nome"]')).toHaveValue("Uva Rubi");
    await expect(page.locator('input[name="preco"]')).toHaveValue(/12[.,]5/);
  });

  test("segurança: nome com HTML/script é exibido como texto e não executa (XSS)", async ({ page, browser }) => {
    const ataque = `<img src=x onerror="window.__xss=1">Hack`;
    await cadastrar(page, ataque, "1.00", false);
    await expect(page.locator("tbody tr", { hasText: "Hack" })).toBeVisible();
    expect(await page.evaluate(() => (window as any).__xss)).toBeUndefined();

    const visitante = await browser.newPage();
    await irPara(visitante, "http://localhost:3100/loja/produtos");
    await expect(visitante.locator(".fx-card-nome", { hasText: "Hack" })).toContainText("<img src=x");
    expect(await visitante.evaluate(() => (window as any).__xss)).toBeUndefined();
    await visitante.close();
  });
});

test.describe("Banco protegido contra acesso direto (RLS)", () => {
  test("visitante anônimo não consegue inserir, alterar nem apagar produtos pela API", async ({ request }) => {
    const base = `${MOCK}/rest/v1/produtos`;
    const h = { apikey: "sb_publishable_mock", "content-type": "application/json" };
    expect((await request.post(base, { headers: h, data: { nome: "Invasor", preco: 1 } })).status()).toBe(403);
    expect((await request.patch(`${base}?id=eq.1`, { headers: h, data: { preco: 0.01 } })).status()).toBe(403);
    expect((await request.delete(`${base}?id=eq.1`, { headers: h })).status()).toBe(403);
    const banco = await estadoDoBanco(request);
    expect(banco.produtos).toHaveLength(8);
    expect(banco.produtos.find((p) => p.id === 1)?.preco).toBe(5.99);
  });
});
