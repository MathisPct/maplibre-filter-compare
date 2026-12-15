import { httpResource } from '@angular/common/http';
import { Injectable, computed, signal } from '@angular/core';
import type { LngLatBounds } from 'maplibre-gl';
import { EventFilters, DEFAULT_FILTERS, activeFilterCount, createEventPredicate } from './event-filters';
import { EMPTY_COLLECTION, EventCollection, EventFeature } from './event.model';

export type Approach = 'source-filter' | 'data-filter';

/**
 * État partagé : les données, chargées une seule fois, les filtres et l'approche choisie.
 * Les deux cartes reçoivent les mêmes entrées ; seule la façon de filtrer change.
 */
@Injectable({ providedIn: 'root' })
export class EventsStore {
  private readonly resource = httpResource<EventCollection>(() => 'data/events.geojson');

  readonly events = computed(() => this.resource.value() ?? EMPTY_COLLECTION);
  readonly loading = this.resource.isLoading;
  readonly error = this.resource.error;
  readonly total = computed(() => this.events().features.length);

  readonly filters = signal<EventFilters>(DEFAULT_FILTERS);
  readonly activeFilterCount = computed(() => activeFilterCount(this.filters()));

  readonly approach = signal<Approach>('data-filter');

  /**
   * Événements retenus par les filtres, calculés en JS. Utilisés par la carte B (setData)
   * et par la liste « dans la vue » quelle que soit la carte affichée.
   */
  readonly filtered = computed(() => {
    const t0 = performance.now();
    const matches = createEventPredicate(this.filters());
    const collection: EventCollection = {
      type: 'FeatureCollection',
      features: this.events().features.filter((f) => matches(f.properties)),
    };
    return { collection, ms: performance.now() - t0 };
  });

  /**
   * IDs des points visibles, lus dans la carte (voir visibleIdsFromMap) à chaque `idle`.
   * Ne change que si la liste d'IDs change, pour ne pas relancer la requête de la liste.
   */
  readonly mapIds = signal<{ ids: number[]; ms: number } | null>(null, {
    equal: (a, b) => sameIds(a?.ids, b?.ids),
  });

  // --- Contrôle : le même résultat calculé sans la carte (données JS + emprise). ---

  /** Emprise visible de la carte, mise à jour au chargement et à chaque fin de déplacement. */
  readonly viewBounds = signal<LngLatBounds | null>(null);

  /** Événements filtrés dont la position est dans l'emprise visible, triés par date de début. */
  readonly eventsInView = computed<EventFeature[]>(() => {
    const bounds = this.viewBounds();
    if (!bounds) return [];
    return this.filtered()
      .collection.features.filter((f) => bounds.contains(f.geometry.coordinates as [number, number]))
      .sort((a, b) => a.properties.start.localeCompare(b.properties.start));
  });

  /** Événement choisi dans la liste : la carte se centre dessus et ouvre sa popup. */
  readonly focus = signal<EventFeature | null>(null);

  /** Les mêmes IDs que mapIds, mais calculés en JS ; sert à vérifier la lecture depuis la carte. */
  readonly idsInView = computed(() => this.eventsInView().map((f) => f.properties.id).sort((a, b) => a - b));

  updateFilters(patch: Partial<EventFilters>): void {
    this.filters.update((f) => ({ ...f, ...patch }));
  }

  resetFilters(): void {
    this.filters.set(DEFAULT_FILTERS);
  }
}

function sameIds(a: readonly number[] | undefined, b: readonly number[] | undefined): boolean {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  return a.every((id, i) => id === b[i]);
}
