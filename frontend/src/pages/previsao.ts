import { h, mount } from '../core/dom';
import { brl, hojeISO } from '../core/format';
import { icon } from '../core/icons';
import { store } from '../core/store';
import { api } from '../services/api';
import type { RespostaPrevisao } from '../services/types';

const DIAS_SEMANA = [
  'domingo',
  'segunda-feira',
  'terça-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
  'sábado',
] as const;

const fmtNumero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

function formatarDataComDia(iso: string): { dataBr: string; diaSemana: string } {
  const [ano = 0, mes = 1, dia = 1] = iso.split('-').map(Number);
  const dt = new Date(ano, mes - 1, dia);
  const dataBr = `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${ano}`;
  return { dataBr, diaSemana: DIAS_SEMANA[dt.getDay()] ?? '' };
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
          'Selecione uma data e informe a temperatura esperada. O modelo identifica automaticamente se é dia útil ou fim de semana.',
        ),
      ),
      h(
        'div',
        { class: 'alert-item' },
        h('div', { class: 'alert-item__title' }, 'Conversão financeira automática'),
        h(
          'div',
          { class: 'alert-item__desc' },
          `Os litros previstos são convertidos em R$ com a tarifa atual do imóvel (${brl(tarifa, { centavos: true })}/m³).`,
        ),
      ),
    ),
  );

  const resultadoContainer = h('div', { style: 'display: contents;' }, placeholderPainel);

  const renderResultado = (resp: RespostaPrevisao) => {
    const { dataBr, diaSemana } = formatarDataComDia(resp.data);
    const tipoDia = resp.fim_de_semana ? 'fim de semana' : 'dia útil';
    const tempFmt = fmtNumero.format(resp.temperatura_c);
    const litrosFmt = Math.round(resp.consumo_previsto_litros).toLocaleString('pt-BR');
    const custoReais = (resp.consumo_previsto_litros / 1000) * tarifa;
    const valorFmt = brl(custoReais, { centavos: true });
    const volumeM3Fmt = fmtNumero.format(resp.consumo_previsto_litros / 1000);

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

        btnPrever.disabled = true;
        btnPrever.textContent = 'Calculando...';

        try {
          const resp = await api.preverConsumo({ data, temperatura_c: temperatura });
          renderResultado(resp);
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Erro ao calcular previsão.';
          store.addToast(msg, 'erro');
        } finally {
          btnPrever.disabled = false;
          mount(btnPrever, icon('termometro'), 'Prever');
        }
      },
    },
    h(
      'div',
      { class: 'card__header' },
      h('h2', { class: 'card__title' }, 'Parâmetros da previsão'),
    ),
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
        })),
        h(
          'span',
          { class: 'field__hint' },
          'Define automaticamente se é dia útil ou fim de semana.',
        ),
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
          class: 'input input--mono',
          placeholder: 'Ex: 28.5',
          required: true,
        })),
        h('span', { class: 'field__hint' }, 'Valor permitido entre -10 °C e 60 °C.'),
      ),
    ),
    h(
      'div',
      {
        style:
          'margin-top: auto; padding-top: var(--space-6); display: flex; justify-content: flex-end;',
      },
      (btnPrever = h(
        'button',
        { type: 'submit', class: 'btn btn--lg' },
        icon('termometro'),
        'Prever',
      )),
    ),
  );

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
  );
}
