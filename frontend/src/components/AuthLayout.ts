import { h, s } from '../core/dom';
import { AppFooter } from './AppFooter';
import { Logo } from './Logo';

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
    h(
      'div',
      null,
      Logo({ variant: 'white', height: 40, showLink: false }),
      h('h2', { class: 'auth__headline', style: 'margin-top: var(--space-8);' }, headline),
      h('p', { class: 'auth__lead' }, lead),
    ),
    h('div', { class: 'auth__demo' }, demoContent),
    h('div', { class: 'auth__credit' }, credit),
    s(
      'svg',
      { class: 'waves', viewBox: '0 0 1200 400', preserveAspectRatio: 'none' },
      s('path', {
        d: 'M0,150 C300,50 600,250 900,120 C1050,60 1150,180 1200,150 L1200,400 L0,400 Z',
      }),
      s('path', {
        d: 'M0,200 C250,120 550,280 850,160 C1000,100 1120,240 1200,200 L1200,400 L0,400 Z',
      }),
      s('path', {
        d: 'M0,260 C200,200 500,320 800,220 C950,170 1100,280 1200,260 L1200,400 L0,400 Z',
      }),
    ),
  );

  const formWrap = h(
    'div',
    { class: 'auth__form-wrap' },
    h('div', { class: 'auth__form' }, formContent),
  );

  return h(
    'div',
    { class: 'auth-wrapper' },
    h('div', { class: 'auth' }, painelEsquerdo, formWrap),
    AppFooter(),
  );
}
