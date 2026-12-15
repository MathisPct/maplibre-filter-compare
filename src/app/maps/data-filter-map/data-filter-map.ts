import { Component, computed } from '@angular/core';
import {
  ControlComponent,
  GeoJSONSourceComponent,
  MapComponent,
  MarkersForClustersComponent,
  ClusterPointDirective,
  NavigationControlDirective,
  PointDirective,
  PopupComponent,
} from '@maplibre/ngx-maplibre-gl';
import { createEventPredicate } from '../../core/event-filters';
import { EventCollection } from '../../core/event.model';
import { BaseEventsMap } from '../shared/base-events-map';
import { ClusterBubble } from '../shared/cluster-bubble';
import { EventPin } from '../shared/event-pin';

/**
 * Approche B : le filtre est une fonction JS ; la source ne reçoit que les points
 * retenus (setData), ce qui garde aussi les clusters justes.
 */
@Component({
  selector: 'app-data-filter-map',
  imports: [
    MapComponent,
    ControlComponent,
    NavigationControlDirective,
    GeoJSONSourceComponent,
    MarkersForClustersComponent,
    PointDirective,
    ClusterPointDirective,
    PopupComponent,
    EventPin,
    ClusterBubble,
  ],
  templateUrl: './data-filter-map.html',
  styleUrl: '../shared/events-map.css',
})
export class DataFilterMap extends BaseEventsMap {
  protected readonly filtered = computed(() => {
    const t0 = performance.now();
    const matches = createEventPredicate(this.filters());
    const collection: EventCollection = {
      type: 'FeatureCollection',
      features: this.events().features.filter((f) => matches(f.properties)),
    };
    return { collection, ms: performance.now() - t0 };
  });

  protected readonly filterMs = computed(() => this.filtered().ms.toFixed(1));
  readonly visibleCount = computed(() => this.filtered().collection.features.length);
}
