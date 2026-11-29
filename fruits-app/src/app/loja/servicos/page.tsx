export default function Servicos() {
  return (
    <section className="fx-container fx-section">
      <h1 className="fx-title">Nossos serviços</h1>
      <p className="fx-subtitle fx-subtitle-sm">Facilitamos sua vida para você comer melhor</p>

      <div className="fx-grid-servicos">
        <article className="fx-card-servico">
          <i className="fas fa-truck fx-servico-icon"></i>
          <h2>Entrega em domicílio</h2>
          <p>
            Receba seus produtos no conforto da sua casa. Entregamos em toda a área urbana de
            Quixeramobim com taxa fixa de R$ 5,00.
          </p>
          <img src="/servico-entrega.svg" alt="Entregador de moto a caminho" />
        </article>

        <article className="fx-card-servico">
          <i className="fas fa-store fx-servico-icon"></i>
          <h2>Retirada na loja</h2>
          <p>
            Prefere vir buscar? Faça seu pedido online e retire em nossa loja, sem taxa adicional.
            Garantindo produtos de qualidade.
          </p>
          <img src="/servico-retirada.svg" alt="Entrega do pedido em mãos" />
        </article>
      </div>
    </section>
  );
}
