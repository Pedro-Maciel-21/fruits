import CartProvider from "./CartProvider";
import SiteHeader from "./SiteHeader";

export default function LojaLayout({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <div className="fx-site">
        <SiteHeader />
        <main className="fx-main">{children}</main>
      </div>
    </CartProvider>
  );
}
