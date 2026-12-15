import { Component, computed, inject } from '@angular/core';
import { CATEGORY_BY_ID, EventFeature } from '../core/event.model';
import { EventsStore } from '../core/events.store';

/** Nombre max. d'éléments rendus dans le DOM ; au-delà on affiche « + N autres ». */
const MAX_ITEMS = 100;
/** Nombre max. d'IDs affichés dans l'aperçu de la requête. */
const MAX_IDS_PREVIEW = 60;

/**
 * Liste des événements filtrés visibles dans l'emprise de la carte.
 * Les IDs sont ceux qu'on enverrait à la requête de la liste.
 */
@Component({
  selector: 'app-events-in-view',
  templateUrl: './events-in-view.html',
  styleUrl: './events-in-view.css',
})
export class EventsInView {
  protected readonly store = inject(EventsStore);
  protected readonly categoryById = CATEGORY_BY_ID;

  protected readonly shown = computed(() => this.store.eventsInView().slice(0, MAX_ITEMS));
  protected readonly hiddenCount = computed(() => Math.max(0, this.store.eventsInView().length - MAX_ITEMS));

  protected readonly idsPreview = computed(() => {
    const ids = this.store.idsInView();
    const head = ids.slice(0, MAX_IDS_PREVIEW).join(', ');
    return ids.length > MAX_IDS_PREVIEW ? `[${head}, … +${ids.length - MAX_IDS_PREVIEW}]` : `[${head}]`;
  });

  protected focus(feature: EventFeature): void {
    this.store.focus.set(feature);
  }

  protected formatDate(iso: string): string {
    return new Date(`${iso}T00:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  }
}
