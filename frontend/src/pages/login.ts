import { AuthLayout } from '../components/AuthLayout';
import {
  EMAIL_DEMO_AUTORIZADO,
  avaliarPoliticaSenha,
  lerConsentimentoLgpd,
  obterEstadoBloqueio,
  registrarConsentimentoLgpd,
  validarEmail,
} from '../core/authSecurity';
import { h, mount } from '../core/dom';
import { icon } from '../core/icons';
import { router } from '../core/router';
import { store } from '../core/store';
import { api } from '../services/api';

export function PaginaLogin(): HTMLElement {
  let inputEmail: HTMLInputElement;
  let inputSenha: HTMLInputElement;
  let checkLgpd: HTMLInputElement;
  let btnSubmit: HTMLButtonElement;
  let formError: HTMLElement;
  let timerBloqueio: number | null = null;
  let senhaVisivel = false;

  const limparTimer = () => {
    if (timerBloqueio !== null) {
      window.clearInterval(timerBloqueio);
      timerBloqueio = null;
    }
  };

  const mostrarErro = (msg: string) => {
    formError.textContent = msg;
    formError.style.display = 'block';
  };

  const limparErro = () => {
    formError.textContent = '';
    formError.style.display = 'none';
  };

  const criarItemRegra = (texto: string) => {
    const iconeWrap = h('span', { class: 'password-rule__icon', 'aria-hidden': 'true' }, icon('info'));
    const el = h('li', { class: 'password-rule' }, iconeWrap, h('span', null, texto));
    return {
      el,
      atualizar: (ok: boolean) => {
        el.classList.toggle('is-ok', ok);
        mount(iconeWrap, icon(ok ? 'ok' : 'info'));
      },
    };
  };

  const regraTamanho = criarItemRegra('Mínimo de 8 caracteres');
  const regraMaiuscula = criarItemRegra('Pelo menos 1 letra maiúscula (A–Z)');
  const regraNumeroOuSimbolo = criarItemRegra('Pelo menos 1 número ou símbolo (0–9 ou !@#...)');

  const atualizarRegrasSenha = () => {
    const status = avaliarPoliticaSenha(inputSenha.value);
    regraTamanho.atualizar(status.tamanhoMinimo);
    regraMaiuscula.atualizar(status.temMaiuscula);
    regraNumeroOuSimbolo.atualizar(status.temNumeroOuSimbolo);
  };

  const sincronizarBloqueio = () => {
    const aplicarEstado = () => {
      if (!btnSubmit.isConnected && timerBloqueio !== null) {
        limparTimer();
        return;
      }
      const estado = obterEstadoBloqueio();
      if (estado.bloqueado) {
        btnSubmit.disabled = true;
        btnSubmit.textContent = `Aguarde ${estado.segundosRestantes}s`;
        mostrarErro(
          `Muitas tentativas inválidas. Acesso bloqueado temporariamente por ${estado.segundosRestantes}s.`,
        );
      } else {
        btnSubmit.disabled = false;
        btnSubmit.textContent = 'Entrar no sistema';
        limparErro();
        limparTimer();
      }
    };

    limparTimer();
    const inicial = obterEstadoBloqueio();
    if (inicial.bloqueado) {
      aplicarEstado();
      timerBloqueio = window.setInterval(aplicarEstado, 500);
    }
  };

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    limparErro();

    const bloqueio = obterEstadoBloqueio();
    if (bloqueio.bloqueado) {
      sincronizarBloqueio();
      return;
    }

    const email = inputEmail.value.trim();
    const senha = inputSenha.value;

    if (!validarEmail(email)) {
      mostrarErro('Informe um e-mail institucional ou profissional válido.');
      inputEmail.focus();
      return;
    }

    const politica = avaliarPoliticaSenha(senha);
    if (!politica.valida) {
      mostrarErro(
        'A senha deve ter no mínimo 8 caracteres, 1 letra maiúscula, 1 número ou símbolo e nenhum espaço.',
      );
      inputSenha.focus();
      return;
    }

    if (!checkLgpd.checked) {
      mostrarErro('É necessário aceitar a Política de Privacidade e LGPD para prosseguir.');
      checkLgpd.focus();
      return;
    }

    btnSubmit.disabled = true;
    btnSubmit.setAttribute('aria-busy', 'true');

    try {
      await api.login({ email, senha });
      limparTimer();
      registrarConsentimentoLgpd();
      await store.carregarSessao();
      store.addToast('Sessão de gestor iniciada com sucesso.', 'sucesso');
      router.navigate('/app/resultado');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Não foi possível entrar. Verifique suas credenciais.';
      mostrarErro(msg);
      sincronizarBloqueio();
    } finally {
      btnSubmit.removeAttribute('aria-busy');
      if (!obterEstadoBloqueio().bloqueado) {
        btnSubmit.disabled = false;
      }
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

  const btnToggleSenha = h(
    'button',
    {
      type: 'button',
      class: 'input-password__toggle',
      'aria-label': 'Mostrar senha',
      'aria-pressed': 'false',
      onClick: () => {
        senhaVisivel = !senhaVisivel;
        inputSenha.type = senhaVisivel ? 'text' : 'password';
        btnToggleSenha.setAttribute('aria-pressed', String(senhaVisivel));
        btnToggleSenha.setAttribute('aria-label', senhaVisivel ? 'Ocultar senha' : 'Mostrar senha');
        mount(btnToggleSenha, icon(senhaVisivel ? 'olhoFechado' : 'olho'));
      },
    },
    icon('olho'),
  );

  const consentimentoAtual = lerConsentimentoLgpd();

  const bannerRestrito = h(
    'div',
    { class: 'auth-restricted', role: 'note' },
    h('div', { class: 'auth-restricted__icon', 'aria-hidden': 'true' }, icon('escudo')),
    h(
      'div',
      null,
      h('strong', { class: 'auth-restricted__title' }, 'Acesso exclusivo para Gestores e Síndicos'),
      h(
        'p',
        { class: 'auth-restricted__desc' },
        'Esta plataforma é restrita à gestão predial e síndicos autorizados. Condôminos e moradores não possuem login neste painel.',
      ),
    ),
  );

  const formContent = h(
    'div',
    null,
    bannerRestrito,
    h('h1', null, 'Acesse sua conta'),
    h('p', null, 'Informe suas credenciais de gestor ou síndico para gerenciar seus edifícios.'),
    (formError = h('div', { class: 'form-error', role: 'alert', style: 'display: none;' })),
    h(
      'form',
      { onSubmit: handleSubmit, novalidate: true },
      h(
        'div',
        { class: 'field' },
        h('label', { class: 'field__label', for: 'login-email' }, 'E-mail autorizado'),
        (inputEmail = h('input', {
          id: 'login-email',
          type: 'email',
          class: 'input',
          autocomplete: 'username',
          spellcheck: 'false',
          autocapitalize: 'off',
          placeholder: EMAIL_DEMO_AUTORIZADO,
          value: '',
          required: true,
        })),
      ),
      h(
        'div',
        { class: 'field', style: 'margin-top: var(--space-4);' },
        h('label', { class: 'field__label', for: 'login-senha' }, 'Senha'),
        h(
          'div',
          { class: 'input-password' },
          (inputSenha = h('input', {
            id: 'login-senha',
            type: 'password',
            class: 'input',
            autocomplete: 'current-password',
            placeholder: 'Digite sua senha de acesso',
            value: '',
            required: true,
            onInput: atualizarRegrasSenha,
          })),
          btnToggleSenha,
        ),
        h(
          'ul',
          { class: 'password-rules', 'aria-live': 'polite' },
          regraTamanho.el,
          regraMaiuscula.el,
          regraNumeroOuSimbolo.el,
        ),
      ),
      h(
        'div',
        { class: 'field', style: 'margin-top: var(--space-4);' },
        h(
          'label',
          { class: 'checkbox', style: 'cursor: pointer;' },
          (checkLgpd = h('input', {
            id: 'login-lgpd',
            type: 'checkbox',
            checked: consentimentoAtual.aceito,
          })),
          h(
            'span',
            null,
            'Li e concordo com a ',
            h(
              'a',
              {
                href: '/lgpd',
                onClick: (e: MouseEvent) => {
                  e.preventDefault();
                  router.navigate('/lgpd');
                },
              },
              'Política de Privacidade e LGPD',
            ),
            ' para acesso restrito ao painel de gestão.',
          ),
        ),
      ),
      h(
        'div',
        { class: 'auth-demo-note', role: 'note' },
        icon('cadeado'),
        h(
          'span',
          null,
          'Ambiente de demonstração: somente a credencial autorizada (',
          h('code', null, EMAIL_DEMO_AUTORIZADO),
          ') possui acesso liberado no momento.',
        ),
      ),
      h(
        'div',
        { style: 'margin-top: var(--space-5);' },
        (btnSubmit = h(
          'button',
          { type: 'submit', class: 'btn btn--block btn--lg' },
          'Entrar no sistema',
        )),
      ),
    ),
    h(
      'p',
      { class: 'auth__switch' },
      'Dúvidas sobre tratamento de dados? ',
      h(
        'a',
        {
          href: '/lgpd',
          onClick: (e: MouseEvent) => {
            e.preventDefault();
            router.navigate('/lgpd');
          },
        },
        'Privacidade e LGPD',
      ),
    ),
  );

  // Sincroniza estado de bloqueio existente após montagem no DOM
  queueMicrotask(sincronizarBloqueio);

  return AuthLayout({
    headline: 'Entenda por que a conta subiu.',
    lead: 'Painel destinado a gestores prediais e síndicos. O Crivo separa o reajuste de tarifa do uso real do seu condomínio ou escola e detecta vazamentos antes do susto no boleto.',
    demoContent,
    credit: 'UniEVANGÉLICA · Bacharelado em IA · 3º Período · 2026/2',
    formContent,
  });
}
