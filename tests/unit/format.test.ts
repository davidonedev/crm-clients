import { describe, expect, it } from 'vitest';
import { formatDate, formatPhone, whatsappUrl } from '@/lib/format';

describe('format', () => {
  it('formata telefone brasileiro', () => {
    expect(formatPhone('+5511987654321')).toBe('(11) 98765-4321');
    expect(formatPhone('+551133334444')).toBe('(11) 3333-4444');
    expect(formatPhone('desconhecido')).toBe('desconhecido');
  });

  it('formata data absoluta ou traço', () => {
    expect(formatDate(new Date(2026, 2, 12))).toBe('12/03/2026');
    expect(formatDate(null)).toBe('—');
  });

  it('monta o link do WhatsApp', () => {
    expect(whatsappUrl('+5511987654321')).toBe('https://wa.me/5511987654321');
    expect(whatsappUrl('+5511987654321', 'Olá, {nome}')).toBe(
      'https://wa.me/5511987654321?text=Ol%C3%A1%2C%20%7Bnome%7D',
    );
  });
});
