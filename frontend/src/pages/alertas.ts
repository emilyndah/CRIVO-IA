import { h, mount } from '../core/dom';
import { dataCurta } from '../core/format';
import { icon } from '../core/icons';
import { router } from '../core/router';
import { store } from '../core/store';
import { api } from '../services/api';
import type { AlertaCompleto } from '../services/types';

export async function PaginaAlertas(): Promise<HTMLElement> {
  let alertas: AlertaCompleto[] = [];
  let erroCarregamento = false;
  try {
    alertas = await api.listarAlertas();
  } catch (err) {
    console.error('Erro ao listar alertas:', err);
    erroCarregamento = true;
  }

  type Filtro = 'todos' | 'alta' | 'tarifa' | 'resolvido';
  let filtroAtual: Filtro = 'todos';

  const container = h('div', { class: 'stack' });

  const renderAlertas = () => {
    if (erroCarregamento) {
      mount(
        container,
        h(
          'div',
          { class: 'empty card' },
          icon('erro', 'empty__icon'),
          h('h3', { class: 'empty__title' }, 'Não foi possível carregar os alertas'),
          h('p', null, 'Verifique a conexão com o serviço e tente novamente.'),
          h(
            'button',
            { type: 'button', class: 'btn btn--sm', onClick: () => void router.reload() },
            'Tentar novamente',
          ),
        ),
      );
      return;
    }

    let filtrados = alertas;
    if (filtroAtual === 'alta') {
      filtrados = alertas.filter((a) => a.tipo === 'alta' || a.tipo === 'noturno');
    } else if (filtroAtual === 'tarifa') {
      filtrados = alertas.filter((a) => a.tipo === 'tarifa');
    } else if (filtroAtual === 'resolvido') {
      filtrados = alertas.filter((a) => a.status === 'resolvido' || a.status === 'lido');
    }

    if (filtrados.length === 0) {
      mount(
        container,
        h(
          'div',
          { class: 'empty card' },
          icon('ok', 'empty__icon'),
          h('h3', { class: 'empty__title' }, 'Nenhum alerta nesta categoria'),
          h('p', null, 'Tudo em ordem com o monitoramento hídrico do condomínio.'),
        ),
      );
      return;
    }

    const cards = filtrados.map((a) => {
      const isAlta = a.tipo === 'alta' || a.tipo === 'noturno';
      const isResolvido = a.status === 'resolvido' || a.status === 'lido';

      const btnResolver = !isResolvido
        ? h(
            'button',
            {
              class: 'btn btn--ghost btn--sm',
              style: 'margin-left: auto;',
              onClick: async () => {
                try {
                  await api.marcarAlertaLido(a.id);
                  a.status = 'resolvido';
                  store.alertasNaoLidos = Math.max(0, store.alertasNaoLidos - 1);
                  store.notify();
                  renderAlertas();
                  store.addToast('Alerta marcado como verificado.', 'sucesso');
                } catch {
                  store.addToast('Erro ao atualizar status do alerta.', 'erro');
                }
              },
            },
            icon('ok'),
            'Marcar como verificado',
          )
        : h('span', { class: 'tag tag--marca', style: 'margin-left: auto;' }, 'Verificado');

      return h(
        'article',
        {
          class: `card ${isAlta ? 'card--hover' : ''}`,
          style: isAlta
            ? 'border-left: 4px solid var(--color-overuse);'
            : 'border-left: 4px solid var(--ardosia-500);',
        },
        h(
          'div',
          {
            style:
              'display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); flex-wrap: wrap; margin-bottom: var(--space-2);',
          },
          h(
            'div',
            { style: 'display: flex; align-items: center; gap: var(--space-3);' },
            h(
              'span',
              { class: `tag ${isAlta ? 'tag--alerta' : 'tag--marca'}` },
              isAlta ? 'Atenção' : 'Informativo',
            ),
            h('span', { class: 'card__eyebrow' }, dataCurta(a.criadoEm)),
          ),
          btnResolver,
        ),
        h('h2', { class: 'card__title' }, a.titulo),
        h(
          'p',
          {
            style:
              'color: var(--color-text-muted); font-size: var(--text-md); margin-top: var(--space-1); line-height: 1.5;',
          },
          a.descricao,
        ),
        a.impactoEstimado
          ? h(
              'div',
              {
                style:
                  'margin-top: var(--space-3); font-size: var(--text-sm); font-weight: var(--weight-semibold); color: var(--color-text);',
              },
              `Impacto estimado: ${a.impactoEstimado}`,
            )
          : null,
      );
    });

    mount(container, ...cards);
  };

  const btnFiltro = (filtro: Filtro, label: string) => {
    const btn = h(
      'button',
      {
        class: 'chip',
        'aria-pressed': filtroAtual === filtro ? 'true' : 'false',
        onClick: () => {
          filtroAtual = filtro;
          toolbar.querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-pressed', 'false'));
          btn.setAttribute('aria-pressed', 'true');
          renderAlertas();
        },
      },
      label,
    );
    return btn;
  };

  const toolbar = h(
    'div',
    { style: 'display: flex; gap: var(--space-2); flex-wrap: wrap;' },
    btnFiltro('todos', 'Todos'),
    btnFiltro('alta', 'Possível vazamento'),
    btnFiltro('tarifa', 'Reajustes de tarifa'),
    btnFiltro('resolvido', 'Verificados'),
  );

  renderAlertas();

  return h(
    'div',
    { class: 'page' },
    h(
      'header',
      { class: 'page-header' },
      h(
        'div',
        null,
        h('h1', { class: 'page-header__title' }, 'Alertas'),
        h(
          'p',
          { class: 'page-header__subtitle' },
          'Avisos claros quando o consumo foge do padrão esperado para o imóvel.',
        ),
      ),
      toolbar,
    ),
    container,
  );
}
