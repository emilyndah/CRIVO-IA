import { h } from '../core/dom';
import { icon } from '../core/icons';
import { router } from '../core/router';
import { store } from '../core/store';
import { api } from '../services/api';
import { AppFooter } from './AppFooter';
import { Logo } from './Logo';

export interface AppShellOptions {
  activePath: string;
  content: HTMLElement;
}

const SIDEBAR_STORAGE_KEY = 'crivo_sidebar_collapsed';
let unsubscribeShell: (() => void) | null = null;

export function AppShell({ activePath, content }: AppShellOptions): HTMLElement {
  let isDrawerOpen = false;
  let isCollapsed = localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';

  const scrim = h('div', {
    class: 'scrim',
    onClick: () => toggleDrawer(false),
  });

  const toggleDrawer = (open?: boolean) => {
    isDrawerOpen = typeof open === 'boolean' ? open : !isDrawerOpen;
    shell.classList.toggle('is-drawer-open', isDrawerOpen);
  };

  // ── Topbar (Mobile) ──────────────────────────────────
  const menuBtn = h(
    'button',
    {
      class: 'btn btn--icon',
      'aria-label': 'Abrir menu de navegação',
      onClick: () => toggleDrawer(true),
    },
    icon('menu'),
  );

  const topbar = h('header', { class: 'topbar' }, Logo({ variant: 'white', height: 28 }), menuBtn);

  // ── Toggle Recolher/Expandir Sidebar (Desktop) ───────
  const toggleBtn = h(
    'button',
    {
      type: 'button',
      class: 'sidebar__toggle',
      'aria-label': isCollapsed ? 'Expandir menu lateral' : 'Minimizar menu lateral',
      'aria-expanded': String(!isCollapsed),
      title: isCollapsed ? 'Expandir menu' : 'Minimizar menu',
      onClick: () => {
        isCollapsed = !isCollapsed;
        shell.classList.toggle('is-sidebar-collapsed', isCollapsed);
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(isCollapsed));
        toggleBtn.setAttribute('aria-expanded', String(!isCollapsed));
        toggleBtn.setAttribute(
          'aria-label',
          isCollapsed ? 'Expandir menu lateral' : 'Minimizar menu lateral',
        );
        toggleBtn.setAttribute('title', isCollapsed ? 'Expandir menu' : 'Minimizar menu');
      },
    },
    icon('painel'),
  );

  const sidebarHead = h(
    'div',
    { class: 'sidebar__head' },
    h('div', { class: 'sidebar__brand' }, Logo({ variant: 'white', height: 46 })),
    toggleBtn,
  );

  // ── Navegação ────────────────────────────────────────
  const navItems = [
    { path: '/app/resultado', label: 'Resultado do mês', ic: 'resultado' as const },
    { path: '/app/previsao', label: 'Previsão', ic: 'termometro' as const },
    { path: '/app/leitura', label: 'Lançar leitura', ic: 'leitura' as const },
    { path: '/app/unidades', label: 'Unidades', ic: 'unidades' as const },
    { path: '/app/alertas', label: 'Alertas', ic: 'alertas' as const, hasAlertBadge: true },
    { path: '/app/historico', label: 'Histórico', ic: 'historico' as const },
    { path: '/app/configuracoes', label: 'Configurações', ic: 'configuracoes' as const },
  ];

  const alertBadge = h(
    'span',
    {
      class: 'badge',
      style: store.alertasNaoLidos > 0 ? '' : 'display: none;',
    },
    String(store.alertasNaoLidos),
  );

  const navLinks = navItems.map((item) => {
    const isCurrent =
      activePath === item.path ||
      (item.path === '/app/resultado' && (activePath === '/app' || activePath === '/'));

    return h(
      'a',
      {
        href: item.path,
        class: 'nav__link',
        title: item.label,
        'aria-current': isCurrent ? 'page' : false,
        onClick: () => toggleDrawer(false),
      },
      icon(item.ic),
      h('span', { class: 'nav__label' }, item.label),
      item.hasAlertBadge ? alertBadge : null,
    );
  });

  const nav = h('nav', { class: 'nav', 'aria-label': 'Principal' }, ...navLinks);

  const predioEl = h(
    'div',
    { class: 'sidebar__predio' },
    store.predio?.nome || 'Condomínio Exemplo',
  );
  const usuarioEl = h('div', { class: 'sidebar__user' }, store.usuario?.nome || 'Usuário');

  const logoutBtn = h(
    'button',
    {
      class: 'sidebar__logout',
      title: 'Sair',
      onClick: async () => {
        await api.logout();
        store.usuario = null;
        router.navigate('/entrar');
      },
    },
    icon('sair'),
    h('span', { class: 'sidebar__logout-label' }, 'Sair'),
  );

  const footer = h('div', { class: 'sidebar__footer' }, predioEl, usuarioEl, logoutBtn);

  const sidebar = h('aside', { class: 'sidebar' }, sidebarHead, nav, footer);

  // ── Main Content Container ───────────────────────────
  const main = h('main', { class: 'main', id: 'main-content', tabindex: -1 }, content);

  const contentWrap = h('div', { class: 'shell__body' }, topbar, main, AppFooter());

  const shell = h(
    'div',
    { class: `shell ${isCollapsed ? 'is-sidebar-collapsed' : ''}` },
    scrim,
    sidebar,
    contentWrap,
  );

  // Atualiza badge de alertas e dados do imóvel em tempo real sem vazar listeners
  unsubscribeShell?.();
  unsubscribeShell = store.subscribe(() => {
    const count = store.alertasNaoLidos;
    alertBadge.textContent = String(count);
    alertBadge.style.display = count > 0 ? '' : 'none';
    if (store.predio?.nome) {
      predioEl.textContent = store.predio.nome;
    }
    if (store.usuario?.nome) {
      usuarioEl.textContent = store.usuario.nome;
    }
  });

  return shell;
}
