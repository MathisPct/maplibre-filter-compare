import { httpResource } from '@angular/common/http';
import { Injectable, computed, signal } from '@angular/core';
import { EventFilters, DEFAULT_FILTERS, activeFilterCount } from './event-filters';
import { EMPTY_COLLECTION, EventCollection } from './event.model';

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

  updateFilters(patch: Partial<EventFilters>): void {
    this.filters.update((f) => ({ ...f, ...patch }));
  }

  resetFilters(): void {
    this.filters.set(DEFAULT_FILTERS);
  }
}
