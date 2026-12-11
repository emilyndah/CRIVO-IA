import { DecompBar } from '../components/DecompBar';
import { decompor } from '../core/decomposicao';
import { h } from '../core/dom';
import { brl, mesAno, porcentagem } from '../core/format';
import { icon } from '../core/icons';
import { router } from '../core/router';
import { store } from '../core/store';
import { api } from '../services/api';
import type { HistoricoItem } from '../services/types';

export async function PaginaHistorico(): Promise<HTMLElement> {
  let historico: HistoricoItem[] = [];
  let erroCarregamento = false;
  try {
    historico = await api.listarHistorico();
  } catch (err) {
    console.error('Erro ao listar histórico:', err);
    erroCarregamento = true;
  }

  const conteudo = erroCarregamento
    ? h(
        'article',
        { class: 'card empty' },
        icon('erro', 'empty__icon'),
        h('h2', { class: 'empty__title' }, 'Não foi possível carregar o histórico'),
        h('p', null, 'Verifique a conexão com o serviço e tente novamente.'),
        h(
          'button',
          { type: 'button', class: 'btn btn--sm', onClick: () => void router.reload() },
          'Tentar novamente',
        ),
      )
    : historico.length === 0
      ? h(
          'article',
          { class: 'card empty' },
          icon('historico', 'empty__icon'),
          h('h2', { class: 'empty__title' }, 'Nenhum mês registrado ainda'),
          h('p', null, 'Lance sua primeira leitura para começar a construir o histórico.'),
        )
      : h(
          'div',
          { class: 'grid grid--2' },
          ...historico.map((item) => {
            const d = decompor({
              valorPago: item.valorPago,
              esperado: item.esperado,
              reajusteTarifa: item.reajusteTarifa,
            });

            const isMesAtivo = store.mesAtivo === item.mes;

            const btnVerMes = h(
              'button',
              {
                class: isMesAtivo ? 'btn' : 'btn btn--ghost',
                onClick: () => {
                  store.setMesAtivo(item.mes);
                  router.navigate('/app/resultado', { force: true });
                },
              },
              isMesAtivo ? 'Mês atual' : 'Ver diagnóstico →',
            );

            const variacaoBadge =
              item.variacaoMesAnteriorPct !== undefined
                ? h(
                    'span',
                    {
                      class: `tag ${item.variacaoMesAnteriorPct > 0 ? 'tag--alerta' : 'tag--marca'}`,
                    },
                    `${item.variacaoMesAnteriorPct > 0 ? '+' : ''}${porcentagem(item.variacaoMesAnteriorPct)}`,
                  )
                : null;

            return h(
              'article',
              {
                class: 'card card--hover',
                style: isMesAtivo
                  ? 'border-color: var(--color-brand-strong); box-shadow: var(--shadow-md);'
                  : '',
              },
              h(
                'div',
                { class: 'card__header' },
                h(
                  'div',
                  null,
                  h(
                    'div',
                    { style: 'display: flex; align-items: center; gap: var(--space-2);' },
                    h(
                      'h2',
                      { class: 'card__title', style: 'text-transform: capitalize;' },
                      mesAno(item.mes),
                    ),
                    variacaoBadge,
                  ),
                  h('span', { class: 'card__eyebrow' }, `Esperado: ${brl(item.esperado)}`),
                ),
                h(
                  'div',
                  {
                    class: 'mono',
                    style:
                      'font-size: var(--text-2xl); font-weight: var(--weight-bold); color: var(--color-text); line-height: 1;',
                  },
                  brl(item.valorPago),
                ),
              ),
              DecompBar({
                decomposicao: d,
                tamanho: 'sm',
                mostrarLegenda: true,
                estiloLegenda: 'inline',
              }),
              h(
                'div',
                {
                  style:
                    'margin-top: auto; padding-top: var(--space-4); display: flex; justify-content: flex-end;',
                },
                btnVerMes,
              ),
            );
          }),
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
        h('h1', { class: 'page-header__title' }, 'Histórico de faturas'),
        h(
          'p',
          { class: 'page-header__subtitle' },
          'Acompanhe a evolução mensal da conta e o peso dos reajustes de tarifa.',
        ),
      ),
    ),
    conteudo,
  );
}
