// Servidor FALSO do Supabase, só para os testes de sistema rodarem sem internet e sem tocar no banco real.
// Imita: Auth (login/logout/usuário), PostgREST (tabela produtos com RLS), RPC is_admin() e Storage.
import http from "node:http";
import crypto from "node:crypto";

const PORT = Number(process.env.MOCK_PORT || 54321);
const BASE = `http://127.0.0.1:${PORT}`;

// PNG 1x1 válido
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

const USERS = [
  { id: "00000000-0000-0000-0000-0000000000a1", email: "admin@fruits.test", password: "Teste@12345", admin: true },
  { id: "00000000-0000-0000-0000-0000000000c1", email: "cliente@fruits.test", password: "Teste@12345", admin: false },
];

const SEED = [
  ["Banana", 5.99], ["Maçã", 8.9], ["Laranja", 4.5], ["Alface", 3.2],
  ["Tomate", 6.9], ["Cenoura", 4.9], ["Abacaxi", 7.5], ["Batata-doce", 5.9],
];

let produtos, storage, nextId, sessions, refresh;

function reset() {
  nextId = 1;
  storage = new Map();
  produtos = SEED.map(([nome, preco]) => {
    const path = `seed-${nextId}.png`;
    storage.set(path, { bytes: PNG, type: "image/png" });
    return { id: nextId++, nome, preco, imagem_url: `${BASE}/storage/v1/object/public/produtos/${path}`, ativo: true, created_at: new Date().toISOString() };
  });
  sessions = new Map();
  refresh = new Map();
}
reset();

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
function novaSessao(user) {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const access = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: user.id, email: user.email, role: "authenticated", aud: "authenticated", exp, session_id: crypto.randomUUID() })}.assinatura-falsa`;
  const rt = crypto.randomUUID();
  sessions.set(access, user);
  refresh.set(rt, user);
  return {
    access_token: access, token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: rt,
    user: userJson(user),
  };
}
const userJson = (u) => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email, app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" });

const usuarioDoRequest = (req) => {
  const t = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  return sessions.get(t) || null; // null = anônimo
};

function lerCorpo(req) {
  return new Promise((res) => {
    const partes = [];
    req.on("data", (c) => partes.push(c));
    req.on("end", () => res(Buffer.concat(partes)));
  });
}
const json = (res, status, obj) => {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(obj === undefined ? "" : JSON.stringify(obj));
};
const rls403 = (res, tabela = "produtos") =>
  json(res, 403, { code: "42501", message: `new row violates row-level security policy for table "${tabela}"` });

function filtroId(params) {
  const v = params.get("id");
  return v && v.startsWith("eq.") ? Number(v.slice(3)) : null;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, BASE);
  const p = url.pathname;
  const user = usuarioDoRequest(req);
  const admin = !!user?.admin;

  try {
    // ----- utilitários de teste -----
    if (p === "/__health") return json(res, 200, { ok: true });
    if (p === "/__reset" && req.method === "POST") { reset(); return json(res, 200, { ok: true }); }
    if (p === "/__state") return json(res, 200, { produtos, storage: [...storage.keys()], sessoes: sessions.size });

    // ----- AUTH -----
    if (p === "/auth/v1/token" && req.method === "POST") {
      const grant = url.searchParams.get("grant_type");
      const corpo = JSON.parse((await lerCorpo(req)).toString() || "{}");
      if (grant === "password") {
        const u = USERS.find((x) => x.email === corpo.email && x.password === corpo.password);
        if (!u) return json(res, 400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
        return json(res, 200, novaSessao(u));
      }
      if (grant === "refresh_token") {
        const u = refresh.get(corpo.refresh_token);
        if (!u) return json(res, 400, { code: 400, error_code: "refresh_token_not_found", msg: "Invalid Refresh Token" });
        return json(res, 200, novaSessao(u));
      }
    }
    if (p === "/auth/v1/user") {
      if (!user) return json(res, 401, { code: 401, error_code: "bad_jwt", msg: "invalid JWT" });
      return json(res, 200, userJson(user));
    }
    if (p === "/auth/v1/logout") {
      const t = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
      sessions.delete(t);
      res.writeHead(204); return res.end();
    }

    // ----- RPC is_admin -----
    if (p === "/rest/v1/rpc/is_admin" && req.method === "POST") {
      if (!user) return json(res, 401, { code: "42501", message: "permission denied for function is_admin" });
      return json(res, 200, admin);
    }

    // ----- PRODUTOS (com RLS) -----
    if (p === "/rest/v1/produtos") {
      if (req.method === "GET") {
        let lista = admin ? [...produtos] : produtos.filter((x) => x.ativo); // visitante só vê ativos
        if (url.searchParams.get("ativo") === "eq.true") lista = lista.filter((x) => x.ativo);
        const id = filtroId(url.searchParams);
        if (id !== null) lista = lista.filter((x) => x.id === id);
        const ordem = url.searchParams.get("order");
        if (ordem) lista.sort((a, b) => (ordem.endsWith(".desc") ? b.id - a.id : a.id - b.id));
        const sel = url.searchParams.get("select") || "*";
        const cols = sel === "*" ? null : sel.split(",").map((c) => c.trim());
        return json(res, 200, lista.map((x) => (cols ? Object.fromEntries(cols.map((c) => [c, x[c]])) : x)));
      }
      if (req.method === "POST") {
        if (!admin) return rls403(res);
        const c = JSON.parse((await lerCorpo(req)).toString());
        for (const item of Array.isArray(c) ? c : [c]) {
          if (!item.nome || item.nome.length > 80 || !(item.preco >= 0)) return json(res, 400, { code: "23514", message: "check constraint violation" });
          produtos.push({ id: nextId++, nome: item.nome, preco: item.preco, imagem_url: item.imagem_url ?? null, ativo: item.ativo ?? true, created_at: new Date().toISOString() });
        }
        res.writeHead(201); return res.end();
      }
      if (req.method === "PATCH") {
        if (!admin) return rls403(res);
        const id = filtroId(url.searchParams);
        const c = JSON.parse((await lerCorpo(req)).toString());
        const alvo = produtos.find((x) => x.id === id);
        if (alvo) Object.assign(alvo, c);
        res.writeHead(204); return res.end();
      }
      if (req.method === "DELETE") {
        if (!admin) return rls403(res);
        const id = filtroId(url.searchParams);
        produtos = produtos.filter((x) => x.id !== id);
        res.writeHead(204); return res.end();
      }
    }

    // ----- STORAGE -----
    const mObj = p.match(/^\/storage\/v1\/object\/produtos\/(.+)$/);
    if (mObj && (req.method === "POST" || req.method === "PUT")) {
      if (!admin) return json(res, 403, { statusCode: "403", error: "Unauthorized", message: "new row violates row-level security policy" });
      storage.set(decodeURIComponent(mObj[1]), { bytes: await lerCorpo(req), type: req.headers["content-type"] || "application/octet-stream" });
      return json(res, 200, { Key: `produtos/${mObj[1]}`, Id: crypto.randomUUID() });
    }
    if (p === "/storage/v1/object/produtos" && req.method === "DELETE") {
      if (!admin) return json(res, 403, { statusCode: "403", error: "Unauthorized", message: "not allowed" });
      const { prefixes = [] } = JSON.parse((await lerCorpo(req)).toString() || "{}");
      prefixes.forEach((x) => storage.delete(x));
      return json(res, 200, []);
    }
    const mPub = p.match(/^\/storage\/v1\/object\/public\/produtos\/(.+)$/);
    if (mPub && req.method === "GET") {
      const f = storage.get(decodeURIComponent(mPub[1]));
      if (!f) return json(res, 404, { error: "not_found" });
      res.writeHead(200, { "content-type": f.type }); return res.end(f.bytes);
    }

    json(res, 404, { message: `mock: rota não implementada ${req.method} ${p}` });
  } catch (e) {
    json(res, 500, { message: String(e) });
  }
});

server.listen(PORT, "127.0.0.1", () => console.log(`[mock-supabase] ouvindo em ${BASE}`));
