export default function Sobre() {
  return (
    <section className="fx-container fx-section">
      <div className="fx-panel">
        <h1 className="fx-title">Sobre o Fruits</h1>

        <div className="fx-sobre-grid">
          <div className="fx-sobre-texto">
            <h3>Nossa história</h3>
            <p>
              O Fruits nasceu do sonho de levar produtos frescos e de qualidade para as mesas das
              famílias de Quixeramobim. Começamos como uma pequena barraca na feira livre e hoje
              somos referência em hortifrúti na região. Trabalhamos com mais de 20 produtores
              locais, garantindo que você receba alimentos colhidos no ponto certo de maturação.
            </p>

            <h3>Nossos valores</h3>
            <ul>
              <li>Sustentabilidade e respeito ao meio ambiente</li>
              <li>Parceria justa com produtores locais</li>
              <li>Amor pelo que fazemos</li>
              <li>Compromisso com a qualidade</li>
            </ul>
          </div>

          <figure className="fx-sobre-img">
            <img
              src="https://images.unsplash.com/photo-1610832958506-aa56368176cf?q=80&w=1200&auto=format&fit=crop"
              alt="Cesta com frutas frescas"
            />
          </figure>
        </div>
      </div>
    </section>
  );
}
