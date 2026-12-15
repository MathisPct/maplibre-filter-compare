import { Component, computed, inject } from '@angular/core';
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
import { EventsStore } from '../../core/events.store';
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
    LayerComponent,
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
  /** Le filtrage JS vit dans le store : la liste « dans la vue » en a besoin aussi. */
  protected readonly filtered = inject(EventsStore).filtered;

  protected readonly filterMs = computed(() => this.filtered().ms.toFixed(1));
  readonly visibleCount = computed(() => this.filtered().collection.features.length);
}
