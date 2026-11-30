import { describe, it, expect } from "vitest";
import { validarNome, validarPreco, detectarTipo, caminhoNoBucket } from "@/lib/validacao";

describe("validarNome (RF023 - cadastrar produto)", () => {
  it("remove espaços nas pontas", () => {
    expect(validarNome("  Morango  ")).toEqual({ valor: "Morango" });
  });
  it("aceita acentos e hífen", () => {
    expect(validarNome("Batata-doce")).toEqual({ valor: "Batata-doce" });
    expect(validarNome("Maçã")).toEqual({ valor: "Maçã" });
  });
  it("rejeita nome vazio", () => {
    expect(validarNome("").erro).toBeDefined();
  });
  it("rejeita nome só com espaços", () => {
    expect(validarNome("     ").erro).toBeDefined();
  });
  it("rejeita valor ausente (null/undefined)", () => {
    expect(validarNome(null).erro).toBeDefined();
    expect(validarNome(undefined).erro).toBeDefined();
  });
  it("aceita exatamente 80 caracteres e rejeita 81", () => {
    expect(validarNome("a".repeat(80)).valor).toHaveLength(80);
    expect(validarNome("a".repeat(81)).erro).toBeDefined();
  });
});

describe("validarPreco (RF023 - cadastrar produto)", () => {
  it.each([
    ["7.50", 7.5],
    ["7,50", 7.5],
    ["12", 12],
    ["0.99", 0.99],
    ["99999.99", 99999.99],
  ])("aceita %s", (entrada, esperado) => {
    expect(validarPreco(entrada)).toEqual({ valor: esperado });
  });

  it.each(["abc", "-1", "100000", "Infinity", "NaN", "7,5,0"])("rejeita %s", (entrada) => {
    expect(validarPreco(entrada).erro).toBeDefined();
  });

  it("rejeita preço vazio (não pode virar R$ 0,00)", () => {
    expect(validarPreco("").erro).toBeDefined();
  });
  it("rejeita preço só com espaços", () => {
    expect(validarPreco("   ").erro).toBeDefined();
  });
  it("rejeita preço ausente (null/undefined)", () => {
    expect(validarPreco(null).erro).toBeDefined();
    expect(validarPreco(undefined).erro).toBeDefined();
  });
  it("rejeita notação científica (1e3) e hexadecimal (0x10)", () => {
    expect(validarPreco("1e3").erro).toBeDefined();
    expect(validarPreco("0x10").erro).toBeDefined();
  });
  it("rejeita preço zero", () => {
    expect(validarPreco("0").erro).toBeDefined();
  });
  it("rejeita mais de 2 casas decimais (evita erro de arredondamento)", () => {
    expect(validarPreco("1.005").erro).toBeDefined();
  });
});

describe("detectarTipo (segurança do upload de imagem)", () => {
  it("reconhece JPEG", () => {
    expect(detectarTipo(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toEqual({ mime: "image/jpeg", ext: "jpg" });
  });
  it("reconhece PNG", () => {
    expect(detectarTipo(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]))).toEqual({ mime: "image/png", ext: "png" });
  });
  it("reconhece WEBP", () => {
    const b = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    expect(detectarTipo(b)).toEqual({ mime: "image/webp", ext: "webp" });
  });
  it("rejeita texto disfarçado de imagem", () => {
    expect(detectarTipo(new TextEncoder().encode("isto não é uma imagem"))).toBeNull();
  });
  it("rejeita arquivo executável (MZ)", () => {
    expect(detectarTipo(new Uint8Array([0x4d, 0x5a, 0x90, 0x00]))).toBeNull();
  });
  it("rejeita arquivo vazio ou curto demais", () => {
    expect(detectarTipo(new Uint8Array([]))).toBeNull();
    expect(detectarTipo(new Uint8Array([0xff, 0xd8]))).toBeNull();
  });
  it("RIFF que não é WEBP (ex.: WAV) é rejeitado", () => {
    const b = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]);
    expect(detectarTipo(b)).toBeNull();
  });
});

describe("caminhoNoBucket (remoção da foto antiga)", () => {
  const base = "https://x.supabase.co/storage/v1/object/public/produtos/";
  it("extrai o caminho de uma URL do nosso Storage", () => {
    expect(caminhoNoBucket(base + "abc.jpg")).toBe("abc.jpg");
  });
  it("decodifica nomes com espaço", () => {
    expect(caminhoNoBucket(base + "a%20b.png")).toBe("a b.png");
  });
  it("retorna null para URL externa (ex.: Unsplash)", () => {
    expect(caminhoNoBucket("https://images.unsplash.com/photo-1?w=600")).toBeNull();
  });
  it("retorna null para null/vazio", () => {
    expect(caminhoNoBucket(null)).toBeNull();
    expect(caminhoNoBucket("")).toBeNull();
  });
  it("bloqueia path traversal (..)", () => {
    expect(caminhoNoBucket(base + "..%2Fsegredo.jpg")).toBeNull();
  });
  it("não quebra com URL malformada (%)", () => {
    expect(() => caminhoNoBucket(base + "%E0%A4%A.jpg")).not.toThrow();
    expect(caminhoNoBucket(base + "%E0%A4%A.jpg")).toBeNull();
  });
});
