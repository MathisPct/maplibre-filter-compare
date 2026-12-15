import type { Feature, FeatureCollection, Point } from 'geojson';

export const CATEGORIES = [
  { id: 'concert', label: 'Concert', color: '#7c3aed' },
  { id: 'exposition', label: 'Exposition', color: '#0891b2' },
  { id: 'sport', label: 'Sport', color: '#16a34a' },
  { id: 'marche', label: 'Marché', color: '#d97706' },
  { id: 'conference', label: 'Conférence', color: '#2563eb' },
  { id: 'festival', label: 'Festival', color: '#db2777' },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]['id'];

export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<
  CategoryId,
  (typeof CATEGORIES)[number]
>;

export interface EventProperties {
  id: number;
  title: string;
  description: string;
  /** AAAA-MM-JJ : comparable comme chaîne, en JS comme dans une expression MapLibre. */
  start: string;
  /** AAAA-MM-JJ, inclus. */
  end: string;
  category: CategoryId;
  /** Titre + description, normalisés (voir normalizeText). Calculé en amont. */
  fullTextSearch: string;
}

export type EventFeature = Feature<Point, EventProperties>;
export type EventCollection = FeatureCollection<Point, EventProperties>;

export const EMPTY_COLLECTION: EventCollection = { type: 'FeatureCollection', features: [] };

/** Identifiant de la source GeoJSON, partagé par les deux cartes. */
export const EVENTS_SOURCE_ID = 'events';
