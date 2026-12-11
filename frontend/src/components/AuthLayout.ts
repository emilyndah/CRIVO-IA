import { h, s } from '../core/dom';
import { AppFooter } from './AppFooter';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';

export interface AuthLayoutOptions {
  headline: string;
  lead: string;
  demoContent: HTMLElement;
  credit: string;
  formContent: HTMLElement;
}

export function AuthLayout({
  headline,
  lead,
  demoContent,
  credit,
  formContent,
}: AuthLayoutOptions): HTMLElement {
  const painelEsquerdo = h(
    'div',
    { class: 'auth__panel' },
    s(
      'svg',
      {
        class: 'auth__water-bg',
        'aria-hidden': 'true',
        viewBox: '0 0 800 900',
        preserveAspectRatio: 'xMidYMax slice',
      },
      // Ondulações concêntricas (ripples) sutis no fundo
      s('circle', { class: 'auth__ripple', cx: '650', cy: '190', r: '72' }),
      s('circle', { class: 'auth__ripple', cx: '650', cy: '190', r: '126' }),
      s('circle', { class: 'auth__ripple', cx: '650', cy: '190', r: '185' }),
      s('circle', { class: 'auth__ripple', cx: '140', cy: '520', r: '58' }),
      s('circle', { class: 'auth__ripple', cx: '140', cy: '520', r: '104' }),
      // Silhuetas sutis de gotas d'água
      s('path', {
        class: 'auth__drop',
        d: 'M650 148 C650 148 674 176 674 192 A24 24 0 1 1 626 192 C626 176 650 148 650 148 Z',
      }),
      s('path', {
        class: 'auth__drop',
        d: 'M540 385 C540 385 556 404 556 415 A16 16 0 1 1 524 415 C524 404 540 385 540 385 Z',
      }),
      s('path', {
        class: 'auth__drop',
        d: 'M140 492 C140 492 154 509 154 519 A14 14 0 1 1 126 519 C126 509 140 492 140 492 Z',
      }),
      // Camadas amplas de ondas preenchidas sem bordas retas visíveis
      s('path', {
        class: 'auth__wave auth__wave--1',
        d: 'M-120,620 C80,550 260,680 460,600 C660,520 820,630 960,570 L960,960 L-120,960 Z',
      }),
      s('path', {
        class: 'auth__wave auth__wave--2',
        d: 'M-120,690 C100,630 280,750 490,670 C680,595 820,700 960,655 L960,960 L-120,960 Z',
      }),
      s('path', {
        class: 'auth__wave auth__wave--3',
        d: 'M-120,760 C90,715 270,810 470,745 C670,680 820,775 960,735 L960,960 L-120,960 Z',
      }),
    ),
    h(
      'div',
      { style: 'position: relative; z-index: 1;' },
      Logo({ variant: 'color', height: 64, showLink: false }),
      h('h2', { class: 'auth__headline', style: 'margin-top: var(--space-8);' }, headline),
      h('p', { class: 'auth__lead' }, lead),
    ),
    h('div', { class: 'auth__demo' }, demoContent),
    h('div', { class: 'auth__credit' }, credit),
  );

  const formWrap = h(
    'div',
    { class: 'auth__form-wrap' },
    ThemeToggle('auth__theme-btn'),
    h('div', { class: 'auth__form' }, formContent),
  );

  return h(
    'div',
    { class: 'auth-wrapper' },
    h('div', { class: 'auth' }, painelEsquerdo, formWrap),
    AppFooter(),
  );
}
