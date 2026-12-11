import { AuthLayout } from '../components/AuthLayout';
import { EMAIL_DEMO_AUTORIZADO } from '../core/authSecurity';
import { h } from '../core/dom';
import { icon } from '../core/icons';
import { router } from '../core/router';

export function PaginaCadastro(): HTMLElement {
  const demoContent = h(
    'div',
    null,
    h(
      'h3',
      { style: 'font-size: var(--text-md); color: var(--branco); margin-bottom: var(--space-2);' },
      'Governança e Segurança de Acesso',
    ),
    h(
      'p',
      { style: 'font-size: var(--text-xs); color: var(--nevoa-400); line-height: 1.6;' },
      'Seguindo o princípio de necessidade da LGPD, o acesso autenticado ao Crivo é restrito aos responsáveis legais e gestores prediais.',
    ),
  );

  const formContent = h(
    'div',
    null,
    h(
      'div',
      { class: 'auth-restricted', role: 'note' },
      h('div', { class: 'auth-restricted__icon', 'aria-hidden': 'true' }, icon('cadeado')),
      h(
        'div',
        null,
        h('strong', { class: 'auth-restricted__title' }, 'Acesso exclusivo para Gestores e Síndicos'),
        h(
          'p',
          { class: 'auth-restricted__desc' },
          'Novas contas são habilitadas exclusivamente após validação contratual do condomínio ou instituição.',
        ),
      ),
    ),
    h('h1', null, 'Cadastro restrito a gestores e síndicos'),
    h(
      'p',
      null,
      'No ambiente de demonstração, novos cadastros públicos estão desabilitados para preservar a integridade dos dados.',
    ),
    h(
      'div',
      { class: 'auth-demo-note', role: 'note', style: 'margin-top: var(--space-4);' },
      icon('escudo'),
      h(
        'span',
        null,
        'Somente a credencial autorizada de demonstração (',
        h('code', null, EMAIL_DEMO_AUTORIZADO),
        ') possui acesso liberado ao painel neste momento.',
      ),
    ),
    h(
      'div',
      { class: 'stack', style: 'margin-top: var(--space-6);' },
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn--block btn--lg',
          onClick: () => router.navigate('/entrar'),
        },
        'Ir para o Login de Gestor',
      ),
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn--outline btn--block',
          onClick: () => router.navigate('/lgpd'),
        },
        'Consultar Política de Privacidade e LGPD',
      ),
    ),
  );

  return AuthLayout({
    headline: 'Controle predial com acesso restrito.',
    lead: 'O Crivo protege os dados de medição coletiva mantendo a autenticação exclusiva para síndicos e gestores autorizados.',
    demoContent,
    credit: 'UniEVANGÉLICA · Anápolis / GO · 2026',
    formContent,
  });
}
