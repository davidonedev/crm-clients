import { describe, expect, it } from 'vitest';
import { cityKey, normalizeCity, normalizeState } from '@/lib/normalize';

describe('normalizeState', () => {
  it('aceita sigla em qualquer caixa', () => {
    expect(normalizeState('sp')).toBe('SP');
    expect(normalizeState(' RJ ')).toBe('RJ');
  });

  it('converte nome do estado', () => {
    expect(normalizeState('São Paulo')).toBe('SP');
    expect(normalizeState('minas gerais')).toBe('MG');
    expect(normalizeState('Paraná')).toBe('PR');
  });

  it('rejeita desconhecido e vazio', () => {
    expect(normalizeState('Atlântida')).toBeNull();
    expect(normalizeState('XX')).toBeNull();
    expect(normalizeState('')).toBeNull();
  });
});

describe('normalizeCity / cityKey', () => {
  it('formata para exibição', () => {
    expect(normalizeCity('  são   PAULO ')).toBe('São Paulo');
    expect(normalizeCity('rio de janeiro')).toBe('Rio de Janeiro');
    expect(normalizeCity('')).toBeNull();
  });

  it('gera chave comparável sem acento', () => {
    expect(cityKey('São Paulo')).toBe(cityKey('sao  paulo'));
    expect(cityKey('Niterói')).toBe('niteroi');
  });
});
