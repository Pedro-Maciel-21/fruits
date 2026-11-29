"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAdmin } from "@/lib/auth";

export interface Estado {
  erro?: string;
  ok?: boolean;
}

const MSG_LOGIN = "E-mail ou senha incorretos.";
const MSG_SESSAO = "Sessão expirada. Entre novamente.";
const BUCKET = "produtos";
const MAX_IMG = 2 * 1024 * 1024; // 2 MB

// ---------------------------------------------------------------- LOGIN
export async function login(_prev: Estado, formData: FormData): Promise<Estado> {
  const email = String(formData.get("email") ?? "").trim();
  const senha = String(formData.get("senha") ?? "");

  if (!email || !senha || email.length > 254 || senha.length > 200) {
    return { erro: MSG_LOGIN };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) return { erro: MSG_LOGIN };

  // Logou, mas é admin? Se não for, derruba a sessão e responde igual (não revela nada).
  const { data: ehAdmin } = await supabase.rpc("is_admin");
  if (ehAdmin !== true) {
    await supabase.auth.signOut();
    return { erro: MSG_LOGIN };
  }

  redirect("/admin/dashboard");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin");
}

// ------------------------------------------------------------ IMAGENS
function detectarTipo(bytes: Uint8Array): { mime: string; ext: string } | null {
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
function caminhoNoBucket(url: string | null): string | null {
  if (!url) return null;
  const marca = `/storage/v1/object/public/${BUCKET}/`;
  const i = url.indexOf(marca);
  if (i === -1) return null;
  const caminho = decodeURIComponent(url.slice(i + marca.length));
  return caminho && !caminho.includes("..") ? caminho : null;
}

// ------------------------------------------------------------ PRODUTOS
export async function salvarProduto(_prev: Estado, formData: FormData): Promise<Estado> {
  const admin = await getAdmin();
  if (!admin) return { erro: MSG_SESSAO };
  const { supabase } = admin;

  // id (só na edição)
  const idBruto = String(formData.get("id") ?? "");
  const id = idBruto ? Number(idBruto) : null;
  if (id !== null && !Number.isSafeInteger(id)) return { erro: "Produto inválido." };

  // nome
  const nome = String(formData.get("nome") ?? "").trim();
  if (nome.length < 1 || nome.length > 80) return { erro: "O nome deve ter de 1 a 80 caracteres." };

  // preço
  const preco = Number(String(formData.get("preco") ?? "").replace(",", "."));
  if (!Number.isFinite(preco) || preco < 0 || preco >= 100000) {
    return { erro: "Informe um preço válido (ex: 7,50)." };
  }

  const ativo = formData.get("ativo") === "on";

  // produto atual (para trocar a imagem sem deixar lixo no Storage)
  let imagemAntiga: string | null = null;
  if (id !== null) {
    const { data } = await supabase.from("produtos").select("imagem_url").eq("id", id).maybeSingle();
    imagemAntiga = data?.imagem_url ?? null;
  }

  // imagem (opcional)
  let imagemUrl: string | null = imagemAntiga;
  let caminhoNovo: string | null = null;
  const arquivo = formData.get("imagem");

  if (arquivo instanceof File && arquivo.size > 0) {
    if (arquivo.size > MAX_IMG) return { erro: "A imagem deve ter no máximo 2 MB." };

    const bytes = new Uint8Array(await arquivo.arrayBuffer());
    const tipo = detectarTipo(bytes); // confere o conteúdo real, não só a extensão
    if (!tipo) return { erro: "Envie uma imagem JPG, PNG ou WEBP." };

    caminhoNovo = `${crypto.randomUUID()}.${tipo.ext}`;
    const { error: erroUpload } = await supabase.storage
      .from(BUCKET)
      .upload(caminhoNovo, bytes, { contentType: tipo.mime, upsert: false });
    if (erroUpload) return { erro: "Não foi possível enviar a imagem." };

    imagemUrl = supabase.storage.from(BUCKET).getPublicUrl(caminhoNovo).data.publicUrl;
  }

  const dados = { nome, preco: Math.round(preco * 100) / 100, imagem_url: imagemUrl, ativo };
  const { error } =
    id === null
      ? await supabase.from("produtos").insert(dados)
      : await supabase.from("produtos").update(dados).eq("id", id);

  if (error) {
    if (caminhoNovo) await supabase.storage.from(BUCKET).remove([caminhoNovo]);
    return { erro: "Não foi possível salvar o produto." };
  }

  // trocou a foto: apaga a antiga (se era nossa)
  if (caminhoNovo) {
    const antigo = caminhoNoBucket(imagemAntiga);
    if (antigo) await supabase.storage.from(BUCKET).remove([antigo]);
  }

  revalidatePath("/admin/dashboard");
  revalidatePath("/loja/produtos");
  return { ok: true };
}

export async function alternarAtivo(id: number, ativo: boolean): Promise<Estado> {
  const admin = await getAdmin();
  if (!admin) return { erro: MSG_SESSAO };
  if (!Number.isSafeInteger(id)) return { erro: "Produto inválido." };

  const { error } = await admin.supabase.from("produtos").update({ ativo }).eq("id", id);
  if (error) return { erro: "Não foi possível atualizar o produto." };

  revalidatePath("/admin/dashboard");
  revalidatePath("/loja/produtos");
  return { ok: true };
}

export async function excluirProduto(id: number): Promise<Estado> {
  const admin = await getAdmin();
  if (!admin) return { erro: MSG_SESSAO };
  if (!Number.isSafeInteger(id)) return { erro: "Produto inválido." };
  const { supabase } = admin;

  const { data } = await supabase.from("produtos").select("imagem_url").eq("id", id).maybeSingle();
  const { error } = await supabase.from("produtos").delete().eq("id", id);
  if (error) return { erro: "Não foi possível remover o produto." };

  const caminho = caminhoNoBucket(data?.imagem_url ?? null);
  if (caminho) await supabase.storage.from(BUCKET).remove([caminho]);

  revalidatePath("/admin/dashboard");
  revalidatePath("/loja/produtos");
  return { ok: true };
}
