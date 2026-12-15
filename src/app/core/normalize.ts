/**
 * Normalisation utilisée pour `fullTextSearch` et pour la saisie de recherche :
 * minuscules, sans accents, espaces compactés.
 * Doit rester identique à celle de scripts/generate-events.mjs (ou du back).
 */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}
