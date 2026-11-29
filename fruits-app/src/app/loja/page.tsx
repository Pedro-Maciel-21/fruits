import Link from "next/link";

export default function Home() {
  return (
    <section className="fx-container fx-hero">
      <div className="fx-hero-text">
        <h1 className="fx-title fx-hero-title">Boas vindas ao Fruits!</h1>
        <p>
          O sistema Fruits é loja de venda de frutas, legumes e verduras online de um comércio
          local de Quixeramobim. O principal objetivo é agilizar o processo de encomendar frutas,
          legumes e verduras, sem necessidade de ter que esperar um atendente. Fazendo suas
          encomendas com base nos produtos disponíveis.
        </p>
        <Link href="/loja/produtos" className="fx-btn-pill">
          Ver nossos produtos
        </Link>
      </div>

      <figure className="fx-hero-img">
        <img
          src="https://images.unsplash.com/photo-1542838132-92c53300491e?q=80&w=1200&auto=format&fit=crop"
          alt="Banca de frutas, legumes e verduras frescas"
        />
      </figure>
    </section>
  );
}
