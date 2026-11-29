export default function Contato() {
  return (
    <section className="fx-container fx-section">
      <h1 className="fx-title">Fale Conosco</h1>
      <p className="fx-subtitle">Estamos aqui para atender você</p>

      <div className="fx-panel fx-contato-panel">
        <div className="fx-contato-grid">
          <div className="fx-info-card">
            <i className="fas fa-location-dot"></i>
            <h2>Endereço</h2>
            <p>Rua Cícero Alencar Araripe, 123</p>
            <p>Centro, Quixeramobim - CE</p>
          </div>

          <div className="fx-info-card">
            <i className="fas fa-phone"></i>
            <h2>Telefone / Whatsapp</h2>
            <p>(88) 9999-1234</p>
            <p>(88) 98888-5678</p>
          </div>

          <div className="fx-info-card">
            <i className="fas fa-envelope"></i>
            <h2>E-mail</h2>
            <p>contato@fruits.com.br</p>
            <p>vendas@fruits.com.br</p>
          </div>
        </div>
      </div>
    </section>
  );
}
