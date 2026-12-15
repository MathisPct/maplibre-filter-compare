import type { ExpressionSpecification, FilterSpecification } from 'maplibre-gl';
import { CATEGORIES, CategoryId, EventProperties } from './event.model';
import { normalizeText } from './normalize';

export interface EventFilters {
  /** Saisie brute de l'utilisateur ; normalisée au moment de filtrer. */
  text: string;
  /** AAAA-MM-JJ ou null. */
  from: string | null;
  /** AAAA-MM-JJ ou null. */
  to: string | null;
  /** Catégories cochées. Toutes cochées = pas de filtre ; aucune = aucun point. */
  categories: CategoryId[];
}

export const DEFAULT_FILTERS: EventFilters = {
  text: '',
  from: null,
  to: null,
  categories: CATEGORIES.map((c) => c.id),
};

export function activeFilterCount(f: EventFilters): number {
  return (
    (normalizeText(f.text) ? 1 : 0) +
    (f.from || f.to ? 1 : 0) +
    (f.categories.length < CATEGORIES.length ? 1 : 0)
  );
}

// ---------------------------------------------------------------------------
// Approche B : prédicat JS, appliqué avant `setData`.
// ---------------------------------------------------------------------------

export function createEventPredicate(f: EventFilters): (p: EventProperties) => boolean {
  const query = normalizeText(f.text);
  const allCategories = f.categories.length === CATEGORIES.length;
  const categories = new Set<string>(f.categories);

  return (p) =>
    (!query || p.fullTextSearch.includes(query)) &&
    // Chevauchement de périodes : l'événement commence avant la fin de la plage
    // et se termine après son début.
    (!f.to || p.start <= f.to) &&
    (!f.from || p.end >= f.from) &&
    (allCategories || categories.has(p.category));
}

// ---------------------------------------------------------------------------
// Approche A : la même logique en expression MapLibre, passée au `filter` de la source.
// Toute modification ici doit être reportée dans createEventPredicate, et inversement.
// ---------------------------------------------------------------------------

export function buildFilterExpression(f: EventFilters): FilterSpecification | undefined {
  const clauses: ExpressionSpecification[] = [];

  const query = normalizeText(f.text);
  if (query) {
    // `in` sur une chaîne = recherche de sous-chaîne.
    clauses.push(['in', query, ['get', 'fullTextSearch']]);
  }
  if (f.to) {
    clauses.push(['<=', ['get', 'start'], f.to]);
  }
  if (f.from) {
    clauses.push(['>=', ['get', 'end'], f.from]);
  }
  if (f.categories.length < CATEGORIES.length) {
    clauses.push(['in', ['get', 'category'], ['literal', f.categories]]);
  }

  if (clauses.length === 0) return undefined;
  return clauses.length === 1 ? clauses[0] : ['all', ...clauses];
}
