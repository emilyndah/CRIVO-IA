import { h, mount } from './dom';

export type RouteHandler = (params: Record<string, string>) => HTMLElement | Promise<HTMLElement>;

interface Route {
  pattern: RegExp;
  paramNames: string[];
  handler: RouteHandler;
}

class Router {
  private routes: Route[] = [];
  private currentPath = '';
  private target: HTMLElement | null = null;
  private isResolving = false;

  constructor() {
    window.addEventListener('popstate', () => {
      void this.resolve(window.location.pathname);
    });

    // Intercepta cliques em links internos
    document.addEventListener('click', (e) => {
      const target = (e.target as HTMLElement).closest('a');
      if (!target) return;

      const href = target.getAttribute('href');
      if (!href) return;

      // Ignora links externos, âncoras locais simples, mailto, tel
      if (
        href.startsWith('http') ||
        href.startsWith('//') ||
        href.startsWith('mailto:') ||
        href.startsWith('tel:') ||
        href.startsWith('#') ||
        target.getAttribute('target') === '_blank'
      ) {
        return;
      }

      e.preventDefault();
      this.navigate(href);
    });
  }

  public setTarget(target: HTMLElement): void {
    this.target = target;
  }

  public on(path: string, handler: RouteHandler): this {
    const paramNames: string[] = [];
    const escaped = path
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/:([a-zA-Z0-9_]+)/g, (_, paramName) => {
        paramNames.push(paramName);
        return '([^/]+)';
      });

    this.routes.push({
      pattern: new RegExp(`^${escaped}$`),
      paramNames,
      handler,
    });
    return this;
  }

  public navigate(path: string, options?: { force?: boolean }): void {
    if (this.currentPath === path && !options?.force) return;
    if (this.currentPath !== path) {
      window.history.pushState({}, '', path);
    }
    void this.resolve(path);
  }

  public replace(path: string): void {
    window.history.replaceState({}, '', path);
    void this.resolve(path);
  }

  public reload(): Promise<HTMLElement | null> {
    return this.resolve(this.getCurrentPath());
  }

  private renderNotFound(path: string): HTMLElement {
    return h(
      'div',
      {
        class: 'page',
        style: 'min-height: 70dvh; display: grid; place-items: center; padding: var(--space-8);',
      },
      h(
        'article',
        { class: 'card empty', style: 'max-width: 30rem; width: 100%;' },
        h('span', { class: 'tag tag--alerta' }, 'Erro 404'),
        h('h1', { class: 'empty__title' }, 'Página não encontrada'),
        h('p', null, `O endereço "${path}" não existe ou foi movido.`),
        h(
          'button',
          {
            type: 'button',
            class: 'btn',
            style: 'margin-top: var(--space-3);',
            onClick: () => this.navigate('/'),
          },
          'Voltar ao início',
        ),
      ),
    );
  }

  private renderLoadingSkeleton(): HTMLElement {
    return h(
      'div',
      { class: 'page', 'aria-busy': 'true', 'aria-label': 'Carregando conteúdo' },
      h('div', { class: 'skeleton', style: 'height: 2.5rem; width: 16rem;' }),
      h('div', { class: 'skeleton', style: 'height: 12rem; width: 100%;' }),
      h(
        'div',
        { class: 'grid grid--2' },
        h('div', { class: 'skeleton', style: 'height: 10rem;' }),
        h('div', { class: 'skeleton', style: 'height: 10rem;' }),
      ),
    );
  }

  public async resolve(path: string): Promise<HTMLElement | null> {
    if (this.isResolving) {
      return null;
    }
    this.isResolving = true;
    this.currentPath = path;

    let loadingTimer: number | undefined;
    const mainEl = document.getElementById('main-content');
    if (mainEl) {
      loadingTimer = window.setTimeout(() => {
        mount(mainEl, this.renderLoadingSkeleton());
      }, 90);
    }

    try {
      for (const route of this.routes) {
        const match = path.match(route.pattern);
        if (match) {
          const params: Record<string, string> = {};
          route.paramNames.forEach((name, index) => {
            params[name] = match[index + 1] || '';
          });

          const el = await route.handler(params);
          if (loadingTimer !== undefined) window.clearTimeout(loadingTimer);
          if (this.target && el) {
            mount(this.target, el);
            window.scrollTo(0, 0);
          }
          return el;
        }
      }

      if (loadingTimer !== undefined) window.clearTimeout(loadingTimer);
      const notFoundEl = this.renderNotFound(path);
      if (this.target) {
        mount(this.target, notFoundEl);
        window.scrollTo(0, 0);
      }
      return notFoundEl;
    } finally {
      if (loadingTimer !== undefined) window.clearTimeout(loadingTimer);
      this.isResolving = false;
    }
  }

  public getCurrentPath(): string {
    return this.currentPath || window.location.pathname;
  }
}

export const router = new Router();
