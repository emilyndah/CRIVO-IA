import { DecompBar } from '../components/DecompBar';
import { decompor } from '../core/decomposicao';
import { h } from '../core/dom';
import { brl, m3, mesAno, nomeMes } from '../core/format';
import { icon } from '../core/icons';
import { router } from '../core/router';
import { store } from '../core/store';
import { api } from '../services/api';
import type { HistoricoItem, ResultadoMes } from '../services/types';

export async function PaginaResultado(): Promise<HTMLElement> {
  const mesAtual = store.mesAtivo || '2026-12';
  let dados: ResultadoMes;
  let historico: HistoricoItem[];

  try {
    [dados, historico] = await Promise.all([
      api.obterResultadoMes(mesAtual),
      api.listarHistorico().catch(() => []),
    ]);
  } catch (e) {
    console.error('Erro ao buscar resultado do mês:', e);
    return h(
      'div',
      { class: 'page' },
      h(
        'article',
        { class: 'card empty' },
        icon('erro', 'empty__icon'),
        h('h2', { class: 'empty__title' }, 'Não foi possível carregar os dados'),
        h('p', null, 'Verifique se o serviço está disponível ou tente novamente.'),
        h(
          'button',
          {
            type: 'button',
            class: 'btn',
            style: 'margin-top: var(--space-2);',
            onClick: () => void router.reload(),
          },
          'Tentar novamente',
        ),
      ),
    );
  }

  const tarifa = store.predio?.tarifaVigenteAgua ?? 10.0;
  const d = decompor({
    valorPago: dados.valorPago,
    esperado: dados.esperado,
    reajusteTarifa: dados.reajusteTarifa,
  });

  const deltaReais = dados.valorPago - dados.esperado;
  const volumeEstimado = dados.valorPago / tarifa;

  // ── Seletor Dinâmico de Meses ────────────────────────────
  const mesesDisponiveis: string[] =
    historico.length > 0
      ? historico
          .slice(0, 4)
          .map((item) => item.mes)
          .reverse()
      : ['2026-09', '2026-10', '2026-11', '2026-12'];

  if (!mesesDisponiveis.includes(dados.mes)) {
    mesesDisponiveis.push(dados.mes);
  }

  const seletorMeses = h(
    'div',
    { class: 'segmented', role: 'group', 'aria-label': 'Selecionar mês de referência' },
    ...mesesDisponiveis.map((mesRef) =>
      h(
        'button',
        {
          type: 'button',
          'aria-pressed': dados.mes === mesRef ? 'true' : 'false',
          onClick: () => {
            if (store.mesAtivo === mesRef) return;
            store.setMesAtivo(mesRef);
            void router.reload();
          },
        },
        nomeMes(mesRef).replace(/^[a-z]/, (c) => c.toUpperCase()),
      ),
    ),
  );

  // ── Header Limpo e Focado ────────────────────────────────
  const mesNome = nomeMes(dados.mes);
  const header = h(
    'header',
    { class: 'page-header' },
    h(
      'div',
      null,
      h('h1', { class: 'page-header__title' }, `Resultado de ${mesNome}`),
      h(
        'p',
        { class: 'page-header__subtitle' },
        `Monitoramento de consumo hídrico · ${store.predio?.nome || 'Condomínio Exemplo'}`,
      ),
    ),
    h(
      'div',
      { class: 'page-header__actions' },
      seletorMeses,
      h(
        'a',
        {
          href: '/app/leitura',
          class: 'btn btn--sm',
        },
        icon('mais'),
        'Lançar leitura',
      ),
    ),
  );

  // ── Card Principal: Valor Pago + Decomposição ────────────
  const cardResultado = h(
    'article',
    { class: 'card card--hover enter', style: '--i: 0;' },
    h(
      'div',
      { class: 'card__header' },
      h('span', { class: 'card__eyebrow' }, `Valor pago em ${mesAno(dados.mes)}`),
      h(
        'span',
        {
          class: 'card__eyebrow',
          style: 'font-weight: var(--weight-semibold); color: var(--color-text);',
        },
        `Esperado para o seu perfil: ${brl(dados.esperado)} · ~${m3(volumeEstimado)}`,
      ),
    ),
    h(
      'div',
      {
        style:
          'display: flex; align-items: baseline; flex-wrap: wrap; gap: var(--space-4); margin-bottom: var(--space-5);',
      },
      h(
        'span',
        {
          class: 'mono',
          style:
            'font-size: var(--text-display); font-weight: var(--weight-bold); line-height: 1; letter-spacing: -0.035em; color: var(--color-text);',
        },
        brl(dados.valorPago),
      ),
      deltaReais !== 0
        ? h(
            'span',
            {
              class: `tag ${deltaReais > 0 ? 'tag--alerta' : 'tag--marca'}`,
              style: 'font-size: var(--text-xs); padding: 0.25rem 0.65rem;',
            },
            deltaReais > 0
              ? `+${brl(deltaReais)} acima do esperado`
              : `${brl(Math.abs(deltaReais))} abaixo do esperado`,
          )
        : h(
            'span',
            {
              class: 'tag tag--marca',
              style: 'font-size: var(--text-xs); padding: 0.25rem 0.65rem;',
            },
            'Dentro do esperado',
          ),
    ),
    DecompBar({
      decomposicao: d,
      tamanho: 'md',
      mostrarLegenda: true,
      estiloLegenda: 'tabela',
    }),
    h(
      'div',
      { class: `callout ${dados.tomMensagem === 'alerta' ? '' : 'callout--ok'}` },
      dados.mensagem,
    ),
  );

  // ── Card 2: Unidades Parecidas ───────────────────────────
  const maxUnidadeVal = Math.max(...dados.unidadesParecidas.map((u) => u.valorPago), 200);
  const linhasUnidades = dados.unidadesParecidas.map((u) => {
    const pctWidth = Math.min(100, Math.round((u.valorPago / maxUnidadeVal) * 100));
    return h(
      'div',
      { class: `unit-bench ${u.destaque ? 'unit-bench--highlight' : ''}` },
      h(
        'div',
        { class: 'unit-bench__top' },
        h(
          'span',
          {
            style: u.destaque
              ? 'font-weight: var(--weight-semibold); color: var(--color-text);'
              : '',
          },
          u.nome,
        ),
        h(
          'span',
          {
            class: 'mono',
            style: u.destaque
              ? 'font-size: var(--text-md); font-weight: var(--weight-bold); color: var(--color-overuse);'
              : 'font-size: var(--text-md); font-weight: var(--weight-medium);',
          },
          brl(u.valorPago),
        ),
      ),
      h(
        'div',
        { class: 'unit-bench__track' },
        h('div', { class: 'unit-bench__fill', style: `width: ${pctWidth}%;` }),
      ),
    );
  });

  const cardUnidades = h(
    'article',
    { class: 'card enter', style: '--i: 1;' },
    h(
      'div',
      { class: 'card__header' },
      h('h2', { class: 'card__title' }, 'Unidades parecidas'),
      h(
        'a',
        {
          href: '/app/unidades',
          class: 'btn btn--subtle btn--sm',
        },
        'Ver unidades →',
      ),
    ),
    h('div', null, ...linhasUnidades),
    h('p', { class: 'card__note' }, 'Comparação anônima entre unidades de porte semelhante.'),
  );

  // ── Card 3: Alertas do Mês ───────────────────────────────
  const itensAlertas =
    dados.alertasDesteMes.length > 0
      ? dados.alertasDesteMes.map((a) =>
          h(
            'div',
            {
              class: `alert-item ${a.tipo === 'alta' || a.tipo === 'noturno' ? 'alert-item--alta' : ''}`,
            },
            h('div', { class: 'alert-item__title' }, a.titulo),
            h('div', { class: 'alert-item__desc' }, a.descricao),
          ),
        )
      : [
          h(
            'div',
            { class: 'callout callout--ok', style: 'margin-top: 0;' },
            'Nenhum alerta de anomalia ou reajuste registrado para este mês.',
          ),
        ];

  const cardAlertas = h(
    'article',
    { class: 'card enter', style: '--i: 2;' },
    h(
      'div',
      { class: 'card__header' },
      h('h2', { class: 'card__title' }, 'Alertas do mês'),
      h(
        'a',
        {
          href: '/app/alertas',
          class: 'btn btn--subtle btn--sm',
        },
        'Ver todos →',
      ),
    ),
    h('div', null, ...itensAlertas),
  );

  // ── Grade Focada: Card Principal em cima + 2 Colunas abaixo ──
  const gridSecundario = h('div', { class: 'grid grid--2' }, cardUnidades, cardAlertas);

  return h('div', { class: 'page' }, header, cardResultado, gridSecundario);
}
