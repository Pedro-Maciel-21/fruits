import { describe, it, expect, vi, beforeEach } from "vitest";

// ---------- dublês (mocks) ----------
const redirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});
vi.mock("next/navigation", () => ({ redirect: (u: string) => redirect(u) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const signInWithPassword = vi.fn();
const signOut = vi.fn();
const rpc = vi.fn();
const createClient = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: () => createClient() }));

const getAdmin = vi.fn();
vi.mock("@/lib/auth", () => ({ getAdmin: () => getAdmin() }));

import { login, logout, salvarProduto, excluirProduto, alternarAtivo } from "@/app/admin/actions";

const form = (campos: Record<string, string | Blob>) => {
  const fd = new FormData();
  Object.entries(campos).forEach(([k, v]) => fd.append(k, v));
  return fd;
};

const MSG = "E-mail ou senha incorretos.";

describe("login (RF002)", () => {
  beforeEach(() => {
    redirect.mockClear();
    signInWithPassword.mockReset();
    signOut.mockReset();
    rpc.mockReset();
    createClient.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
    createClient.mockResolvedValue({ auth: { signInWithPassword, signOut }, rpc });
  });

  it("campos vazios: mensagem genérica, sem consultar o Supabase", async () => {
    const r = await login({}, form({ email: "", senha: "" }));
    expect(r.erro).toBe(MSG);
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it("rejeita e-mail ou senha absurdamente longos", async () => {
    const r = await login({}, form({ email: "a".repeat(300) + "@x.com", senha: "x" }));
    expect(r.erro).toBe(MSG);
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it("senha errada: mensagem genérica", async () => {
    signInWithPassword.mockResolvedValue({ error: { status: 400, code: "invalid_credentials", message: "Invalid login credentials" } });
    const r = await login({}, form({ email: "dono@x.com", senha: "errada" }));
    expect(r.erro).toBe(MSG);
    expect(redirect).not.toHaveBeenCalled();
  });

  it("usuário autenticado que NÃO é admin: sessão derrubada e mesma mensagem", async () => {
    signInWithPassword.mockResolvedValue({ error: null });
    rpc.mockResolvedValue({ data: false, error: null });
    const r = await login({}, form({ email: "cliente@x.com", senha: "123456" }));
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(r.erro).toBe(MSG);
    expect(redirect).not.toHaveBeenCalled();
  });

  it("a mensagem é idêntica para 'senha errada' e 'não é admin' (não revela contas)", async () => {
    signInWithPassword.mockResolvedValueOnce({ error: { message: "x" } });
    const a = await login({}, form({ email: "a@x.com", senha: "1" }));
    signInWithPassword.mockResolvedValueOnce({ error: null });
    rpc.mockResolvedValueOnce({ data: false, error: null });
    const b = await login({}, form({ email: "a@x.com", senha: "1" }));
    expect(a.erro).toBe(b.erro);
  });

  it("admin com senha correta é enviado ao dashboard", async () => {
    signInWithPassword.mockResolvedValue({ error: null });
    rpc.mockResolvedValue({ data: true, error: null });
    await expect(login({}, form({ email: "dono@x.com", senha: "certa" }))).rejects.toThrow("NEXT_REDIRECT:/admin/dashboard");
  });

  it("função is_admin com erro: nega o acesso", async () => {
    signInWithPassword.mockResolvedValue({ error: null });
    rpc.mockResolvedValue({ data: null, error: { code: "42883", message: "function does not exist" } });
    const r = await login({}, form({ email: "dono@x.com", senha: "certa" }));
    expect(r.erro).toBe(MSG);
    expect(signOut).toHaveBeenCalled();
  });

  it("Supabase sem configuração: avisa sem derrubar a página", async () => {
    createClient.mockRejectedValue(new Error("Supabase não configurado"));
    const r = await login({}, form({ email: "dono@x.com", senha: "certa" }));
    expect(r.erro).toMatch(/configuração/i);
  });
});

describe("logout (RF003)", () => {
  it("encerra a sessão e volta para /admin", async () => {
    signOut.mockReset();
    createClient.mockResolvedValue({ auth: { signOut } });
    await expect(logout()).rejects.toThrow("NEXT_REDIRECT:/admin");
    expect(signOut).toHaveBeenCalledTimes(1);
  });
});

// ---------- CRUD de produtos ----------
function fakeAdmin() {
  const insert = vi.fn().mockResolvedValue({ error: null });
  const eqUpdate = vi.fn().mockResolvedValue({ error: null });
  const update = vi.fn(() => ({ eq: eqUpdate }));
  const eqDelete = vi.fn().mockResolvedValue({ error: null });
  const del = vi.fn(() => ({ eq: eqDelete }));
  const maybeSingle = vi.fn().mockResolvedValue({ data: { imagem_url: null } });
  const selectEq = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ eq: selectEq }));
  const from = vi.fn(() => ({ insert, update, delete: del, select }));
  const upload = vi.fn().mockResolvedValue({ error: null });
  const remove = vi.fn().mockResolvedValue({ error: null });
  const getPublicUrl = vi.fn((p: string) => ({ data: { publicUrl: `https://x.supabase.co/storage/v1/object/public/produtos/${p}` } }));
  const storage = { from: vi.fn(() => ({ upload, remove, getPublicUrl })) };
  const supabase = { from, storage };
  getAdmin.mockResolvedValue({ supabase, user: { id: "u1" } });
  return { insert, update, eqUpdate, del, eqDelete, maybeSingle, upload, remove };
}

const PNG = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], "foto.png", { type: "image/png" });
const FALSA = new File(["isto é texto"], "foto.jpg", { type: "image/jpeg" });

describe("salvarProduto (RF023 cadastrar produto)", () => {
  beforeEach(() => getAdmin.mockReset());

  it("sem sessão de admin: recusa e não toca no banco", async () => {
    getAdmin.mockResolvedValue(null);
    const r = await salvarProduto({}, form({ nome: "Morango", preco: "9,90" }));
    expect(r.erro).toMatch(/sessão/i);
  });

  it("cadastra produto válido (preço com vírgula)", async () => {
    const m = fakeAdmin();
    const r = await salvarProduto({}, form({ nome: " Morango ", preco: "9,90", ativo: "on" }));
    expect(r).toEqual({ ok: true });
    expect(m.insert).toHaveBeenCalledWith({ nome: "Morango", preco: 9.9, imagem_url: null, ativo: true });
  });

  it("checkbox desmarcado grava ativo=false", async () => {
    const m = fakeAdmin();
    await salvarProduto({}, form({ nome: "Kiwi", preco: "3" }));
    expect(m.insert).toHaveBeenCalledWith(expect.objectContaining({ ativo: false }));
  });

  it("preço vazio é rejeitado (não grava R$ 0,00)", async () => {
    const m = fakeAdmin();
    const r = await salvarProduto({}, form({ nome: "Kiwi", preco: "" }));
    expect(r.erro).toBeDefined();
    expect(m.insert).not.toHaveBeenCalled();
  });

  it("nome inválido é rejeitado", async () => {
    const m = fakeAdmin();
    const r = await salvarProduto({}, form({ nome: "   ", preco: "5" }));
    expect(r.erro).toBeDefined();
    expect(m.insert).not.toHaveBeenCalled();
  });

  it("envia imagem PNG válida ao Storage e grava a URL", async () => {
    const m = fakeAdmin();
    const r = await salvarProduto({}, form({ nome: "Uva", preco: "12", ativo: "on", imagem: PNG }));
    expect(r.ok).toBe(true);
    expect(m.upload).toHaveBeenCalledWith(expect.stringMatching(/\.png$/), expect.any(Uint8Array), expect.objectContaining({ contentType: "image/png" }));
    expect(m.insert).toHaveBeenCalledWith(expect.objectContaining({ imagem_url: expect.stringContaining("/storage/v1/object/public/produtos/") }));
  });

  it("texto disfarçado de .jpg é recusado e nada é enviado", async () => {
    const m = fakeAdmin();
    const r = await salvarProduto({}, form({ nome: "Uva", preco: "12", imagem: FALSA }));
    expect(r.erro).toMatch(/JPG, PNG ou WEBP/);
    expect(m.upload).not.toHaveBeenCalled();
    expect(m.insert).not.toHaveBeenCalled();
  });

  it("imagem acima de 2 MB é recusada", async () => {
    const m = fakeAdmin();
    const grande = new File([new Uint8Array(2 * 1024 * 1024 + 1)], "g.png", { type: "image/png" });
    const r = await salvarProduto({}, form({ nome: "Uva", preco: "12", imagem: grande }));
    expect(r.erro).toMatch(/2 MB/);
    expect(m.upload).not.toHaveBeenCalled();
  });

  it("edição: atualiza pelo id e apaga a foto antiga do Storage", async () => {
    const m = fakeAdmin();
    m.maybeSingle.mockResolvedValue({ data: { imagem_url: "https://x.supabase.co/storage/v1/object/public/produtos/velha.jpg" } });
    const r = await salvarProduto({}, form({ id: "7", nome: "Uva", preco: "13", ativo: "on", imagem: PNG }));
    expect(r.ok).toBe(true);
    expect(m.eqUpdate).toHaveBeenCalledWith("id", 7);
    expect(m.remove).toHaveBeenCalledWith(["velha.jpg"]);
  });

  it("falha ao gravar no banco: imagem recém-enviada é removida (sem lixo)", async () => {
    const m = fakeAdmin();
    m.insert.mockResolvedValue({ error: { message: "rls" } });
    const r = await salvarProduto({}, form({ nome: "Uva", preco: "12", imagem: PNG }));
    expect(r.erro).toBeDefined();
    expect(m.remove).toHaveBeenCalledTimes(1);
  });

  it("id inválido é recusado", async () => {
    fakeAdmin();
    const r = await salvarProduto({}, form({ id: "abc", nome: "Uva", preco: "12" }));
    expect(r.erro).toBeDefined();
  });
});

describe("alternarAtivo (RF024 indisponibilizar produto)", () => {
  beforeEach(() => getAdmin.mockReset());
  it("sem admin: recusa", async () => {
    getAdmin.mockResolvedValue(null);
    expect((await alternarAtivo(1, false)).erro).toBeDefined();
  });
  it("oculta o produto (ativo=false)", async () => {
    const m = fakeAdmin();
    expect(await alternarAtivo(3, false)).toEqual({ ok: true });
    expect(m.update).not.toBeUndefined();
    expect(m.eqUpdate).toHaveBeenCalledWith("id", 3);
  });
  it("id inválido é recusado", async () => {
    fakeAdmin();
    expect((await alternarAtivo(1.5, true)).erro).toBeDefined();
  });
});

describe("excluirProduto (remover produto)", () => {
  beforeEach(() => getAdmin.mockReset());
  it("sem admin: recusa e nada é apagado", async () => {
    getAdmin.mockResolvedValue(null);
    expect((await excluirProduto(1)).erro).toBeDefined();
  });
  it("apaga o registro e a foto do Storage", async () => {
    const m = fakeAdmin();
    m.maybeSingle.mockResolvedValue({ data: { imagem_url: "https://x.supabase.co/storage/v1/object/public/produtos/foto.png" } });
    expect(await excluirProduto(4)).toEqual({ ok: true });
    expect(m.eqDelete).toHaveBeenCalledWith("id", 4);
    expect(m.remove).toHaveBeenCalledWith(["foto.png"]);
  });
  it("foto externa (Unsplash) não é apagada do Storage", async () => {
    const m = fakeAdmin();
    m.maybeSingle.mockResolvedValue({ data: { imagem_url: "https://images.unsplash.com/x.jpg" } });
    await excluirProduto(4);
    expect(m.remove).not.toHaveBeenCalled();
  });
});
