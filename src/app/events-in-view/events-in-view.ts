import { Component, computed, inject, resource } from '@angular/core';
import { EventsApi } from '../core/events-api';
import { CATEGORY_BY_ID, EventFeature } from '../core/event.model';
import { EventsStore } from '../core/events.store';

/** Au-delà, on ne demande pas les détails au back : on invite à zoomer. */
const MAX_IDS_FOR_DETAILS = 200;
/** Nombre max. d'IDs affichés dans l'aperçu de la requête. */
const MAX_IDS_PREVIEW = 60;

/**
 * Liste « dans la vue » :
 * 1. IDs des points visibles, lus dans la carte (store.mapIds, voir visibleIdsFromMap) ;
 * 2. requête au back avec ces IDs pour obtenir le détail de chaque élément ;
 * 3. contrôle : comparaison avec les mêmes IDs calculés en JS, sans la carte.
 */
@Component({
  selector: 'app-events-in-view',
  templateUrl: './events-in-view.html',
  styleUrl: './events-in-view.css',
})
export class EventsInView {
  protected readonly store = inject(EventsStore);
  private readonly api = inject(EventsApi);
  protected readonly categoryById = CATEGORY_BY_ID;
  protected readonly maxIds = MAX_IDS_FOR_DETAILS;

  protected readonly ids = computed(() => this.store.mapIds()?.ids ?? []);
  protected readonly tooMany = computed(() => this.ids().length > MAX_IDS_FOR_DETAILS);

  /** Requête au back, relancée (et la précédente annulée) quand la liste d'IDs change. */
  protected readonly details = resource({
    params: () => (this.tooMany() || this.ids().length === 0 ? undefined : this.ids()),
    loader: ({ params, abortSignal }) => this.api.getByIds(params, abortSignal),
  });

  protected readonly idsPreview = computed(() => {
    const ids = this.ids();
    const head = ids.slice(0, MAX_IDS_PREVIEW).join(', ');
    return ids.length > MAX_IDS_PREVIEW ? `[${head}, … +${ids.length - MAX_IDS_PREVIEW}]` : `[${head}]`;
  });

  /** Écart entre les IDs lus dans la carte et ceux calculés en JS (doit être nul). */
  protected readonly check = computed(() => {
    const fromMap = new Set(this.ids());
    const fromJs = new Set(this.store.idsInView());
    const missing = [...fromJs].filter((id) => !fromMap.has(id));
    const extra = [...fromMap].filter((id) => !fromJs.has(id));
    return { ok: missing.length === 0 && extra.length === 0, missing, extra };
  });

  protected focus(feature: EventFeature): void {
    this.store.focus.set(feature);
  }

  protected formatDate(iso: string): string {
    return new Date(`${iso}T00:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  }
}
