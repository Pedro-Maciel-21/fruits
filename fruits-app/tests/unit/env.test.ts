import { describe, it, expect, beforeEach, vi } from "vitest";
import { getSupabaseEnv } from "@/lib/supabase/env";

const NOMES = [
  "SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
];

describe("getSupabaseEnv (configuração do Supabase)", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    NOMES.forEach((n) => vi.stubEnv(n, ""));
  });

  it("retorna null quando nada está configurado", () => {
    expect(getSupabaseEnv()).toBeNull();
  });
  it("retorna null se só a URL existir", () => {
    vi.stubEnv("SUPABASE_URL", "https://a.supabase.co");
    expect(getSupabaseEnv()).toBeNull();
  });
  it("lê SUPABASE_URL + SUPABASE_ANON_KEY", () => {
    vi.stubEnv("SUPABASE_URL", "https://a.supabase.co");
    vi.stubEnv("SUPABASE_ANON_KEY", "eyJanon");
    expect(getSupabaseEnv()).toEqual({ url: "https://a.supabase.co", anonKey: "eyJanon" });
  });
  it("lê os nomes NEXT_PUBLIC_ (caso real do usuário)", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://b.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_x");
    expect(getSupabaseEnv()).toEqual({ url: "https://b.supabase.co", anonKey: "sb_publishable_x" });
  });
  it("prefere a chave publishable à anon quando as duas existem", () => {
    vi.stubEnv("SUPABASE_URL", "https://a.supabase.co");
    vi.stubEnv("SUPABASE_ANON_KEY", "eyJanon");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_x");
    expect(getSupabaseEnv()?.anonKey).toBe("sb_publishable_x");
  });
  it("remove espaços e aspas coladas no .env", () => {
    vi.stubEnv("SUPABASE_URL", '  "https://a.supabase.co" ');
    vi.stubEnv("SUPABASE_ANON_KEY", " 'eyJanon' ");
    expect(getSupabaseEnv()).toEqual({ url: "https://a.supabase.co", anonKey: "eyJanon" });
  });
});
