import { Component, computed, signal } from '@angular/core';
import {
  ControlComponent,
  GeoJSONSourceComponent,
  LayerComponent,
  MapComponent,
  MarkersForClustersComponent,
  ClusterPointDirective,
  NavigationControlDirective,
  PointDirective,
  PopupComponent,
} from '@maplibre/ngx-maplibre-gl';
import { buildFilterExpression } from '../../core/event-filters';
import { BaseEventsMap } from '../shared/base-events-map';
import { ClusterBubble } from '../shared/cluster-bubble';
import { EventPin } from '../shared/event-pin';

/**
 * Approche A : toutes les données vont dans la source, le filtre est une expression
 * MapLibre passée à l'option `filter` de la source (appliquée avant le clustering).
 */
@Component({
  selector: 'app-source-filter-map',
  imports: [
    MapComponent,
    ControlComponent,
    NavigationControlDirective,
    GeoJSONSourceComponent,
    LayerComponent,
    MarkersForClustersComponent,
    PointDirective,
    ClusterPointDirective,
    PopupComponent,
    EventPin,
    ClusterBubble,
  ],
  templateUrl: './source-filter-map.html',
  styleUrl: '../shared/events-map.css',
})
export class SourceFilterMap extends BaseEventsMap {
  protected readonly filterExpression = computed(() => buildFilterExpression(this.filters()));

  /** La carte ne connaît pas le nombre de points retenus : il faudrait refaire le filtre en JS. */
  readonly visibleCount = signal<number | null>(null).asReadonly();
}
