import { describe, it, expect, vi } from "vitest";
import { opcoesSeguras } from "@/lib/supabase/cookies";

describe("opcoesSeguras (RNF007 - cookie de sessão)", () => {
  it("sempre marca HttpOnly, SameSite=Lax e path=/", () => {
    expect(opcoesSeguras()).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
  });
  it("não deixa o Supabase desligar o HttpOnly", () => {
    expect(opcoesSeguras({ httpOnly: false }).httpOnly).toBe(true);
  });
  it("mantém as outras opções (ex.: maxAge)", () => {
    expect(opcoesSeguras({ maxAge: 100 })).toMatchObject({ maxAge: 100 });
  });
  it("Secure em produção", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(opcoesSeguras().secure).toBe(true);
    vi.unstubAllEnvs();
  });
  it("sem Secure em desenvolvimento (http://localhost)", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(opcoesSeguras().secure).toBe(false);
    vi.unstubAllEnvs();
  });
});
