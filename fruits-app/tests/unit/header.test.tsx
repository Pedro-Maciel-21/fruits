// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

let caminho = "/loja";
vi.mock("next/navigation", () => ({ usePathname: () => caminho }));

import CartProvider from "@/app/loja/CartProvider";
import SiteHeader from "@/app/loja/SiteHeader";

const montar = () => render(<CartProvider><SiteHeader /></CartProvider>);

describe("SiteHeader (RNF004 usabilidade / navegação)", () => {
  afterEach(cleanup);

  it("tem os 5 links do menu do Figma", () => {
    montar();
    ["Home", "Produtos", "Sobre", "Serviços", "Contato"].forEach((t) =>
      expect(screen.getByRole("link", { name: t })).not.toBeNull()
    );
  });

  it("marca a página atual como ativa", () => {
    caminho = "/loja/sobre";
    montar();
    expect(screen.getByRole("link", { name: "Sobre" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Home" }).getAttribute("aria-current")).toBeNull();
  });

  it("botão do carrinho mostra 'Carrinho 0' e abre a sacola", async () => {
    caminho = "/loja";
    const u = userEvent.setup();
    montar();
    const botao = screen.getByRole("button", { name: /Carrinho 0/ });
    await u.click(botao);
    expect(document.querySelector(".modal-content")).not.toBeNull();
  });
});
