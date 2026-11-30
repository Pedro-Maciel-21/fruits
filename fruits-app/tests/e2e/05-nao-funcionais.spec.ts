import { test, expect } from "@playwright/test";
import fs from "node:fs";
import { resetar, irPara, loginAdmin, adicionar, abrirCarrinho, ADMIN } from "./helpers";

const PRINTS = "docs/testes/evidencias/prints";
fs.mkdirSync(PRINTS, { recursive: true });

test.beforeEach(async ({ request }) => resetar(request));

const PAGINAS = ["/loja", "/loja/produtos", "/loja/sobre", "/loja/servicos", "/loja/contato", "/admin"];

test.describe("RNF002 - Tempo de carregamento (até 3 s)", () => {
  for (const url of PAGINAS) {
    test(`[RNF002] ${url} carrega em até 3 segundos`, async ({ page }) => {
      const t0 = Date.now();
      await page.goto(url, { waitUntil: "load" });
      const ms = Date.now() - t0;
      const nav = await page.evaluate(() => {
        const n = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
        return { dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd) };
      });
      console.log(`      ${url}: goto=${ms}ms | DOMContentLoaded=${nav.dcl}ms | load=${nav.load}ms`);
      expect(ms).toBeLessThanOrEqual(3000);
      expect(nav.load).toBeLessThanOrEqual(3000);
    });
  }
});

const TELAS = [
  { nome: "celular", width: 360, height: 740 },
  { nome: "tablet", width: 768, height: 1024 },
  { nome: "desktop", width: 1280, height: 800 },
];

test.describe("RNF006 - Responsividade", () => {
  for (const tela of TELAS) {
    for (const url of PAGINAS.filter((u) => u !== "/admin")) {
      test(`[RNF006] ${url} sem rolagem horizontal em ${tela.nome} (${tela.width}px)`, async ({ page }) => {
        await page.setViewportSize({ width: tela.width, height: tela.height });
        await irPara(page, url);
        const { scrollW, innerW } = await page.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth }));
        expect(scrollW).toBeLessThanOrEqual(innerW);
        // botão do carrinho sempre visível dentro da tela
        const box = await page.locator(".fx-cart-btn").boundingBox();
        expect(box).not.toBeNull();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(tela.width);
        await page.screenshot({ path: `${PRINTS}/${tela.nome}${url.replace(/\//g, "_")}.png`, fullPage: true });
      });
    }

    test(`[RNF006] sacola (modal) cabe na tela em ${tela.nome}`, async ({ page }) => {
      await page.setViewportSize({ width: tela.width, height: tela.height });
      await irPara(page, "/loja/produtos");
      await adicionar(page, "Banana", 2);
      await abrirCarrinho(page);
      const box = await page.locator(".modal-content").boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(tela.width);
      await page.screenshot({ path: `${PRINTS}/${tela.nome}_sacola.png` });
    });

    test(`[RNF006] painel admin sem rolagem horizontal em ${tela.nome}`, async ({ page }) => {
      await page.setViewportSize({ width: tela.width, height: tela.height });
      await loginAdmin(page);
      await expect(page).toHaveURL(/\/admin\/dashboard/);
      const { scrollW, innerW } = await page.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth }));
      expect(scrollW).toBeLessThanOrEqual(innerW);
      await page.screenshot({ path: `${PRINTS}/${tela.nome}_admin_dashboard.png`, fullPage: true });
    });
  }

  test("[RNF006] no celular o catálogo vira 1 coluna; no desktop, 4 colunas", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await irPara(page, "/loja/produtos");
    const colunas = async () =>
      page.evaluate(() => new Set(Array.from(document.querySelectorAll(".fx-card-produto")).map((c) => Math.round(c.getBoundingClientRect().left))).size);
    expect(await colunas()).toBe(1);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForTimeout(200);
    expect(await colunas()).toBe(4);
  });
});

test.describe("RNF007 - Segurança da comunicação", () => {
  test("[RNF007] força HTTPS futuro (HSTS) e demais cabeçalhos de segurança", async ({ request }) => {
    for (const url of ["/loja", "/loja/produtos", "/admin"]) {
      const r = await request.get(url);
      const h = r.headers();
      expect(h["strict-transport-security"]).toMatch(/max-age=\d{7,}/);
      expect(h["x-frame-options"]).toBe("DENY");
      expect(h["x-content-type-options"]).toBe("nosniff");
      expect(h["referrer-policy"]).toBeTruthy();
      expect(h["x-powered-by"]).toBeUndefined();
    }
  });

  test("[RNF007] páginas do admin nunca ficam em cache", async ({ request }) => {
    expect((await request.get("/admin")).headers()["cache-control"]).toContain("no-store");
  });

  test("[RNF007] o navegador nunca fala direto com o banco (só o servidor Next fala)", async ({ page }) => {
    const proibidas: string[] = [];
    page.on("request", (r) => {
      const u = r.url();
      if (/\/(rest|auth)\/v1\//.test(u)) proibidas.push(u);
    });
    await irPara(page, "/loja/produtos");
    await adicionar(page, "Banana");
    await loginAdmin(page);
    await expect(page).toHaveURL(/\/admin\/dashboard/);
    expect(proibidas).toEqual([]);
  });

  test("[RNF007] cookie de sessão do admin é HttpOnly, SameSite e Secure em produção", async ({ page, context }) => {
    await loginAdmin(page);
    await expect(page).toHaveURL(/\/admin\/dashboard/);
    const cookies = (await context.cookies()).filter((c) => c.name.startsWith("sb-"));
    expect(cookies.length).toBeGreaterThan(0);
    for (const c of cookies) {
      expect(c.httpOnly, `cookie ${c.name} deveria ser HttpOnly`).toBe(true);
      expect(c.sameSite).not.toBe("None");
      expect(c.secure, `cookie ${c.name} deveria ser Secure`).toBe(true);
    }
    // JavaScript da página não consegue ler a sessão
    expect(await page.evaluate(() => document.cookie)).not.toMatch(/sb-/);
  });
});

test.describe("RNF003 - Proteção de senhas", () => {
  test("[RNF003] a senha digitada nunca aparece em cookies, HTML, localStorage ou sessionStorage", async ({ page, context }) => {
    await loginAdmin(page);
    await expect(page).toHaveURL(/\/admin\/dashboard/);
    const cookies = JSON.stringify(await context.cookies());
    const html = await page.content();
    const storages = await page.evaluate(() => JSON.stringify({ l: { ...localStorage }, s: { ...sessionStorage } }));
    expect(cookies).not.toContain(ADMIN.senha);
    expect(html).not.toContain(ADMIN.senha);
    expect(storages).not.toContain(ADMIN.senha);
  });

  test("[RNF003] o campo de senha é do tipo password e a senha não vai na URL", async ({ page }) => {
    await irPara(page, "/admin");
    await expect(page.locator('input[name="senha"]')).toHaveAttribute("type", "password");
    await page.fill('input[name="email"]', ADMIN.email);
    await page.fill('input[name="senha"]', ADMIN.senha);
    await page.getByRole("button", { name: /Entrar no Painel/ }).click();
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    expect(page.url()).not.toContain(encodeURIComponent(ADMIN.senha));
    expect(page.url()).not.toContain("senha=");
  });

  test("[RNF003] o código do projeto não guarda senhas (nem tabela de senhas no schema)", async () => {
    const schema = fs.readFileSync("supabase/schema.sql", "utf8");
    expect(schema).not.toMatch(/create table[^;]*\b(password|senha)\b/i);
    const login = fs.readFileSync("src/app/admin/page.tsx", "utf8");
    expect(login).not.toMatch(/admin["']?\s*[:=]\s*["']123/);
  });
});
