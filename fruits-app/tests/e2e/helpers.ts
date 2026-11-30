import { expect, type Page, type APIRequestContext } from "@playwright/test";

export const MOCK = "http://127.0.0.1:54321";
export const ADMIN = { email: "admin@fruits.test", senha: "Teste@12345" };
export const CLIENTE = { email: "cliente@fruits.test", senha: "Teste@12345" };

// PNG 1x1 válido
export const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

export async function resetar(request: APIRequestContext) {
  const r = await request.post(`${MOCK}/__reset`);
  expect(r.ok()).toBeTruthy();
}

export async function estadoDoBanco(request: APIRequestContext) {
  return (await request.get(`${MOCK}/__state`)).json() as Promise<{
    produtos: { id: number; nome: string; preco: number; imagem_url: string | null; ativo: boolean }[];
    storage: string[];
    sessoes: number;
  }>;
}

/** Intercepta window.open (WhatsApp) e alert antes de a página carregar. */
export async function espionarWhatsApp(page: Page) {
  await page.addInitScript(() => {
    (window as any).__abertas = [];
    (window as any).__alertas = [];
    window.open = ((u: string) => { (window as any).__abertas.push(String(u)); return null; }) as any;
    window.alert = ((m: string) => { (window as any).__alertas.push(String(m)); }) as any;
  });
}

export async function irPara(page: Page, caminho: string) {
  await page.goto(caminho);
  await page.waitForLoadState("networkidle"); // espera a hidratação do React
}

export async function loginAdmin(page: Page, cred = ADMIN) {
  await irPara(page, "/admin");
  await page.fill('input[name="email"]', cred.email);
  await page.fill('input[name="senha"]', cred.senha);
  await page.getByRole("button", { name: /Entrar no Painel/ }).click();
}

export async function adicionar(page: Page, nome: string, vezes = 1) {
  const card = page.locator(".fx-card-produto", { hasText: nome });
  for (let i = 0; i < vezes; i++) await card.getByRole("button", { name: /Adicionar ao Carrinho/ }).click();
}

export const textoDoCarrinho = (page: Page) => page.locator(".fx-cart-btn");
export const totalDoModal = (page: Page) => page.locator("#carrinho-total");

export async function abrirCarrinho(page: Page) {
  await page.locator(".fx-cart-btn").click();
  await expect(page.locator(".modal-content")).toBeVisible();
}

export async function ultimaUrlWhatsApp(page: Page) {
  const abertas: string[] = await page.evaluate(() => (window as any).__abertas);
  expect(abertas.length).toBeGreaterThan(0);
  const url = abertas[abertas.length - 1];
  return { url, texto: decodeURIComponent(url.split("?text=")[1] ?? "") };
}
