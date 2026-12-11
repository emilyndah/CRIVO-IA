import { describe, expect, it } from 'vitest';
import {
  ORDEM_TEMAS,
  ROTULO_TEMA,
  aplicarTema,
  detectarTemaInicial,
  obterTemaAtual,
  proximoTema,
} from './theme';

describe('gerenciador de temas e acessibilidade', () => {
  it('cicla corretamente entre claro, escuro e alto contraste', () => {
    expect(proximoTema('claro')).toBe('escuro');
    expect(proximoTema('escuro')).toBe('alto-contraste');
    expect(proximoTema('alto-contraste')).toBe('claro');
  });

  it('expõe rótulos para todos os temas suportados', () => {
    for (const tema of ORDEM_TEMAS) {
      expect(ROTULO_TEMA[tema]).toBeTruthy();
    }
  });

  it('usa claro como fallback em ambiente Node sem window', () => {
    expect(detectarTemaInicial()).toBe('claro');
  });

  it('atualiza o tema atual mesmo sem DOM', () => {
    aplicarTema('alto-contraste', false);
    expect(obterTemaAtual()).toBe('alto-contraste');
    aplicarTema('claro', false);
    expect(obterTemaAtual()).toBe('claro');
  });
});
