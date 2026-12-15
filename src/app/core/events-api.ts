import { Injectable, inject } from '@angular/core';
import { EventFeature } from './event.model';
import { EventsStore } from './events.store';

const FAKE_LATENCY_MS = 200;

/**
 * Faux back : « GET /events?ids=… » qui renvoie le détail des événements demandés.
 * Dans ton app, c'est ici qu'on ferait la vraie requête HTTP.
 */
@Injectable({ providedIn: 'root' })
export class EventsApi {
  private readonly store = inject(EventsStore);

  async getByIds(ids: readonly number[], abortSignal: AbortSignal): Promise<EventFeature[]> {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, FAKE_LATENCY_MS);
      abortSignal.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(abortSignal.reason);
      });
    });
    const wanted = new Set(ids);
    return this.store
      .events()
      .features.filter((f) => wanted.has(f.properties.id))
      .sort((a, b) => a.properties.start.localeCompare(b.properties.start));
  }
}
