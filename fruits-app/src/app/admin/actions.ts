"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAdmin } from "@/lib/auth";
import { BUCKET, MAX_IMG, caminhoNoBucket, detectarTipo, validarNome, validarPreco } from "@/lib/validacao";

export interface Estado {
  erro?: string;
  ok?: boolean;
}

const MSG_LOGIN = "E-mail ou senha incorretos.";
const MSG_SESSAO = "Sessão expirada. Entre novamente.";

// ---------------------------------------------------------------- LOGIN
export async function login(_prev: Estado, formData: FormData): Promise<Estado> {
  const email = String(formData.get("email") ?? "").trim();
  const senha = String(formData.get("senha") ?? "");

  if (!email || !senha || email.length > 254 || senha.length > 200) {
    return { erro: MSG_LOGIN };
  }

  // Em produção a tela mostra só a mensagem genérica; em desenvolvimento mostra o motivo real.
  const detalhe = (m: string) => (process.env.NODE_ENV === "development" ? ` (detalhe: ${m})` : "");

  let supabase;
  try {
    supabase = await createClient();
  } catch (e) {
    console.error("[login]", e instanceof Error ? e.message : e);
    return { erro: "Servidor sem configuração do Supabase. Confira o .env.local." };
  }

  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) {
    console.error("[login] Supabase Auth:", error.status, error.code, error.message);
    return { erro: MSG_LOGIN + detalhe(error.message) };
  }

  // Logou, mas é admin? Se não for, derruba a sessão e responde igual (não revela nada).
  const { data: ehAdmin, error: erroAdmin } = await supabase.rpc("is_admin");
  if (erroAdmin) console.error("[login] is_admin():", erroAdmin.code, erroAdmin.message);
  if (ehAdmin !== true) {
    console.error("[login] Usuário autenticado, mas NÃO está na tabela public.admins.");
    await supabase.auth.signOut();
    return { erro: MSG_LOGIN + detalhe(erroAdmin ? erroAdmin.message : "usuário não está na tabela admins") };
  }

  redirect("/admin/dashboard");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin");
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

  // nome e preço (regras em src/lib/validacao.ts)
  const nomeValidado = validarNome(formData.get("nome"));
  if (nomeValidado.erro !== undefined) return { erro: nomeValidado.erro };
  const nome = nomeValidado.valor;

  const precoValidado = validarPreco(formData.get("preco"));
  if (precoValidado.erro !== undefined) return { erro: precoValidado.erro };
  const preco = precoValidado.valor;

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

  const dados = { nome, preco, imagem_url: imagemUrl, ativo };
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
