"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "./CartProvider";

const links = [
  { href: "/loja", label: "Home" },
  { href: "/loja/produtos", label: "Produtos" },
  { href: "/loja/sobre", label: "Sobre" },
  { href: "/loja/servicos", label: "Serviços" },
  { href: "/loja/contato", label: "Contato" },
];

export default function SiteHeader() {
  const pathname = usePathname();
  const { totalItens, abrirCarrinho } = useCart();

  return (
    <header className="fx-header">
      <div className="fx-header-inner">
        <Link href="/loja" className="fx-logo">
          Fru<span>its</span>
        </Link>

        <nav aria-label="Principal">
          <ul className="fx-nav">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className={pathname === l.href ? "active" : undefined}
                  aria-current={pathname === l.href ? "page" : undefined}
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <button className="fx-cart-btn" onClick={abrirCarrinho}>
          <i className="fas fa-shopping-cart"></i> Carrinho {totalItens}
        </button>
      </div>
    </header>
  );
}
