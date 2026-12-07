const services = [
  {
    number: "01",
    title: "Prótese fixa",
    description:
      "Coroas, pontes e facetas em zircónia ou cerâmica, com atenção à função e integração estética.",
  },
  {
    number: "02",
    title: "Prótese removível",
    description:
      "Soluções acrílicas e esqueléticas confortáveis, resistentes e adaptadas a cada paciente.",
  },
  {
    number: "03",
    title: "Fluxo digital",
    description:
      "Receção de ficheiros STL, modelação CAD e produção CAM para um processo mais rápido e previsível.",
  },
  {
    number: "04",
    title: "Dispositivos",
    description:
      "Goteiras de proteção, contenção e branqueamento produzidas à medida da indicação clínica.",
  },
];

const processSteps = [
  {
    number: "01",
    title: "Envio do caso",
    description:
      "Prescrição, odontograma, fotografias e ficheiros digitais num único pedido.",
  },
  {
    number: "02",
    title: "Validação técnica",
    description:
      "A nossa equipa revê os dados, confirma a próxima consulta e esclarece qualquer questão.",
  },
  {
    number: "03",
    title: "Produção acompanhada",
    description:
      "O estado e as etapas ficam visíveis, com histórico e comunicação centralizados.",
  },
  {
    number: "04",
    title: "Controlo e entrega",
    description:
      "Cada trabalho é verificado antes de ser preparado para expedição.",
  },
];

export default function HomeView() {
  return (
    <div className="public-site">
      <header className="public-header" id="inicio">
        <a className="public-brand" href="#inicio">
          <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
            <img className="public-brand__logo" src={`${import.meta.env.BASE_URL}logo.svg`} alt="Logotipo" />
          </button>
        </a>
        <nav aria-label="Navegação do website">
          <a href="#servicos">Serviços</a>
          <a href="#processo">Processo</a>
          <a href="#contacto">Contacto</a>
        </nav>
        <a className="button button--secondary" href="/backoffice/">
          Área reservada
        </a>
      </header>

      <main>
        <section className="public-hero">
          <div className="public-hero__content">
            <span className="public-kicker">
              <i /> PRECISÃO DIGITAL · PORTUGAL
            </span>
            <h1>Próteses dentárias feitas com rigor, entregues com confiança.</h1>
            <p>
              Unimos competência técnica, fluxo digital e acompanhamento
              próximo para ajudar clínicas e médicos dentistas a entregar
              resultados excecionais.
            </p>
            <div className="public-hero__actions">
              <a className="button" href="#contacto">
                Falar com o laboratório
              </a>
              <a href="#servicos">
                Conhecer os serviços <span>→</span>
              </a>
            </div>
            <div className="public-trust">
              <span>
                <strong>15+</strong>
                <small>Anos de experiência</small>
              </span>
              <span>
                <strong>48h</strong>
                <small>Resposta técnica</small>
              </span>
              <span>
                <strong>100%</strong>
                <small>Rastreabilidade</small>
              </span>
            </div>
          </div>
          <div className="public-hero__image">
            <img
              src={`${import.meta.env.BASE_URL}assets/dental-laboratory-hero.jpg`}
              alt="Técnico a trabalhar cuidadosamente numa prótese dentária"
            />
            <span className="image-credit">
              Fotografia: Adrian Sulyok · Unsplash
            </span>
            <div className="hero-note">
              <span>01</span>
              <p>
                <strong>Precisão em cada detalhe</strong>
                <small>Processos digitais controlados do início ao fim.</small>
              </p>
            </div>
          </div>
        </section>

        <section className="public-intro">
          <span className="public-section-number">01</span>
          <div>
            <span className="public-kicker">O LABORATÓRIO</span>
            <h2>Uma extensão técnica da sua clínica.</h2>
          </div>
          <p>
            Mais do que produzir peças, colaboramos em cada caso. A nossa equipa
            combina experiência artesanal com tecnologia CAD/CAM para assegurar
            adaptação, estética e previsibilidade.
          </p>
        </section>

        <section className="services-section" id="servicos">
          <div className="public-section-heading">
            <span className="public-kicker">SERVIÇOS</span>
            <h2>Soluções para cada plano de tratamento.</h2>
            <p>
              Produção protética orientada pela prescrição clínica, com
              materiais certificados e comunicação contínua.
            </p>
          </div>
          <div className="service-grid">
            {services.map((service) => (
              <article className="service-card" key={service.number}>
                <span>{service.number}</span>
                <div className="service-card__shape" />
                <h3>{service.title}</h3>
                <p>{service.description}</p>
                <a href="#contacto">Pedir informação →</a>
              </article>
            ))}
          </div>
        </section>

        <section className="process-section" id="processo">
          <div className="process-copy">
            <span className="public-kicker">PROCESSO INTEGRADO</span>
            <h2>Do pedido à entrega, sempre acompanhado.</h2>
            <p>
              A plataforma reservada liga a clínica diretamente à produção.
              Acompanhe o estado, consulte o tempo até à próxima consulta,
              partilhe ficheiros e centralize toda a comunicação do caso.
            </p>
            <a className="button" href="/backoffice/">
              Entrar na área reservada
            </a>
          </div>
          <div className="process-steps">
            {processSteps.map((step) => (
              <div className="process-step" key={step.number}>
                <span>{step.number}</span>
                <div>
                  <strong>{step.title}</strong>
                  <p>{step.description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="contact-section" id="contacto">
          <div className="contact-copy">
            <span className="public-kicker">CONTACTO</span>
            <h2>Vamos analisar o seu próximo caso.</h2>
            <p>
              Fale connosco sobre uma nova parceria, um caso específico ou os
              nossos fluxos digitais. Respondemos normalmente num dia útil.
            </p>
            <dl>
              <div>
                <dt>Telefone</dt>
                <dd>+351 210 840 220</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>laboratorio@atelier.pt</dd>
              </div>
              <div>
                <dt>Horário</dt>
                <dd>Seg–Sex · 08:30–18:00</dd>
              </div>
              <div>
                <dt>Localização</dt>
                <dd>Lisboa, Portugal</dd>
              </div>
            </dl>
          </div>

          <div className="public-contact-form">
            <div className="public-form-heading">
              <span>Pedido de contacto</span>
              <small>* Campos obrigatórios</small>
            </div>
            <div className="field-grid">
              <label className="field">
                <span className="field__label">Nome *</span>
                <input className="input" placeholder="O seu nome" readOnly />
              </label>
              <label className="field">
                <span className="field__label">Clínica ou consultório</span>
                <input className="input" placeholder="Nome da entidade" readOnly />
              </label>
              <label className="field">
                <span className="field__label">Email profissional *</span>
                <input
                  className="input"
                  type="email"
                  placeholder="nome@clinica.pt"
                  readOnly
                />
              </label>
              <label className="field">
                <span className="field__label">Telefone</span>
                <input className="input" placeholder="+351" readOnly />
              </label>
            </div>
            <label className="field">
              <span className="field__label">Assunto</span>
              <select className="input" defaultValue="Nova parceria" disabled>
                <option>Nova parceria</option>
                <option>Caso clínico</option>
                <option>Fluxo digital</option>
                <option>Informação sobre serviços</option>
                <option>Outro assunto</option>
              </select>
            </label>
            <label className="field">
              <span className="field__label">Como podemos ajudar? *</span>
              <textarea
                className="input"
                placeholder="Descreva brevemente o seu pedido…"
                readOnly
              />
            </label>
            <label className="privacy-check">
              <input type="checkbox" disabled />
              <span>
                Autorizo o tratamento destes dados para resposta ao meu pedido
                de contacto.
              </span>
            </label>
            <button type="button">Enviar pedido de contacto</button>
          </div>
        </section>
      </main>

      <footer className="public-footer">
        <a className="public-brand" href="#inicio">
          <strong>ATELIER</strong>
          <span>LABORATÓRIO DIGITAL</span>
        </a>
        <p>Produção protética de precisão para profissionais de saúde oral.</p>
        <div>
          <a href="#contacto">Contacto</a>
          <a href="/backoffice/">Área reservada</a>
        </div>
        <small>© 2026 Atelier Laboratório Digital. Protótipo académico.</small>
      </footer>
    </div>
  );
}
