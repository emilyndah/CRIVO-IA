export type Tema = 'claro' | 'escuro' | 'alto-contraste';

export const THEME_STORAGE_KEY = 'crivo_theme';

export const ORDEM_TEMAS: Tema[] = ['claro', 'escuro', 'alto-contraste'];

export const ROTULO_TEMA: Record<Tema, string> = {
  claro: 'Claro',
  escuro: 'Escuro',
  'alto-contraste': 'Alto contraste',
};

const THEME_COLOR_META: Record<Tema, string> = {
  claro: '#0B3B52',
  escuro: '#061D29',
  'alto-contraste': '#000000',
};

type TemaListener = (tema: Tema) => void;
const listeners = new Set<TemaListener>();

let temaAtual: Tema = 'claro';

function isTemaValido(valor: string | null): valor is Tema {
  return valor === 'claro' || valor === 'escuro' || valor === 'alto-contraste';
}

export function detectarTemaInicial(): Tema {
  if (typeof window === 'undefined') {
    return 'claro';
  }

  try {
    const salvo = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isTemaValido(salvo)) {
      return salvo;
    }
  } catch {
    // Ignora bloqueio de storage
  }

  if (typeof window.matchMedia === 'function') {
    if (window.matchMedia('(prefers-contrast: more)').matches) {
      return 'alto-contraste';
    }
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'escuro';
    }
  }

  return 'claro';
}

export function obterTemaAtual(): Tema {
  return temaAtual;
}

export function proximoTema(atual: Tema): Tema {
  const idx = ORDEM_TEMAS.indexOf(atual);
  if (idx === -1) return 'claro';
  return ORDEM_TEMAS[(idx + 1) % ORDEM_TEMAS.length] ?? 'claro';
}

export function aplicarTema(tema: Tema, persistir = true): Tema {
  temaAtual = tema;

  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = tema;
    document.documentElement.style.colorScheme = tema === 'claro' ? 'light' : 'dark';

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', THEME_COLOR_META[tema]);
    }
  }

  if (persistir && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, tema);
    } catch {
      // Ignora bloqueio de storage
    }
  }

  listeners.forEach((fn) => fn(tema));
  return tema;
}

export function alternarTema(): Tema {
  return aplicarTema(proximoTema(temaAtual), true);
}

export function iniciarTema(): Tema {
  const inicial = detectarTemaInicial();
  return aplicarTema(inicial, false);
}

export function subscribeTema(fn: TemaListener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
