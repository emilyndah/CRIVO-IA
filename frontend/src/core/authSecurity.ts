/**
 * Regras de segurança de autenticação, controle de tentativas e consentimento LGPD.
 * Acesso restrito a gestores prediais e síndicos autorizados.
 */

export const EMAIL_DEMO_AUTORIZADO = 'gestor_exemplo@gmail.com';
export const SENHA_DEMO_AUTORIZADA = '1Aunieva';

export const MAX_TENTATIVAS_LOGIN = 5;
export const BLOQUEIO_LOGIN_MS = 30_000;
export const SESSAO_TTL_MS = 30 * 60 * 1000;

export const SESSAO_STORAGE_KEY = 'crivo_auth_session';
export const LOCKOUT_STORAGE_KEY = 'crivo_auth_lockout';
export const LGPD_STORAGE_KEY = 'crivo_lgpd_consent';
export const LGPD_VERSAO_ATUAL = '3.3.3';

export interface PoliticaSenhaStatus {
  tamanhoMinimo: boolean;
  temMaiuscula: boolean;
  temNumeroOuSimbolo: boolean;
  semEspacos: boolean;
  valida: boolean;
}

export interface EstadoBloqueio {
  tentativas: number;
  bloqueadoAte: number;
  bloqueado: boolean;
  segundosRestantes: number;
}

export interface EstadoConsentimentoLgpd {
  aceito: boolean;
  atualizadoEm?: string;
  versao?: string;
}

interface RegistroBloqueio {
  tentativas: number;
  bloqueadoAte: number;
}

let memoriaBloqueio: RegistroBloqueio = { tentativas: 0, bloqueadoAte: 0 };

function getSessionStorageSafe(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function getLocalStorageSafe(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validarEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizarEmail(email));
}

export function avaliarPoliticaSenha(senha: string): PoliticaSenhaStatus {
  const tamanhoMinimo = senha.length >= 8;
  const temMaiuscula = /[A-Z]/.test(senha);
  const temNumeroOuSimbolo = /[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`]/.test(senha);
  const semEspacos = senha.length > 0 && !/\s/.test(senha);

  return {
    tamanhoMinimo,
    temMaiuscula,
    temNumeroOuSimbolo,
    semEspacos,
    valida: tamanhoMinimo && temMaiuscula && temNumeroOuSimbolo && semEspacos,
  };
}

/**
 * Comparação em tempo constante por XOR para evitar vazamento por tempo de resposta.
 */
export function comparacaoSegura(a: string, b: string): boolean {
  const lenMax = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;

  for (let i = 0; i < lenMax; i++) {
    const ca = i < a.length ? a.charCodeAt(i) : 0;
    const cb = i < b.length ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }

  return diff === 0;
}

export function verificarCredencialDemo(email: string, senha: string): boolean {
  const emailOk = comparacaoSegura(normalizarEmail(email), EMAIL_DEMO_AUTORIZADO);
  const senhaOk = comparacaoSegura(senha, SENHA_DEMO_AUTORIZADA);
  return emailOk && senhaOk;
}

function lerRegistroBloqueio(): RegistroBloqueio {
  const storage = getSessionStorageSafe();
  if (!storage) {
    return { ...memoriaBloqueio };
  }

  try {
    const raw = storage.getItem(LOCKOUT_STORAGE_KEY);
    if (!raw) return { tentativas: 0, bloqueadoAte: 0 };
    const parsed = JSON.parse(raw) as Partial<RegistroBloqueio>;
    return {
      tentativas: typeof parsed.tentativas === 'number' ? parsed.tentativas : 0,
      bloqueadoAte: typeof parsed.bloqueadoAte === 'number' ? parsed.bloqueadoAte : 0,
    };
  } catch {
    return { tentativas: 0, bloqueadoAte: 0 };
  }
}

function salvarRegistroBloqueio(registro: RegistroBloqueio): void {
  memoriaBloqueio = { ...registro };
  const storage = getSessionStorageSafe();
  if (!storage) return;

  try {
    storage.setItem(LOCKOUT_STORAGE_KEY, JSON.stringify(registro));
  } catch {
    // Ignora indisponibilidade de sessionStorage
  }
}

export function obterEstadoBloqueio(agora = Date.now()): EstadoBloqueio {
  const reg = lerRegistroBloqueio();

  if (reg.bloqueadoAte > 0 && agora >= reg.bloqueadoAte) {
    limparFalhasLogin();
    return {
      tentativas: 0,
      bloqueadoAte: 0,
      bloqueado: false,
      segundosRestantes: 0,
    };
  }

  const restanteMs = Math.max(0, reg.bloqueadoAte - agora);
  const bloqueado = restanteMs > 0;
  const segundosRestantes = bloqueado ? Math.ceil(restanteMs / 1000) : 0;

  return {
    tentativas: reg.tentativas,
    bloqueadoAte: reg.bloqueadoAte,
    bloqueado,
    segundosRestantes,
  };
}

export function registrarFalhaLogin(agora = Date.now()): EstadoBloqueio {
  const atual = obterEstadoBloqueio(agora);
  if (atual.bloqueado) {
    return atual;
  }

  const tentativas = atual.tentativas + 1;
  const bloqueadoAte = tentativas >= MAX_TENTATIVAS_LOGIN ? agora + BLOQUEIO_LOGIN_MS : 0;

  salvarRegistroBloqueio({ tentativas, bloqueadoAte });
  return obterEstadoBloqueio(agora);
}

export function limparFalhasLogin(): void {
  memoriaBloqueio = { tentativas: 0, bloqueadoAte: 0 };
  const storage = getSessionStorageSafe();
  if (!storage) return;

  try {
    storage.removeItem(LOCKOUT_STORAGE_KEY);
  } catch {
    // Ignora indisponibilidade de sessionStorage
  }
}

export function lerConsentimentoLgpd(): EstadoConsentimentoLgpd {
  const storage = getLocalStorageSafe();
  if (!storage) {
    return { aceito: false };
  }

  try {
    const raw = storage.getItem(LGPD_STORAGE_KEY);
    if (!raw) return { aceito: false };
    const parsed = JSON.parse(raw) as Partial<EstadoConsentimentoLgpd>;
    return {
      aceito: parsed.aceito === true,
      atualizadoEm: parsed.atualizadoEm,
      versao: parsed.versao,
    };
  } catch {
    return { aceito: false };
  }
}

export function registrarConsentimentoLgpd(): EstadoConsentimentoLgpd {
  const atualizadoEm = new Date().toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
  const estado: EstadoConsentimentoLgpd = {
    aceito: true,
    atualizadoEm,
    versao: LGPD_VERSAO_ATUAL,
  };

  const storage = getLocalStorageSafe();
  if (storage) {
    try {
      storage.setItem(LGPD_STORAGE_KEY, JSON.stringify(estado));
    } catch {
      // Ignora indisponibilidade de localStorage
    }
  }

  return estado;
}

export function revogarConsentimentoLgpd(): EstadoConsentimentoLgpd {
  const local = getLocalStorageSafe();
  if (local) {
    try {
      local.removeItem(LGPD_STORAGE_KEY);
      local.removeItem('crivo_previsao_historico');
    } catch {
      // Ignora indisponibilidade de localStorage
    }
  }

  const session = getSessionStorageSafe();
  if (session) {
    try {
      session.removeItem(SESSAO_STORAGE_KEY);
      session.removeItem(LOCKOUT_STORAGE_KEY);
    } catch {
      // Ignora indisponibilidade de sessionStorage
    }
  }

  limparFalhasLogin();
  return { aceito: false };
}
