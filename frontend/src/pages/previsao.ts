import { h, mount } from '../core/dom';
import { brl, hojeISO } from '../core/format';
import { icon } from '../core/icons';
import { store } from '../core/store';
import { api } from '../services/api';
import type { RespostaPrevisao } from '../services/types';

// Coeficientes calibrados do modelo LinearRegression (Etapa 2 / reports/metricas.json)
const INTERCEPTO = 4475.9;
const COEF_FDS = -7377.4;
const COEF_TEMP = 185.5;
const SIGMA_LITROS = 564.3;

const RECENTES_STORAGE_KEY = 'crivo_previsao_recentes';

const DIAS_SEMANA = [
  'domingo',
  'segunda-feira',
  'terça-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
  'sábado',
] as const;

const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

const fmtNumero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

interface SimulacaoRecente {
  data: string;
  temperatura_c: number;
  fim_de_semana: boolean;
  consumo_previsto_litros: number;
}

function estimarCurvaModelo(fimDeSemana: boolean, temperaturaC: number): number {
  return Math.max(0, INTERCEPTO + (fimDeSemana ? COEF_FDS : 0) + COEF_TEMP * temperaturaC);
}

function parseDataLocal(iso: string): Date {
  const [ano = 2026, mes = 1, dia = 1] = iso.split('-').map(Number);
  return new Date(ano, mes - 1, dia);
}

function formatarDataComDia(iso: string): {
  dataBr: string;
  diaSemana: string;
  diaCurto: string;
  diaMes: string;
} {
  const dt = parseDataLocal(iso);
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const aaaa = dt.getFullYear();
  return {
    dataBr: `${dd}/${mm}/${aaaa}`,
    diaSemana: DIAS_SEMANA[dt.getDay()] ?? '',
    diaCurto: DIAS_CURTOS[dt.getDay()] ?? '',
    diaMes: `${dd}/${mm}`,
  };
}

function adicionarDiasISO(iso: string, dias: number): string {
  const dt = parseDataLocal(iso);
  dt.setDate(dt.getDate() + dias);
  const aaaa = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${aaaa}-${mm}-${dd}`;
}

function lerSimulacoesRecentes(): SimulacaoRecente[] {
  try {
    const raw = sessionStorage.getItem(RECENTES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SimulacaoRecente[]).slice(0, 4) : [];
  } catch {
    return [];
  }
}

let simulacoesRecentes: SimulacaoRecente[] = lerSimulacoesRecentes();

function salvarSimulacoesRecentes(lista: SimulacaoRecente[]): void {
  simulacoesRecentes = lista.slice(0, 4);
  try {
    sessionStorage.setItem(RECENTES_STORAGE_KEY, JSON.stringify(simulacoesRecentes));
  } catch {
    // ignora erro de quota do navegador
  }
}

export async function PaginaPrevisao(): Promise<HTMLElement> {
  const tarifa = store.predio?.tarifaVigenteAgua ?? 10.0;
  const badgeStatus = h('span', { class: 'tag' }, 'Verificando API...');

  // Consulta o /health em segundo plano sem bloquear o carregamento da página
  void api
    .obterSaude()
    .then((saude) => {
      if (saude.status === 'ok' && saude.modelo_disponivel) {
        badgeStatus.className = 'tag tag--marca';
        badgeStatus.textContent = 'API conectada · Modelo pronto';
      } else {
        badgeStatus.className = 'tag tag--alerta';
        badgeStatus.textContent = 'API conectada · Modelo indisponível';
      }
    })
    .catch(() => {
      badgeStatus.className = 'tag tag--alerta';
      badgeStatus.textContent = 'API offline';
    });

  let inputData: HTMLInputElement;
  let inputTemperatura: HTMLInputElement;
  let inputObservado: HTMLInputElement;
  let btnPrever: HTMLButtonElement;

  const placeholderPainel = h(
    'aside',
    { class: 'card enter', style: '--i: 1;' },
    h('div', { class: 'card__header' }, h('h2', { class: 'card__title' }, 'Resultado da previsão')),
    h(
      'div',
      { class: 'stack' },
      h(
        'div',
        { class: 'alert-item' },
        h('div', { class: 'alert-item__title' }, 'Como funciona'),
        h(
          'div',
          { class: 'alert-item__desc' },
          'Selecione a data e a temperatura prevista. O modelo identifica dia útil ou fim de semana e calcula o consumo esperado.',
        ),
      ),
      h(
        'div',
        { class: 'alert-item' },
        h('div', { class: 'alert-item__title' }, 'Faixa de normalidade (+2σ)'),
        h(
          'div',
          { class: 'alert-item__desc' },
          `Se informar o consumo observado no dia, comparamos automaticamente com o limite de alerta (+${Math.round(2 * SIGMA_LITROS).toLocaleString('pt-BR')} L).`,
        ),
      ),
    ),
  );

  const resultadoContainer = h('div', { style: 'display: contents;' }, placeholderPainel);
  const projecaoContainer = h('div', { style: 'display: contents;' });
  const recentesContainer = h('div', { style: 'display: contents;' });

  const renderProjecao7Dias = (dataBase: string, temperaturaBase: number) => {
    const dataValida = /^\d{4}-\d{2}-\d{2}$/.test(dataBase) ? dataBase : hojeISO();
    const tempValida = Number.isFinite(temperaturaBase)
      ? Math.min(60, Math.max(-10, temperaturaBase))
      : 28;

    const dias = Array.from({ length: 7 }, (_, i) => {
      const iso = adicionarDiasISO(dataValida, i);
      const dt = parseDataLocal(iso);
      const fimDeSemana = dt.getDay() === 0 || dt.getDay() === 6;
      const litros = estimarCurvaModelo(fimDeSemana, tempValida);
      const { diaCurto, diaMes } = formatarDataComDia(iso);
      return { iso, diaCurto, diaMes, fimDeSemana, litros, selecionado: i === 0 };
    });

    const maxLitros = Math.max(...dias.map((d) => d.litros), 1000);
    const totalLitrosSemana = dias.reduce((acc, d) => acc + d.litros, 0);
    const totalM3Semana = totalLitrosSemana / 1000;
    const totalReaisSemana = totalM3Semana * tarifa;

    const colunas = dias.map((d) => {
      const pctAltura = Math.max(8, Math.round((d.litros / maxLitros) * 100));
      const labelLitros =
        d.litros >= 1000
          ? `${fmtNumero.format(d.litros / 1000)}k L`
          : `${Math.round(d.litros)} L`;

      return h(
        'div',
        {
          class: `forecast-col ${d.fimDeSemana ? 'forecast-col--weekend' : ''} ${d.selecionado ? 'forecast-col--selected' : ''}`,
          title: `${d.diaCurto} (${d.diaMes}): ~${Math.round(d.litros).toLocaleString('pt-BR')} L`,
        },
        h('span', { class: 'forecast-col__val' }, labelLitros),
        h(
          'div',
          { class: 'forecast-col__track' },
          h('div', { class: 'forecast-col__bar', style: `height: ${pctAltura}%;` }),
        ),
        h(
          'div',
          { class: 'forecast-col__label' },
          h('strong', { style: 'display: block; color: var(--color-text);' }, d.diaCurto),
          h('span', null, d.diaMes),
        ),
      );
    });

    const cardProjecao = h(
      'article',
      { class: 'card enter', style: '--i: 2;' },
      h(
        'div',
        { class: 'card__header' },
        h(
          'div',
          null,
          h('h2', { class: 'card__title' }, 'Projeção para os próximos 7 dias'),
          h(
            'span',
            { class: 'card__eyebrow' },
            `Estimativa da curva do modelo mantendo ${fmtNumero.format(tempValida)} °C`,
          ),
        ),
        h(
          'div',
          { style: 'text-align: right;' },
          h(
            'div',
            { class: 'mono', style: 'font-size: var(--text-lg); font-weight: var(--weight-bold); color: var(--color-text);' },
            `${Math.round(totalLitrosSemana).toLocaleString('pt-BR')} L · ${brl(totalReaisSemana, { centavos: true })}`,
          ),
          h(
            'span',
            { class: 'card__eyebrow' },
            `Total projetado na semana (${fmtNumero.format(totalM3Semana)} m³)`,
          ),
        ),
      ),
      h('div', { class: 'forecast-chart' }, ...colunas),
      h(
        'div',
        { class: 'legend-inline', style: 'margin-top: var(--space-4);' },
        h(
          'span',
          null,
          h('span', { class: 'legend__dot', style: 'background: var(--petroleo);' }),
          'Dia útil',
        ),
        h(
          'span',
          null,
          h('span', { class: 'legend__dot', style: 'background: var(--verde-agua);' }),
          'Fim de semana',
        ),
        h(
          'span',
          null,
          h('span', { class: 'legend__dot', style: 'background: var(--ciano);' }),
          'Data selecionada',
        ),
      ),
    );

    mount(projecaoContainer, cardProjecao);
  };

  const renderRecentes = () => {
    const corpo =
      simulacoesRecentes.length === 0
        ? h(
            'div',
            { class: 'callout callout--neutral', style: 'margin-top: 0;' },
            'As previsões calculadas nesta sessão aparecerão aqui para comparação.',
          )
        : h(
            'div',
            { class: 'rows' },
            ...simulacoesRecentes.map((item) => {
              const { dataBr, diaCurto } = formatarDataComDia(item.data);
              const litrosFmt = Math.round(item.consumo_previsto_litros).toLocaleString('pt-BR');
              const custoReais = (item.consumo_previsto_litros / 1000) * tarifa;

              return h(
                'div',
                { class: 'row' },
                h(
                  'div',
                  { class: 'row__main' },
                  h(
                    'div',
                    { style: 'display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap;' },
                    h('strong', null, `${dataBr} (${diaCurto})`),
                    h(
                      'span',
                      { class: `tag ${item.fim_de_semana ? 'tag--alerta' : 'tag--marca'}` },
                      item.fim_de_semana ? 'Fim de semana' : 'Dia útil',
                    ),
                  ),
                  h(
                    'div',
                    { style: 'font-size: var(--text-xs); color: var(--color-text-muted); margin-top: 2px;' },
                    `${fmtNumero.format(item.temperatura_c)} °C · ${litrosFmt} L (${brl(custoReais, { centavos: true })})`,
                  ),
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    class: 'btn btn--subtle btn--sm',
                    onClick: () => {
                      inputData.value = item.data;
                      inputTemperatura.value = String(item.temperatura_c);
                      renderProjecao7Dias(item.data, item.temperatura_c);
                      renderResultado(item);
                    },
                  },
                  'Reaplicar',
                ),
              );
            }),
          );

    const cardRecentes = h(
      'article',
      { class: 'card enter', style: '--i: 3;' },
      h(
        'div',
        { class: 'card__header' },
        h('h2', { class: 'card__title' }, 'Simulações recentes'),
        h('span', { class: 'card__eyebrow' }, `${simulacoesRecentes.length} de 4`),
      ),
      corpo,
    );

    mount(recentesContainer, cardRecentes);
  };

  const renderResultado = (resp: RespostaPrevisao, consumoObservado?: number) => {
    const { dataBr, diaSemana } = formatarDataComDia(resp.data);
    const tipoDia = resp.fim_de_semana ? 'fim de semana' : 'dia útil';
    const tempFmt = fmtNumero.format(resp.temperatura_c);
    const litrosPrevistos = Math.round(resp.consumo_previsto_litros);
    const litrosFmt = litrosPrevistos.toLocaleString('pt-BR');
    const limiteAlerta = Math.round(resp.consumo_previsto_litros + 2 * SIGMA_LITROS);
    const limiteFmt = limiteAlerta.toLocaleString('pt-BR');
    const custoReais = (resp.consumo_previsto_litros / 1000) * tarifa;
    const valorFmt = brl(custoReais, { centavos: true });
    const volumeM3Fmt = fmtNumero.format(resp.consumo_previsto_litros / 1000);

    let comparativoEl: HTMLElement | null = null;
    if (consumoObservado !== undefined && Number.isFinite(consumoObservado) && consumoObservado > 0) {
      const acimaDoLimite = consumoObservado > limiteAlerta;
      const diffPrevisto = Math.round(consumoObservado - resp.consumo_previsto_litros);
      const obsFmt = Math.round(consumoObservado).toLocaleString('pt-BR');

      comparativoEl = h(
        'div',
        { class: `callout ${acimaDoLimite ? '' : 'callout--ok'}`, style: 'margin-top: var(--space-3);' },
        acimaDoLimite
          ? `Atenção: o consumo observado (${obsFmt} L) ultrapassou o limite de normalidade (${limiteFmt} L) em +${Math.round(consumoObservado - limiteAlerta).toLocaleString('pt-BR')} L. Vale investigar possível vazamento.`
          : `Dentro da faixa esperada: o consumo observado (${obsFmt} L) ficou abaixo do limite de alerta (${limiteFmt} L)${diffPrevisto > 0 ? ` (+${diffPrevisto.toLocaleString('pt-BR')} L sobre o previsto)` : ''}.`,
      );
    }

    const card = h(
      'aside',
      { class: 'card enter', style: '--i: 1;' },
      h(
        'div',
        { class: 'card__header' },
        h('h2', { class: 'card__title' }, 'Consumo esperado pelo modelo'),
        h(
          'span',
          { class: `tag ${resp.fim_de_semana ? 'tag--alerta' : 'tag--marca'}` },
          resp.fim_de_semana ? 'Fim de semana' : 'Dia útil',
        ),
      ),
      h(
        'div',
        { class: 'callout callout--ok', style: 'margin-top: 0;' },
        `Para ${dataBr} (${diaSemana}), com ${tempFmt} °C, o consumo esperado é de cerca de ${litrosFmt} litros (${valorFmt}) — ${tipoDia}.`,
      ),
      comparativoEl,
      h(
        'div',
        { class: 'rows', style: 'margin-top: var(--space-4);' },
        h(
          'div',
          { class: 'row' },
          h('span', { class: 'row__main' }, 'Volume previsto no dia'),
          h('span', { class: 'row__value mono' }, `${litrosFmt} L (${volumeM3Fmt} m³)`),
        ),
        h(
          'div',
          { class: 'row' },
          h('span', { class: 'row__main' }, 'Limite de atenção (+2σ)'),
          h('span', { class: 'row__value mono' }, `${limiteFmt} L`),
        ),
        h(
          'div',
          { class: 'row' },
          h(
            'span',
            { class: 'row__main' },
            `Custo estimado (tarifa ${brl(tarifa, { centavos: true })}/m³)`,
          ),
          h('span', { class: 'row__value mono' }, valorFmt),
        ),
        h(
          'div',
          { class: 'row' },
          h('span', { class: 'row__main' }, 'Classificação do dia'),
          h('span', { class: 'row__value' }, resp.fim_de_semana ? 'Fim de semana' : 'Dia útil'),
        ),
      ),
    );

    mount(resultadoContainer, card);
  };

  const atualizarProjecaoAoEditar = () => {
    const temp = Number(inputTemperatura.value.trim().replace(',', '.'));
    renderProjecao7Dias(inputData.value.trim(), Number.isFinite(temp) ? temp : 28);
  };

  const form = h(
    'form',
    {
      class: 'card enter',
      style: '--i: 0;',
      novalidate: true,
      onSubmit: async (e: Event) => {
        e.preventDefault();

        const data = inputData.value.trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
          store.addToast('Informe uma data válida.', 'erro');
          return;
        }

        const tempTexto = inputTemperatura.value.trim().replace(',', '.');
        const temperatura = Number(tempTexto);
        if (tempTexto === '' || !Number.isFinite(temperatura)) {
          store.addToast('Informe a temperatura prevista em °C.', 'erro');
          return;
        }

        if (temperatura < -10 || temperatura > 60) {
          store.addToast('A temperatura deve estar entre -10 °C e 60 °C.', 'erro');
          return;
        }

        const obsTexto = inputObservado.value.trim().replace(',', '.');
        const consumoObservado = obsTexto === '' ? undefined : Number(obsTexto);
        if (consumoObservado !== undefined && (!Number.isFinite(consumoObservado) || consumoObservado < 0)) {
          store.addToast('Informe um consumo observado válido em litros.', 'erro');
          return;
        }

        btnPrever.disabled = true;
        btnPrever.textContent = 'Calculando...';

        try {
          const resp = await api.preverConsumo({ data, temperatura_c: temperatura });
          renderProjecao7Dias(data, temperatura);
          renderResultado(resp, consumoObservado);

          const ultima = simulacoesRecentes[0];
          const repetida =
            ultima &&
            ultima.data === resp.data &&
            ultima.temperatura_c === resp.temperatura_c;
          if (!repetida) {
            salvarSimulacoesRecentes([
              {
                data: resp.data,
                temperatura_c: resp.temperatura_c,
                fim_de_semana: resp.fim_de_semana,
                consumo_previsto_litros: resp.consumo_previsto_litros,
              },
              ...simulacoesRecentes,
            ]);
            renderRecentes();
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Erro ao calcular previsão.';
          store.addToast(msg, 'erro');
        } finally {
          btnPrever.disabled = false;
          mount(btnPrever, icon('termometro'), 'Prever');
        }
      },
    },
    h('div', { class: 'card__header' }, h('h2', { class: 'card__title' }, 'Parâmetros da previsão')),
    h(
      'div',
      { class: 'grid grid--2' },
      h(
        'div',
        { class: 'field' },
        h('label', { class: 'field__label', for: 'prev-data' }, 'Data da previsão'),
        (inputData = h('input', {
          id: 'prev-data',
          type: 'date',
          class: 'input',
          value: hojeISO(),
          required: true,
          onInput: atualizarProjecaoAoEditar,
        })),
        h('span', { class: 'field__hint' }, 'Define automaticamente se é dia útil ou fim de semana.'),
      ),
      h(
        'div',
        { class: 'field' },
        h('label', { class: 'field__label', for: 'prev-temp' }, 'Temperatura prevista (°C)'),
        (inputTemperatura = h('input', {
          id: 'prev-temp',
          type: 'number',
          step: '0.1',
          min: '-10',
          max: '60',
          value: '28',
          class: 'input input--mono',
          placeholder: 'Ex: 28.5',
          required: true,
          onInput: atualizarProjecaoAoEditar,
        })),
        h('span', { class: 'field__hint' }, 'Valor permitido entre -10 °C e 60 °C.'),
      ),
    ),
    h(
      'div',
      { class: 'field', style: 'margin-top: var(--space-4);' },
      h('label', { class: 'field__label', for: 'prev-real' }, 'Consumo observado no dia (L, opcional)'),
      (inputObservado = h('input', {
        id: 'prev-real',
        type: 'number',
        step: '1',
        min: '0',
        class: 'input input--mono',
        placeholder: 'Ex: 11500 — preencha para checar se passou do limite +2σ',
      })),
      h(
        'span',
        { class: 'field__hint' },
        'Opcional. Compara o gasto real do dia com o teto esperado de normalidade.',
      ),
    ),
    h(
      'div',
      { style: 'margin-top: auto; padding-top: var(--space-5); display: flex; justify-content: flex-end;' },
      (btnPrever = h('button', { type: 'submit', class: 'btn btn--lg' }, icon('termometro'), 'Prever')),
    ),
  );

  // ── Tópico 6: Transparência do Modelo ────────────────────
  const cardTransparencia = h(
    'article',
    { class: 'card enter', style: '--i: 4;' },
    h(
      'div',
      { class: 'card__header' },
      h('h2', { class: 'card__title' }, 'Sobre esta previsão'),
      h('span', { class: 'tag tag--marca' }, 'Regressão Linear'),
    ),
    h(
      'div',
      { class: 'rows' },
      h(
        'div',
        { class: 'row' },
        h('span', { class: 'row__main' }, 'Variáveis de entrada'),
        h('span', { class: 'row__value' }, 'Dia da semana e temperatura (°C)'),
      ),
      h(
        'div',
        { class: 'row' },
        h('span', { class: 'row__main' }, 'Erro médio no teste (MAE)'),
        h('span', { class: 'row__value mono' }, '229,4 L/dia (91,8% menor que a média)'),
      ),
      h(
        'div',
        { class: 'row' },
        h('span', { class: 'row__main' }, 'Precisão no teste (R²)'),
        h('span', { class: 'row__value mono' }, '0,993 (18 dias reservados)'),
      ),
      h(
        'div',
        { class: 'row' },
        h('span', { class: 'row__main' }, 'Faixa de alerta de vazamento'),
        h('span', { class: 'row__value mono' }, 'Previsto + 2σ (σ = 564,3 L)'),
      ),
    ),
    h(
      'p',
      { class: 'card__note' },
      'O modelo utiliza apenas padrões climáticos e de calendário do imóvel, sem dados pessoais (LGPD).',
    ),
  );

  // Inicializa projeção e lista de recentes
  renderProjecao7Dias(hojeISO(), 28);
  renderRecentes();

  return h(
    'div',
    { class: 'page' },
    h(
      'header',
      { class: 'page-header' },
      h(
        'div',
        null,
        h('h1', { class: 'page-header__title' }, 'Previsão de consumo'),
        h(
          'p',
          { class: 'page-header__subtitle' },
          'Consulte o modelo de IA para estimar o consumo diário esperado pela data e temperatura.',
        ),
      ),
      h('div', { class: 'page-header__actions' }, badgeStatus),
    ),
    h('div', { class: 'grid grid--main-aside' }, form, resultadoContainer),
    projecaoContainer,
    h('div', { class: 'grid grid--2' }, recentesContainer, cardTransparencia),
  );
}
