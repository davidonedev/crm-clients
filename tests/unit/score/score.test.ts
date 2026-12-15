import { describe, expect, it } from 'vitest';
import { DEFAULT_WEIGHTS, calculateScore, type ScoreInput } from '@/lib/score';

const base: ScoreInput = {
  hasWebsite: true,
  hasWhatsappOrMobile: false,
  rating: null,
  reviewsCount: null,
  isTargetCategory: false,
  hasInstagram: false,
  doNotContact: false,
};

describe('calculateScore', () => {
  it('zera quando nenhuma regra se aplica', () => {
    expect(calculateScore(base)).toBe(0);
  });

  it('soma cada regra', () => {
    expect(calculateScore({ ...base, hasWebsite: false })).toBe(30);
    expect(calculateScore({ ...base, hasWhatsappOrMobile: true })).toBe(15);
    expect(calculateScore({ ...base, rating: 4.3 })).toBe(15);
    expect(calculateScore({ ...base, reviewsCount: 30 })).toBe(10);
    expect(calculateScore({ ...base, isTargetCategory: true })).toBe(10);
    expect(calculateScore({ ...base, hasInstagram: true })).toBe(10);
  });

  it('respeita os limites de nota e avaliações', () => {
    expect(calculateScore({ ...base, rating: 4.29, reviewsCount: 29 })).toBe(0);
  });

  it('lead ideal soma 90', () => {
    expect(
      calculateScore({
        hasWebsite: false,
        hasWhatsappOrMobile: true,
        rating: 4.8,
        reviewsCount: 100,
        isTargetCategory: true,
        hasInstagram: true,
        doNotContact: false,
      }),
    ).toBe(90);
  });

  it('não contatar subtrai 50 sem ficar negativo', () => {
    expect(calculateScore({ ...base, hasWebsite: false, doNotContact: true })).toBe(0);
    expect(calculateScore({ ...base, doNotContact: true })).toBe(0);
  });

  it('limita a 100 com pesos customizados', () => {
    expect(
      calculateScore({ ...base, hasWebsite: false }, { ...DEFAULT_WEIGHTS, noWebsite: 500 }),
    ).toBe(100);
  });
});
