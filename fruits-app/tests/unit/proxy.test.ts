import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const getUser = vi.fn();
vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getUser } }),
}));

import { proxy } from "@/proxy";

const req = (path: string) => new NextRequest(`http://localhost:3000${path}`);

describe("proxy: proteção das rotas /admin (RF002)", () => {
  beforeEach(() => {
    vi.stubEnv("SUPABASE_URL", "https://a.supabase.co");
    vi.stubEnv("SUPABASE_ANON_KEY", "chave");
  });

  it("visitante sem login em /admin/dashboard é redirecionado para /admin", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    const res = await proxy(req("/admin/dashboard"));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/admin");
  });

  it("usuário logado passa para /admin/dashboard", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    const res = await proxy(req("/admin/dashboard"));
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  it("a tela de login /admin é acessível sem estar logado", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    const res = await proxy(req("/admin"));
    expect(res.status).toBe(200);
  });

  it("sem configuração do Supabase, o dashboard continua bloqueado", async () => {
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_ANON_KEY", "");
    const res = await proxy(req("/admin/dashboard"));
    expect(res.status).toBe(307);
  });

  it("sem configuração, a tela de login não é bloqueada", async () => {
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_ANON_KEY", "");
    const res = await proxy(req("/admin"));
    expect(res.status).toBe(200);
  });
});
