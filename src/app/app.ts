import { Component, inject } from '@angular/core';
import { Approach, EventsStore } from './core/events.store';
import { EventsInView } from './events-in-view/events-in-view';
import { FiltersPanel } from './filters-panel/filters-panel';
import { DataFilterMap } from './maps/data-filter-map/data-filter-map';
import { SourceFilterMap } from './maps/source-filter-map/source-filter-map';

@Component({
  selector: 'app-root',
  imports: [FiltersPanel, SourceFilterMap, DataFilterMap, EventsInView],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly store = inject(EventsStore);

  protected readonly approaches: { id: Approach; label: string; hint: string }[] = [
    { id: 'source-filter', label: 'A · filter sur la source', hint: 'expression MapLibre, source recréée' },
    { id: 'data-filter', label: 'B · setData filtré en JS', hint: 'prédicat JS, source conservée' },
  ];
}
