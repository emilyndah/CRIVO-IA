import { AuthLayout } from '../components/AuthLayout';
import { h } from '../core/dom';
import { icon } from '../core/icons';
import { router } from '../core/router';
import { store } from '../core/store';
import { api } from '../services/api';

export function PaginaLogin(): HTMLElement {
  let inputEmail: HTMLInputElement;
  let inputSenha: HTMLInputElement;
  let formError: HTMLElement;

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    formError.style.display = 'none';

    const email = inputEmail.value.trim();
    if (!email) {
      formError.textContent = 'Informe o seu e-mail.';
      formError.style.display = 'block';
      return;
    }

    try {
      await api.login({ email, senha: inputSenha.value });
      await store.carregarSessao();
      store.addToast('Bem-vindo ao Crivo!', 'sucesso');
      router.navigate('/app/resultado');
    } catch {
      formError.textContent = 'Não foi possível entrar. Verifique seu e-mail e senha.';
      formError.style.display = 'block';
    }
  };

  const pilares = [
    {
      ic: 'tarifa' as const,
      titulo: 'Separação de tarifa',
      desc: 'Mostra o que foi reajuste da concessionária e o que foi uso real.',
    },
    {
      ic: 'gota' as const,
      titulo: 'Detecção precoce de vazamentos',
      desc: 'Identifica desvios de consumo e vazão na madrugada antes do boleto.',
    },
    {
      ic: 'termometro' as const,
      titulo: 'Previsão inteligente',
      desc: 'Estima o consumo esperado conforme temperatura e rotina do imóvel.',
    },
  ];

  const demoContent = h(
    'div',
    { class: 'auth__pillars' },
    ...pilares.map((p) =>
      h(
        'div',
        { class: 'auth__pillar' },
        h('div', { class: 'auth__pillar-icon' }, icon(p.ic)),
        h(
          'div',
          null,
          h('div', { class: 'auth__pillar-title' }, p.titulo),
          h('div', { class: 'auth__pillar-desc' }, p.desc),
        ),
      ),
    ),
  );

  const formContent = h(
    'div',
    null,
    h('h1', null, 'Acesse sua conta'),
    h('p', null, 'Informe suas credenciais para gerenciar seus edifícios.'),
    (formError = h('div', { class: 'form-error', style: 'display: none;' })),
    h(
      'form',
      { onSubmit: handleSubmit },
      h(
        'div',
        { class: 'field' },
        h('label', { class: 'field__label', for: 'login-email' }, 'E-mail profissional'),
        (inputEmail = h('input', {
          id: 'login-email',
          type: 'email',
          class: 'input',
          placeholder: 'seu.email@exemplo.com',
          value: 'samuel@crivo.ia',
          required: true,
        })),
      ),
      h(
        'div',
        { class: 'field', style: 'margin-top: var(--space-4);' },
        h('label', { class: 'field__label', for: 'login-senha' }, 'Senha'),
        (inputSenha = h('input', {
          id: 'login-senha',
          type: 'password',
          class: 'input',
          placeholder: '••••••••',
          value: 'demo123',
          required: true,
        })),
      ),
      h(
        'div',
        { style: 'margin-top: var(--space-6);' },
        h('button', { type: 'submit', class: 'btn btn--block btn--lg' }, 'Entrar no sistema'),
      ),
    ),
    h(
      'p',
      { class: 'auth__switch' },
      'Ainda não tem conta? ',
      h('a', { href: '/criar-conta' }, 'Criar conta'),
    ),
  );

  return AuthLayout({
    headline: 'Entenda por que a conta subiu.',
    lead: 'O Crivo separa o reajuste de tarifa do uso real do seu condomínio ou escola. Você descobre o vazamento antes do susto no boleto.',
    demoContent,
    credit: 'UniEVANGÉLICA · Bacharelado em IA · 3º Período · 2026/2',
    formContent,
  });
}
