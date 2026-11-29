import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Roda antes de /admin/*: renova a sessão e barra quem não está logado.
// (A checagem de "é admin?" é refeita no servidor em cada página/ação.)
export async function proxy(request: NextRequest) {
  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  const protegida = request.nextUrl.pathname.startsWith("/admin/dashboard");
  const paraLogin = () => NextResponse.redirect(new URL("/admin", request.url));

  if (!url || !anonKey) return protegida ? paraLogin() : NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data } = await supabase.auth.getUser();

  if (!data.user && protegida) return paraLogin();
  return response;
}

export const config = {
  matcher: ["/admin/:path*"],
};
