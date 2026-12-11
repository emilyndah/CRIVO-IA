import { beforeEach, describe, expect, it } from 'vitest';
import {
  BLOQUEIO_LOGIN_MS,
  EMAIL_DEMO_AUTORIZADO,
  MAX_TENTATIVAS_LOGIN,
  SENHA_DEMO_AUTORIZADA,
  avaliarPoliticaSenha,
  lerConsentimentoLgpd,
  limparFalhasLogin,
  obterEstadoBloqueio,
  registrarFalhaLogin,
  verificarCredencialDemo,
} from './authSecurity';

describe('segurança de autenticação e conformidade LGPD', () => {
  beforeEach(() => {
    limparFalhasLogin();
  });

  it('aceita exclusivamente a credencial autorizada de demonstração', () => {
    expect(verificarCredencialDemo(EMAIL_DEMO_AUTORIZADO, SENHA_DEMO_AUTORIZADA)).toBe(true);
    expect(verificarCredencialDemo('  GESTOR_EXEMPLO@GMAIL.COM  ', '1Aunieva')).toBe(true);

    expect(verificarCredencialDemo('outro_gestor@gmail.com', '1Aunieva')).toBe(false);
    expect(verificarCredencialDemo('samuel@crivo.ia', 'demo123')).toBe(false);
    expect(verificarCredencialDemo('gestor_exemplo@gmail.com', '1aunieva')).toBe(false);
    expect(verificarCredencialDemo('gestor_exemplo@gmail.com', 'Aunieva')).toBe(false);
  });

  it('valida todas as regras da política de senha', () => {
    expect(avaliarPoliticaSenha('1Aunieva')).toEqual({
      tamanhoMinimo: true,
      temMaiuscula: true,
      temNumeroOuSimbolo: true,
      semEspacos: true,
      valida: true,
    });

    expect(avaliarPoliticaSenha('Senha@12').valida).toBe(true);
    expect(avaliarPoliticaSenha('1Auniev').valida).toBe(false); // menos de 8 caracteres
    expect(avaliarPoliticaSenha('1aunieva').valida).toBe(false); // sem maiúscula
    expect(avaliarPoliticaSenha('Aunievax').valida).toBe(false); // sem número ou símbolo
    expect(avaliarPoliticaSenha('1Aunieva ').valida).toBe(false); // contém espaço
  });

  it('bloqueia login após 5 falhas, informa segundos restantes e libera ao expirar', () => {
    const t0 = 1_700_000_000_000;

    for (let i = 1; i < MAX_TENTATIVAS_LOGIN; i++) {
      const estado = registrarFalhaLogin(t0);
      expect(estado.tentativas).toBe(i);
      expect(estado.bloqueado).toBe(false);
    }

    const bloqueado = registrarFalhaLogin(t0);
    expect(bloqueado.tentativas).toBe(MAX_TENTATIVAS_LOGIN);
    expect(bloqueado.bloqueado).toBe(true);
    expect(bloqueado.segundosRestantes).toBe(30);

    const durante = obterEstadoBloqueio(t0 + 10_500);
    expect(durante.bloqueado).toBe(true);
    expect(durante.segundosRestantes).toBe(20);

    const aposExpiracao = obterEstadoBloqueio(t0 + BLOQUEIO_LOGIN_MS);
    expect(aposExpiracao.bloqueado).toBe(false);
    expect(aposExpiracao.tentativas).toBe(0);
    expect(aposExpiracao.segundosRestantes).toBe(0);

    registrarFalhaLogin(t0);
    limparFalhasLogin();
    expect(obterEstadoBloqueio(t0).tentativas).toBe(0);
  });

  it('não presume consentimento LGPD ativo sem manifestação prévia', () => {
    expect(lerConsentimentoLgpd()).toEqual({ aceito: false });
  });
});
