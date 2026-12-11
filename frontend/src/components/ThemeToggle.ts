import { h, mount } from '../core/dom';
import { icon } from '../core/icons';
import {
  ROTULO_TEMA,
  type Tema,
  alternarTema,
  obterTemaAtual,
  subscribeTema,
} from '../core/theme';

const ICONE_TEMA: Record<Tema, 'sol' | 'lua' | 'contraste'> = {
  claro: 'sol',
  escuro: 'lua',
  'alto-contraste': 'contraste',
};

let unsubscribeThemeToggle: (() => void) | null = null;

export function ThemeToggle(extraClass = ''): HTMLButtonElement {
  const atualizarBotao = (btn: HTMLButtonElement, tema: Tema) => {
    mount(btn, icon(ICONE_TEMA[tema]), h('span', null, ROTULO_TEMA[tema]));
    btn.setAttribute('aria-label', `Tema atual: ${ROTULO_TEMA[tema]}. Clique para alternar.`);
    btn.setAttribute('title', `Tema: ${ROTULO_TEMA[tema]} (clique para alternar)`);
  };

  const btn = h('button', {
    type: 'button',
    class: `btn btn--outline btn--sm ${extraClass}`.trim(),
    onClick: () => {
      alternarTema();
    },
  });

  atualizarBotao(btn, obterTemaAtual());

  unsubscribeThemeToggle?.();
  unsubscribeThemeToggle = subscribeTema((tema) => {
    atualizarBotao(btn, tema);
  });

  return btn;
}
