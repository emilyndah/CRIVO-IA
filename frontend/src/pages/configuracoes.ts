import { h } from '../core/dom';
import { brl } from '../core/format';
import { icon } from '../core/icons';
import { router } from '../core/router';
import { store } from '../core/store';
import {
  ROTULO_TEMA,
  type Tema,
  aplicarTema,
  obterTemaAtual,
  subscribeTema,
} from '../core/theme';

const SIDEBAR_STORAGE_KEY = 'crivo_sidebar_collapsed';

interface OpcaoTema {
  id: Tema;
  titulo: string;
  descricao: string;
  ic: 'sol' | 'lua' | 'contraste';
}

const OPCOES_TEMA: OpcaoTema[] = [
  {
    id: 'claro',
    titulo: 'Claro',
    descricao: 'Paleta oficial em fundo claro neutro para uso diurno.',
    ic: 'sol',
  },
  {
    id: 'escuro',
    titulo: 'Escuro',
    descricao: 'Superfícies escuras para reduzir o brilho em ambientes com pouca luz.',
    ic: 'lua',
  },
  {
    id: 'alto-contraste',
    titulo: 'Alto contraste',
    descricao: 'Bordas nítidas e contraste reforçado para acessibilidade visual.',
    ic: 'contraste',
  },
];

let unsubscribeConfigTema: (() => void) | null = null;

export function PaginaConfiguracoes(): HTMLElement {
  const temaInicial = obterTemaAtual();
  const badgeTema = h('span', { class: 'tag tag--marca' }, `Ativo: ${ROTULO_TEMA[temaInicial]}`);

  const inputsTema = new Map<Tema, HTMLInputElement>();

  const gradeTemas = h(
    'div',
    { class: 'choice-grid', role: 'radiogroup', 'aria-label': 'Modo de exibição' },
    ...OPCOES_TEMA.map((op) => {
      const input = h('input', {
        type: 'radio',
        name: 'tema-crivo',
        value: op.id,
        checked: op.id === temaInicial,
        onChange: () => {
          aplicarTema(op.id, true);
          store.addToast(`Modo ${op.titulo} ativado.`, 'sucesso');
        },
      }) as HTMLInputElement;

      inputsTema.set(op.id, input);

      return h(
        'label',
        { class: 'choice' },
        input,
        icon(op.ic, 'choice__icon'),
        h('span', { class: 'choice__title' }, op.titulo),
        h(
          'span',
          {
            style:
              'font-size: var(--text-xs); color: var(--color-text-muted); line-height: 1.4',
          },
          op.descricao,
        ),
      );
    }),
  );

  unsubscribeConfigTema?.();
  unsubscribeConfigTema = subscribeTema((tema) => {
    badgeTema.textContent = `Ativo: ${ROTULO_TEMA[tema]}`;
    inputsTema.forEach((input, id) => {
      input.checked = id === tema;
    });
  });

  const cardAparencia = h(
    'section',
    { class: 'card' },
    h(
      'div',
      { class: 'card__header' },
      h('h2', { class: 'card__title' }, 'Aparência e acessibilidade'),
      badgeTema,
    ),
    h(
      'p',
      {
        style:
          'font-size: var(--text-sm); color: var(--color-text-muted); margin-bottom: var(--space-4)',
      },
      'Escolha o modo de exibição que oferece melhor conforto visual e leitura.',
    ),
    gradeTemas,
    h(
      'p',
      { class: 'card__note' },
      'A preferência fica salva neste navegador e se aplica a todas as telas do sistema.',
    ),
  );

  let sidebarMinimizada: boolean;
  try {
    const val = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    sidebarMinimizada = val === '1' || val === 'true';
  } catch {
    sidebarMinimizada = false;
  }

  const checkSidebar = h('input', {
    type: 'checkbox',
    checked: sidebarMinimizada,
    onChange: (ev: Event) => {
      const ativo = (ev.target as HTMLInputElement).checked;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, ativo ? '1' : '0');
      } catch {
        // Ignora indisponibilidade de storage
      }
      const shell = document.querySelector('.shell');
      shell?.classList.toggle('is-sidebar-collapsed', ativo);

      const toggleBtn = document.querySelector('.sidebar__toggle');
      if (toggleBtn) {
        toggleBtn.setAttribute('aria-expanded', String(!ativo));
        toggleBtn.setAttribute('title', ativo ? 'Expandir menu' : 'Minimizar menu');
      }

      store.addToast(
        ativo
          ? 'Menu lateral minimizado para ampliar gráficos e tabelas.'
          : 'Menu lateral expandido.',
        'info',
      );
    },
  }) as HTMLInputElement;

  const cardNavegacao = h(
    'section',
    { class: 'card' },
    h(
      'div',
      { class: 'card__header' },
      h('h2', { class: 'card__title' }, 'Preferências de navegação'),
    ),
    h(
      'div',
      { class: 'stack' },
      h(
        'label',
        { class: 'checkbox', style: 'cursor: pointer' },
        checkSidebar,
        h(
          'span',
          null,
          h(
            'strong',
            { style: 'display: block; color: var(--color-text); margin-bottom: 2px' },
            'Iniciar com a barra lateral minimizada',
          ),
          'Recolhe o menu em telas desktop para dar mais espaço aos gráficos, tabelas e comparativos.',
        ),
      ),
      h(
        'div',
        {
          style:
            'border-top: 1px solid var(--color-border); padding-top: var(--space-4); display: grid; gap: var(--space-2)',
        },
        h(
          'span',
          { style: 'font-size: var(--text-xs); color: var(--color-text-muted)' },
          'Documentos institucionais',
        ),
        h(
          'div',
          { style: 'display: flex; flex-wrap: wrap; gap: var(--space-2)' },
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn--ghost btn--sm',
              onClick: () => router.navigate('/app/lgpd'),
            },
            'Privacidade e LGPD',
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn--ghost btn--sm',
              onClick: () => router.navigate('/app/autores'),
            },
            'Licença e Autores',
          ),
        ),
      ),
    ),
  );

  const predio = store.predio;
  const conteudoPredio = predio
    ? h(
        'div',
        { class: 'rows' },
        h(
          'div',
          { class: 'row' },
          h('span', { class: 'row__main' }, 'Imóvel'),
          h('span', { class: 'row__value' }, predio.nome),
        ),
        h(
          'div',
          { class: 'row' },
          h('span', { class: 'row__main' }, 'Localização'),
          h('span', { class: 'row__value' }, `${predio.cidade}/${predio.estado}`),
        ),
        h(
          'div',
          { class: 'row' },
          h('span', { class: 'row__main' }, 'Unidades cadastradas'),
          h('span', { class: 'row__value' }, String(predio.quantidadeUnidades)),
        ),
        h(
          'div',
          { class: 'row' },
          h('span', { class: 'row__main' }, 'Tarifa de água vigente'),
          h(
            'span',
            { class: 'row__value' },
            `${brl(predio.tarifaVigenteAgua, { centavos: true })}/m³`,
          ),
        ),
      )
    : h(
        'p',
        { style: 'font-size: var(--text-sm); color: var(--color-text-muted)' },
        'Nenhum imóvel carregado na sessão atual.',
      );

  const cardImovel = h(
    'section',
    { class: 'card' },
    h(
      'div',
      { class: 'card__header' },
      h('h2', { class: 'card__title' }, 'Imóvel e tarifa vigente'),
    ),
    conteudoPredio,
    h(
      'div',
      { style: 'margin-top: auto; padding-top: var(--space-4)' },
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn--outline btn--sm',
          onClick: () => router.navigate('/app/unidades'),
        },
        'Editar em Unidades e Imóvel →',
      ),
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
        h('h1', { class: 'page-header__title' }, 'Configurações'),
        h(
          'p',
          { class: 'page-header__subtitle' },
          'Preferências visuais, acessibilidade e resumo do imóvel monitorado.',
        ),
      ),
    ),
    cardAparencia,
    h('div', { class: 'grid grid--2' }, cardNavegacao, cardImovel),
  );
}
