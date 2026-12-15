export interface ScoreInput {
  hasWebsite: boolean;
  hasWhatsappOrMobile: boolean;
  rating: number | null;
  reviewsCount: number | null;
  isTargetCategory: boolean;
  hasInstagram: boolean;
  doNotContact: boolean;
}

export interface ScoreWeights {
  noWebsite: number;
  whatsappOrMobile: number;
  goodRating: number;
  manyReviews: number;
  targetCategory: number;
  instagram: number;
  doNotContact: number;
  minRating: number;
  minReviews: number;
}

export const DEFAULT_WEIGHTS: ScoreWeights = {
  noWebsite: 30,
  whatsappOrMobile: 15,
  goodRating: 15,
  manyReviews: 10,
  targetCategory: 10,
  instagram: 10,
  doNotContact: -50,
  minRating: 4.3,
  minReviews: 30,
};

/** Score de 0 a 100 por regras. Função pura; os pesos podem ser trocados depois. */
export function calculateScore(input: ScoreInput, weights: ScoreWeights = DEFAULT_WEIGHTS): number {
  let score = 0;
  if (!input.hasWebsite) score += weights.noWebsite;
  if (input.hasWhatsappOrMobile) score += weights.whatsappOrMobile;
  if (input.rating !== null && input.rating >= weights.minRating) score += weights.goodRating;
  if (input.reviewsCount !== null && input.reviewsCount >= weights.minReviews)
    score += weights.manyReviews;
  if (input.isTargetCategory) score += weights.targetCategory;
  if (input.hasInstagram) score += weights.instagram;
  if (input.doNotContact) score += weights.doNotContact;
  return Math.min(100, Math.max(0, score));
}
