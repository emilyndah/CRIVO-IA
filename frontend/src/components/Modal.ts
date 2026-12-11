import { h } from '../core/dom';
import { icon } from '../core/icons';

export interface ModalOptions {
  titulo: string;
  conteudo: HTMLElement | string;
  acoes?: HTMLElement[];
  onClose?: () => void;
}

export function abrirModal({ titulo, conteudo, acoes = [], onClose }: ModalOptions): () => void {
  const previousFocus = document.activeElement as HTMLElement | null;

  const fechar = () => {
    document.removeEventListener('keydown', onKeyDown);
    backdrop.remove();
    previousFocus?.focus?.();
    onClose?.();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      fechar();
    }
  };

  const btnFechar = h(
    'button',
    {
      type: 'button',
      class: 'btn btn--subtle btn--icon',
      'aria-label': 'Fechar janela',
      onClick: fechar,
    },
    icon('fechar'),
  );

  const bodyEl =
    typeof conteudo === 'string'
      ? h('p', { class: 'modal__body' }, conteudo)
      : h('div', { class: 'modal__body' }, conteudo);

  const modal = h(
    'div',
    {
      class: 'modal',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'modal-title',
      tabindex: -1,
    },
    h(
      'div',
      { class: 'modal__header' },
      h('h2', { id: 'modal-title', class: 'modal__title' }, titulo),
      btnFechar,
    ),
    bodyEl,
    acoes.length > 0 ? h('div', { class: 'modal__actions' }, ...acoes) : null,
  );

  const backdrop = h(
    'div',
    {
      class: 'modal-backdrop',
      onClick: (e: MouseEvent) => {
        if (e.target === backdrop) fechar();
      },
    },
    modal,
  );

  document.addEventListener('keydown', onKeyDown);
  document.body.appendChild(backdrop);
  modal.focus();

  return fechar;
}

export interface ConfirmarModalOptions {
  titulo: string;
  mensagem: string;
  textoConfirmar?: string;
  textoCancelar?: string;
  perigoso?: boolean;
}

export function confirmarModal({
  titulo,
  mensagem,
  textoConfirmar = 'Confirmar',
  textoCancelar = 'Cancelar',
  perigoso = false,
}: ConfirmarModalOptions): Promise<boolean> {
  return new Promise((resolve) => {
    let resolvido = false;
    const concluir = (valor: boolean) => {
      if (resolvido) return;
      resolvido = true;
      fechar();
      resolve(valor);
    };

    const btnCancelar = h(
      'button',
      {
        type: 'button',
        class: 'btn btn--ghost',
        onClick: () => concluir(false),
      },
      textoCancelar,
    );

    const btnConfirmar = h(
      'button',
      {
        type: 'button',
        class: `btn ${perigoso ? 'btn--danger-solid' : ''}`,
        onClick: () => concluir(true),
      },
      textoConfirmar,
    );

    const fechar = abrirModal({
      titulo,
      conteudo: mensagem,
      acoes: [btnCancelar, btnConfirmar],
      onClose: () => {
        if (!resolvido) {
          resolvido = true;
          resolve(false);
        }
      },
    });
  });
}
