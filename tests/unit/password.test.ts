import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '@/lib/password';

describe('password', () => {
  it('aceita a senha correta', async () => {
    const hash = await hashPassword('segredo');
    expect(await verifyPassword('segredo', hash)).toBe(true);
  });

  it('rejeita senha errada e hash malformado', async () => {
    const hash = await hashPassword('segredo');
    expect(await verifyPassword('outra', hash)).toBe(false);
    expect(await verifyPassword('segredo', 'invalido')).toBe(false);
  });

  it('gera hashes diferentes para a mesma senha (salt)', async () => {
    expect(await hashPassword('a')).not.toBe(await hashPassword('a'));
  });
});
