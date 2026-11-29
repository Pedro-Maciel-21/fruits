import { redirect } from "next/navigation";

// O cliente não tem login: quem abre o site cai direto na loja.
// O único login do projeto é o do administrador, em /admin.
export default function Raiz() {
  redirect("/loja");
}
