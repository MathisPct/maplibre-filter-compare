import { Directive, Signal, computed, effect, inject, input, signal, untracked } from '@angular/core';
import type { GeoJSONSource, Map as MaplibreMap, MapGeoJSONFeature, Offset, Source } from 'maplibre-gl';
import { EventFilters, buildFilterExpression } from '../../core/event-filters';
import { EventsStore } from '../../core/events.store';
import { CATEGORY_BY_ID, EVENTS_SOURCE_ID, EventCollection, EventProperties } from '../../core/event.model';
import { compileFilter } from './filter-matcher';
import { MAP_CONFIG } from './map-config';
import { visibleIdsFromMap } from './visible-ids';

export interface SelectedEvent {
  lngLat: [number, number];
  properties: EventProperties;
}

/**
 * Tout ce qui est commun aux deux cartes : interactions (popup, zoom sur cluster)
 * et mesures affichées dans le bandeau. Chaque sous-classe ne diffère que par la
 * façon dont elle lie `mgl-geojson-source` (voir leurs templates).
 */
@Directive()
export abstract class BaseEventsMap {
  readonly events = input.required<EventCollection>();
  readonly filters = input.required<EventFilters>();

  private readonly store = inject(EventsStore);
  protected readonly config = MAP_CONFIG;
  /** Couche invisible dédiée à la lecture des IDs visibles (la nôtre, pas celle de mgl-markers-for-clusters). */
  protected readonly probeLayerId = 'events-visible-ids-probe';
  protected readonly probePaint = { 'circle-radius': 0, 'circle-opacity': 0 };
  protected readonly sourceId = EVENTS_SOURCE_ID;
  protected readonly categoryById = CATEGORY_BY_ID;
  /** Décalage de la popup selon le côté où MapLibre la place, pour ne pas couvrir l'épingle (30 px). */
  protected readonly popupOffset: Offset = {
    top: [0, 4],
    'top-left': [0, 4],
    'top-right': [0, 4],
    bottom: [0, -32],
    'bottom-left': [0, -32],
    'bottom-right': [0, -32],
    left: [12, -16],
    right: [-12, -16],
    center: [0, -16],
  };

  /** Expression MapLibre des filtres : passée à la source par la carte A, utilisée par les deux cartes pour la popup. */
  protected readonly filterExpression = computed(() => buildFilterExpression(this.filters()));

  protected readonly selected = signal<SelectedEvent | null>(null);

  /** Durée entre le dernier changement d'entrée et le `idle` suivant de la carte. */
  protected readonly lastUpdateMs = signal<number | null>(null);
  /** Nombre de fois où l'instance de la source a changé (suppression puis recréation). */
  protected readonly sourceRecreations = signal(0);

  /** Nombre de points après filtrage, si la carte le connaît sans calcul supplémentaire. */
  abstract readonly visibleCount: Signal<number | null>;

  private map?: MaplibreMap;
  private pendingSince: number | null = null;
  private knownSource?: Source;
  private idsRun = 0;

  constructor() {
    // Nouvelles données : le point sélectionné peut ne plus exister.
    effect(() => {
      this.events();
      untracked(() => {
        this.pendingSince = performance.now();
        this.selected.set(null);
      });
    });

    // Nouveaux filtres : la popup ne reste ouverte que si son événement passe encore le filtre.
    effect(() => {
      const filter = this.filterExpression();
      untracked(() => {
        this.pendingSince = performance.now();
        const sel = this.selected();
        if (!sel) return;
        // Pas de carte : rien de sélectionné en principe ; dans le doute, on ferme.
        const keep = this.map ? compileFilter(this.map, filter)(sel.properties) : false;
        if (!keep) this.selected.set(null);
      });
    });

    // Clic dans la liste : centre la carte sur l'événement, assez près pour sortir des clusters.
    effect(() => {
      const feature = this.store.focus();
      const map = this.map;
      if (!feature || !map) return;
      const lngLat = feature.geometry.coordinates as [number, number];
      map.easeTo({ center: lngLat, zoom: Math.max(map.getZoom(), this.config.clusterMaxZoom + 1) });
      untracked(() => {
        this.selected.set({ lngLat, properties: feature.properties });
        this.store.focus.set(null);
      });
    });
  }

  protected onMapLoad(map: MaplibreMap): void {
    this.map = map;
    this.publishBounds();
  }

  /** Branché sur (moveEnd) : pan, zoom, rotation, et aussi les easeTo du zoom sur cluster. */
  protected publishBounds(): void {
    if (this.map) this.store.viewBounds.set(this.map.getBounds());
  }

  protected onIdle(): void {
    const map = this.map;
    if (!map) return;
    const source = map.getSource(this.sourceId);
    if (!source || !map.isSourceLoaded(this.sourceId)) return;

    if (this.knownSource && source !== this.knownSource) {
      this.sourceRecreations.update((n) => n + 1);
    }
    this.knownSource = source;

    if (this.pendingSince !== null) {
      this.lastUpdateMs.set(Math.round(performance.now() - this.pendingSince));
      this.pendingSince = null;
    }

    void this.collectVisibleIds(map);
  }

  /** `idle` = tuiles et clusters à jour pour la vue courante : on peut lire la carte. */
  private async collectVisibleIds(map: MaplibreMap): Promise<void> {
    const run = ++this.idsRun;
    const t0 = performance.now();
    const ids = await visibleIdsFromMap(map, {
      layerId: this.probeLayerId,
      sourceId: this.sourceId,
      idProperty: 'id',
      // Sans marge, des points visibles regroupés dans un cluster centré hors écran sont perdus.
      marginPx: 2 * this.config.clusterRadius,
    });
    if (run !== this.idsRun) return; // un idle plus récent a pris le relais
    this.store.mapIds.set({ ids, ms: performance.now() - t0 });
  }

  protected selectPoint(feature: MapGeoJSONFeature): void {
    if (feature.geometry.type !== 'Point') return;
    this.selected.set({
      lngLat: feature.geometry.coordinates as [number, number],
      properties: feature.properties as EventProperties,
    });
  }

  protected async zoomToCluster(feature: MapGeoJSONFeature): Promise<void> {
    const map = this.map;
    if (!map || feature.geometry.type !== 'Point') return;
    const source = map.getSource<GeoJSONSource>(this.sourceId);
    if (!source) return;
    const zoom = await source.getClusterExpansionZoom(feature.properties['cluster_id']);
    map.easeTo({ center: feature.geometry.coordinates as [number, number], zoom });
  }

  protected formatDate(iso: string): string {
    return new Date(`${iso}T00:00:00`).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }
}
