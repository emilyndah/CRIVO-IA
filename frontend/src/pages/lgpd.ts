import {
  EMAIL_DEMO_AUTORIZADO,
  LGPD_VERSAO_ATUAL,
  type EstadoConsentimentoLgpd,
  lerConsentimentoLgpd,
  registrarConsentimentoLgpd,
  revogarConsentimentoLgpd,
} from '../core/authSecurity';
import { h } from '../core/dom';
import { icon } from '../core/icons';
import { router } from '../core/router';
import { store } from '../core/store';
import { obterTemaAtual } from '../core/theme';
import { api } from '../services/api';

type AbaLgpd = 'privacidade' | 'faq' | 'politicas';

export function PaginaLgpd(): HTMLElement {
  let abaAtiva: AbaLgpd = 'privacidade';
  let estadoConsentimento: EstadoConsentimentoLgpd = lerConsentimentoLgpd();

  const container = h('div', { class: 'page-container page-institutional' });

  const exportarDadosTitular = () => {
    const pacote = {
      geradoEm: new Date().toISOString(),
      versaoPoliticaLgpd: LGPD_VERSAO_ATUAL,
      consentimento: lerConsentimentoLgpd(),
      preferenciasNavegador: {
        tema: obterTemaAtual(),
      },
      usuarioSessao: store.usuario
        ? {
            id: store.usuario.id,
            nome: store.usuario.nome,
            email: store.usuario.email,
            cargo: store.usuario.cargo,
          }
        : null,
      imovelMonitorado: store.predio
        ? {
            id: store.predio.id,
            nome: store.predio.nome,
            tipo: store.predio.tipo,
            cidade: store.predio.cidade,
            estado: store.predio.estado,
            quantidadeUnidades: store.predio.quantidadeUnidades,
            tarifaVigenteAgua: store.predio.tarifaVigenteAgua,
          }
        : null,
    };

    const blob = new Blob([JSON.stringify(pacote, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'crivo-dados-lgpd.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    store.addToast('Arquivo crivo-dados-lgpd.json exportado com sucesso.', 'sucesso');
  };

  // ── Renderização das Abas ─────────────────────────────────
  const renderizar = () => {
    container.replaceChildren();

    // Hero Header
    const hero = h(
      'section',
      { class: 'info-hero' },
      h(
        'div',
        { class: 'info-hero__badge' },
        icon('escudo'),
        h('span', null, 'Governança & Conformidade'),
      ),
      h('h1', { class: 'info-hero__title' }, 'Central de Informações'),
      h(
        'p',
        { class: 'info-hero__subtitle' },
        'FAQ, segurança da informação e privacidade LGPD reunidos em um único lugar.',
      ),
    );

    // Nav Tabs Pills
    const btnFaq = h(
      'button',
      {
        class: `info-tab-btn ${abaAtiva === 'faq' ? 'is-active' : ''}`,
        onClick: () => {
          abaAtiva = 'faq';
          renderizar();
        },
      },
      icon('info'),
      h('span', null, 'FAQ'),
    );

    const btnPoliticas = h(
      'button',
      {
        class: `info-tab-btn ${abaAtiva === 'politicas' ? 'is-active' : ''}`,
        onClick: () => {
          abaAtiva = 'politicas';
          renderizar();
        },
      },
      icon('documento'),
      h('span', null, 'Políticas e Diretrizes'),
    );

    const btnPrivacidade = h(
      'button',
      {
        class: `info-tab-btn ${abaAtiva === 'privacidade' ? 'is-active' : ''}`,
        onClick: () => {
          abaAtiva = 'privacidade';
          renderizar();
        },
      },
      icon('cadeado'),
      h('span', null, 'Privacidade e LGPD'),
    );

    const tabsNav = h(
      'nav',
      { class: 'info-tabs', 'aria-label': 'Navegação da Central de Informações' },
      btnFaq,
      btnPoliticas,
      btnPrivacidade,
    );

    // Área de Conteúdo
    let tabContent: HTMLElement;
    if (abaAtiva === 'privacidade') {
      tabContent = criarAbaPrivacidade();
    } else if (abaAtiva === 'faq') {
      tabContent = criarAbaFaq();
    } else {
      tabContent = criarAbaPoliticas();
    }

    container.append(hero, tabsNav, tabContent);
  };

  // ── Conteúdo: Privacidade e LGPD ──────────────────────────
  const criarAbaPrivacidade = (): HTMLElement => {
    const bannerTitulo = h(
      'div',
      { class: 'consent-banner__header' },
      icon('escudo'),
      h(
        'h2',
        { class: 'consent-banner__title' },
        `Gestão de Consentimento e Transparência (v${LGPD_VERSAO_ATUAL})`,
      ),
    );

    const bannerDesc = h(
      'p',
      { class: 'consent-banner__desc' },
      'Em conformidade com os arts. 7º, 8º e 9º da LGPD, o registro de consentimento nunca é presumido automaticamente. Revise os termos abaixo e gerencie sua autorização a qualquer momento.',
    );

    const bulletList = h(
      'ul',
      { class: 'consent-banner__list' },
      h(
        'li',
        null,
        'Acesso autenticado restrito exclusivamente a gestores prediais e síndicos responsáveis pelo imóvel.',
      ),
      h(
        'li',
        null,
        'Minimização de dados: sem coleta de CPF, RG, telefone, dados bancários ou dados pessoais sensíveis de moradores.',
      ),
      h(
        'li',
        null,
        'Direito expresso de portabilidade (exportação em JSON) e revogação imediata com limpeza de sessão e dados locais.',
      ),
    );

    const textoStatus = estadoConsentimento.aceito
      ? `Consentimento ativo (v${estadoConsentimento.versao ?? LGPD_VERSAO_ATUAL})${
          estadoConsentimento.atualizadoEm ? ` em ${estadoConsentimento.atualizadoEm}` : ''
        }.`
      : 'Consentimento ainda não registrado neste navegador.';

    const botoesConsentimento: HTMLElement[] = [
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn--outline btn--sm',
          onClick: () => {
            estadoConsentimento = registrarConsentimentoLgpd();
            store.addToast(
              'Consentimento aos termos da LGPD registrado com sucesso!',
              'sucesso',
            );
            renderizar();
          },
        },
        estadoConsentimento.aceito ? 'Revalidar Consentimento' : 'Registrar Consentimento',
      ),
    ];

    if (estadoConsentimento.aceito) {
      botoesConsentimento.push(
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn--danger btn--sm',
            onClick: async () => {
              const estavaLogado = Boolean(store.usuario);
              estadoConsentimento = revogarConsentimentoLgpd();
              if (estavaLogado) {
                try {
                  await api.logout();
                } catch {
                  // Garante limpeza de sessão local mesmo se backend estiver indisponível
                }
                store.usuario = null;
                store.notify();
                store.addToast(
                  'Consentimento revogado, dados locais limpos e sessão encerrada.',
                  'info',
                );
                router.navigate('/entrar');
                return;
              }
              store.addToast('Consentimento revogado e registros locais opcionais removidos.', 'info');
              renderizar();
            },
          },
          'Revogar Consentimento',
        ),
      );
    }

    const statusConsentimento = h(
      'div',
      { class: 'consent-banner__status' },
      h(
        'span',
        {
          class: estadoConsentimento.aceito
            ? 'status-pill status-pill--ok'
            : 'status-pill status-pill--warn',
        },
        icon(estadoConsentimento.aceito ? 'ok' : 'alertas'),
        h('span', null, textoStatus),
      ),
      h(
        'div',
        { style: 'display: flex; flex-wrap: wrap; gap: var(--space-2);' },
        ...botoesConsentimento,
      ),
    );

    const banner = h(
      'section',
      { class: 'consent-banner' },
      bannerTitulo,
      bannerDesc,
      bulletList,
      statusConsentimento,
    );

    // Grid 2x2
    const cardEscopo = h(
      'article',
      { class: 'info-card' },
      h('h3', { class: 'info-card__title' }, 'Escopo e Acesso Restrito'),
      h(
        'p',
        { class: 'info-card__text' },
        'Esta política se aplica ao acesso autenticado na plataforma Crivo, destinado exclusivamente a gestores prediais e síndicos autorizados (condôminos e moradores não possuem login individual neste painel). O tratamento segue os princípios de finalidade, adequação, necessidade, transparência, segurança e prevenção previstos na Lei Federal nº 13.709/2018 (LGPD).',
      ),
    );

    const cardDados = h(
      'article',
      { class: 'info-card' },
      h('h3', { class: 'info-card__title' }, 'Dados Coletados e Minimização'),
      h(
        'ul',
        { class: 'info-card__list' },
        h(
          'li',
          null,
          h('strong', null, 'Identificação do gestor autorizado: '),
          'nome institucional, cargo e e-mail profissional do síndico ou gestor predial.',
        ),
        h(
          'li',
          null,
          h('strong', null, 'Dados de consumo hídrico: '),
          'leituras de hidrômetro em m³, datas de medição e histórico coletivo/técnico das unidades.',
        ),
        h(
          'li',
          null,
          h('strong', null, 'Ausência de dados sensíveis (Art. 5º, II e Art. 6º, III): '),
          'o sistema não solicita CPF, RG, telefone, dados bancários ou dados pessoais sensíveis de moradores.',
        ),
        h(
          'li',
          null,
          h('strong', null, 'Armazenamento local estritamente necessário: '),
          'sessão autenticada em sessionStorage (expira em 30 min ou ao fechar a aba) e preferências de acessibilidade/consentimento em localStorage, sem rastreadores publicitários nem fontes externas.',
        ),
        h(
          'li',
          null,
          h('strong', null, 'Ambiente de demonstração: '),
          `utiliza exclusivamente a credencial autorizada (${EMAIL_DEMO_AUTORIZADO}) e série histórica sintética.`,
        ),
      ),
    );

    const cardFinalidades = h(
      'article',
      { class: 'info-card' },
      h('h3', { class: 'info-card__title' }, 'Finalidades do Tratamento'),
      h(
        'ul',
        { class: 'info-card__list' },
        h(
          'li',
          null,
          'Autenticação segura, proteção contra força bruta e controle de sessão do gestor condominial.',
        ),
        h(
          'li',
          null,
          'Monitoramento analítico de consumo, detecção precoce de vazamentos contínuos e anomalias de vazão.',
        ),
        h(
          'li',
          null,
          'Geração de indicadores preditivos e decomposição explicável da fatura (Total = Esperado + Tarifa + Uso Acima).',
        ),
        h(
          'li',
          null,
          'Rastreabilidade, prevenção a desperdícios hídricos e suporte à prestação de contas condominial.',
        ),
      ),
    );

    const cardBases = h(
      'article',
      { class: 'info-card' },
      h('h3', { class: 'info-card__title' }, 'Bases Legais'),
      h(
        'ul',
        { class: 'info-card__list' },
        h(
          'li',
          null,
          h('strong', null, 'Art. 7º, I: '),
          'consentimento livre, informado e inequívoco do gestor titular antes do acesso.',
        ),
        h(
          'li',
          null,
          h('strong', null, 'Art. 7º, II: '),
          'cumprimento de obrigação legal ou regulatória de saneamento.',
        ),
        h(
          'li',
          null,
          h('strong', null, 'Art. 7º, V: '),
          'execução de procedimentos preliminares ou contrato de monitoria predial.',
        ),
        h(
          'li',
          null,
          h('strong', null, 'Art. 7º, IX: '),
          'legítimo interesse do condomínio na detecção de vazamentos coletivos e economia de água.',
        ),
      ),
    );

    const grid = h(
      'section',
      { class: 'info-grid' },
      cardEscopo,
      cardDados,
      cardFinalidades,
      cardBases,
    );

    // Seção Direitos do Titular & Canal DPO
    const cardDireitos = h(
      'article',
      { class: 'info-card info-card--highlight' },
      h(
        'h3',
        { class: 'info-card__title' },
        icon('escudo'),
        h('span', null, 'Direitos dos Titulares (Art. 18 da LGPD)'),
      ),
      h(
        'p',
        { class: 'info-card__text' },
        'Você, como titular de dados, pode exercer a qualquer momento perante o Crivo:',
      ),
      h(
        'ul',
        { class: 'info-card__list' },
        h(
          'li',
          null,
          'Confirmação da existência de tratamento e acesso irrestrito aos relatórios do seu imóvel.',
        ),
        h(
          'li',
          null,
          'Correção de dados incompletos, inexatos ou desatualizados na base cadastral.',
        ),
        h(
          'li',
          null,
          'Eliminação de dados tratados com consentimento ou anonimização após encerramento do contrato.',
        ),
        h(
          'li',
          null,
          'Portabilidade dos seus dados de sessão, preferências e consentimento em formato aberto (JSON).',
        ),
        h('li', null, 'Revogação expressa do consentimento diretamente pelo painel acima.'),
      ),
      h(
        'div',
        { style: 'margin-top: var(--space-4);' },
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn--outline btn--sm',
            onClick: exportarDadosTitular,
          },
          icon('documento'),
          h('span', null, 'Exportar meus dados (JSON)'),
        ),
      ),
    );

    const cardDpo = h(
      'article',
      { class: 'info-card' },
      h(
        'h3',
        { class: 'info-card__title' },
        icon('usuario'),
        h('span', null, 'Encarregado pelo Tratamento de Dados (DPO)'),
      ),
      h(
        'p',
        { class: 'info-card__text' },
        'Para exercer seus direitos ou esclarecer dúvidas sobre o tratamento de informações no Crivo, entre em contato direto com a comissão de privacidade:',
      ),
      h(
        'div',
        { class: 'dpo-contact' },
        h(
          'div',
          { class: 'dpo-contact__item' },
          h('strong', null, 'Instituição: '),
          'UniEVANGÉLICA — Centro Universitário de Anápolis',
        ),
        h(
          'div',
          { class: 'dpo-contact__item' },
          h('strong', null, 'Canal Oficial: '),
          'dpo@crivo.ai',
        ),
        h(
          'div',
          { class: 'dpo-contact__item' },
          h('strong', null, 'Prazo de Resposta: '),
          'Até 15 dias corridos conforme diretriz da ANPD',
        ),
      ),
    );

    const rowExtra = h('section', { class: 'info-grid info-grid--unequal' }, cardDireitos, cardDpo);

    return h('div', { class: 'tab-pane' }, banner, grid, rowExtra);
  };

  // ── Conteúdo: FAQ ─────────────────────────────────────────
  const criarAbaFaq = (): HTMLElement => {
    const faqs = [
      {
        q: 'Por que o acesso ao sistema é exclusivo para gestores e síndicos?',
        a: `Para cumprir o princípio de necessidade e minimização da LGPD (Art. 6º, III), apenas a administração predial possui login autenticado. No ambiente atual de demonstração, somente a credencial autorizada (${EMAIL_DEMO_AUTORIZADO}) está habilitada.`,
      },
      {
        q: 'O que o Crivo armazena no meu navegador?',
        a: 'Apenas dados estritamente necessários ao funcionamento: token/registro temporário da sessão em sessionStorage (com expiração automática em 30 minutos ou ao sair), seu registro de aceite LGPD, preferências visuais (tema/sidebar) e histórico local de simulações, sem cookies publicitários nem chamadas de fontes de terceiros.',
      },
      {
        q: 'O Crivo monitora hábitos privados dos moradores nos apartamentos?',
        a: 'Não. O monitoramento do Crivo atua estritamente sobre a telemetria do hidrômetro (volume acumulado em m³ e vazão agregada). O objetivo único é identificar anomalias mecânicas e hidráulicas — como vazamentos contínuos ou picos de consumo — sem qualquer perfilamento de rotina individual dos moradores.',
      },
      {
        q: 'Os dados de consumo são compartilhados com concessionárias ou terceiros?',
        a: 'Não. Os dados pertencem ao condomínio ou instituição responsável. O Crivo não comercializa nem compartilha registros de medição com concessionárias de saneamento, birôs de crédito ou terceiros.',
      },
      {
        q: 'Como posso exportar ou revogar o consentimento dos meus dados?',
        a: 'Na aba "Privacidade e LGPD", você pode baixar seus dados em JSON ("Exportar meus dados") ou clicar em "Revogar Consentimento" para limpar os registros locais e encerrar imediatamente a sessão, além de poder acionar dpo@crivo.ai.',
      },
    ];

    const faqItems = faqs.map((item) => {
      return h(
        'details',
        { class: 'faq-card' },
        h('summary', { class: 'faq-card__question' }, h('span', null, item.q), icon('proximo')),
        h('div', { class: 'faq-card__answer' }, h('p', null, item.a)),
      );
    });

    return h('div', { class: 'tab-pane' }, h('div', { class: 'faq-list' }, ...faqItems));
  };

  // ── Conteúdo: Políticas e Diretrizes ──────────────────────
  const criarAbaPoliticas = (): HTMLElement => {
    return h(
      'div',
      { class: 'tab-pane' },
      h(
        'section',
        { class: 'info-card' },
        h(
          'h3',
          { class: 'info-card__title' },
          icon('cadeado'),
          h('span', null, 'Regras de Segurança e Controle de Acesso (Login)'),
        ),
        h(
          'ul',
          { class: 'info-card__list' },
          h(
            'li',
            null,
            h('strong', null, 'Acesso restrito por perfil: '),
            `painel exclusivo para gestores prediais e síndicos autorizados; no modo demonstração, apenas ${EMAIL_DEMO_AUTORIZADO} possui acesso e o cadastro público permanece desabilitado.`,
          ),
          h(
            'li',
            null,
            h('strong', null, 'Política de senha forte: '),
            'exigência mínima de 8 caracteres, ao menos 1 letra maiúscula e 1 número ou símbolo, sem espaços em branco.',
          ),
          h(
            'li',
            null,
            h('strong', null, 'Proteção contra força bruta: '),
            'após 5 tentativas consecutivas inválidas, novas tentativas são bloqueadas temporariamente por 30 segundos (HTTP 429 no backend e bloqueio local no navegador).',
          ),
          h(
            'li',
            null,
            h('strong', null, 'Expiração de sessão e proteção de formulário: '),
            'campos sem credenciais pré-preenchidas, comparação em tempo constante no servidor e validade máxima de sessão de 30 minutos.',
          ),
        ),
      ),
      h(
        'section',
        { class: 'info-card', style: 'margin-top: var(--space-4);' },
        h(
          'h3',
          { class: 'info-card__title' },
          icon('escudo'),
          h('span', null, 'Diretriz de Segurança da Informação'),
        ),
        h(
          'p',
          { class: 'info-card__text' },
          'Todas as conexões entre o navegador do gestor, a API RESTful e os módulos preditivos trafegam em canais protegidos via TLS 1.3 / HTTPS em produção, com cookies de sessão marcados como HttpOnly e SameSite=Lax e renderização DOM livre de injeção HTML.',
        ),
      ),
      h(
        'section',
        { class: 'info-card', style: 'margin-top: var(--space-4);' },
        h(
          'h3',
          { class: 'info-card__title' },
          icon('documento'),
          h('span', null, 'Política de Retenção e Descarte de Dados'),
        ),
        h(
          'p',
          { class: 'info-card__text' },
          'Encerrada a relação contratual ou revogado o consentimento, dados de identificação pessoal do gestor são eliminados ou anonimizados de forma segura, mantendo-se estritamente registros estatísticos descaracterizados quando necessários para pesquisa científica e calibragem dos modelos de machine learning.',
        ),
      ),
    );
  };

  renderizar();
  return container;
}
