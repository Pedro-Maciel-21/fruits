// Funções puras de validação do painel admin (sem acesso a rede/banco => fáceis de testar).

export const BUCKET = "produtos";
export const MAX_IMG = 2 * 1024 * 1024; // 2 MB

export type Resultado<T> = { valor: T; erro?: undefined } | { erro: string; valor?: undefined };

export function validarNome(bruto: unknown): Resultado<string> {
  const nome = String(bruto ?? "").trim();
  if (nome.length < 1 || nome.length > 80) return { erro: "O nome deve ter de 1 a 80 caracteres." };
  return { valor: nome };
}

// Até 5 dígitos inteiros e, opcionalmente, vírgula ou ponto com 1 a 2 casas (ex.: 7, 7,5, 7.50).
const PRECO_RE = /^\d{1,5}([.,]\d{1,2})?$/;

export function validarPreco(bruto: unknown): Resultado<number> {
  const texto = String(bruto ?? "").trim();
  const erro = { erro: "Informe um preço válido maior que zero (ex: 7,50)." };
  if (!PRECO_RE.test(texto)) return erro;

  const preco = Number(texto.replace(",", "."));
  if (!(preco > 0)) return erro;
  return { valor: preco };
}

/** Descobre o tipo real da imagem pelos primeiros bytes (não confia na extensão). */
export function detectarTipo(bytes: Uint8Array): { mime: string; ext: string } | null {
  const b = bytes;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { mime: "image/png", ext: "png" };
  if (
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
  ) return { mime: "image/webp", ext: "webp" };
  return null;
}

/** Caminho do arquivo dentro do bucket, se a URL for do nosso Storage. */
export function caminhoNoBucket(url: string | null): string | null {
  if (!url) return null;
  const marca = `/storage/v1/object/public/${BUCKET}/`;
  const i = url.indexOf(marca);
  if (i === -1) return null;
  let caminho: string;
  try {
    caminho = decodeURIComponent(url.slice(i + marca.length));
  } catch {
    return null; // URL com % malformado: ignora em vez de derrubar a ação
  }
  return caminho && !caminho.includes("..") ? caminho : null;
}
