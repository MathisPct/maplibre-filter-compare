import { Component, DestroyRef, inject, linkedSignal, signal } from '@angular/core';
import { CATEGORIES, CategoryId } from '../core/event.model';
import { EventsStore } from '../core/events.store';

const TEXT_DEBOUNCE_MS = 250;

@Component({
  selector: 'app-filters-panel',
  templateUrl: './filters-panel.html',
  styleUrl: './filters-panel.css',
})
export class FiltersPanel {
  protected readonly store = inject(EventsStore);
  protected readonly categories = CATEGORIES;
  protected readonly open = signal(true);

  /** Valeur affichée dans le champ, mise à jour à chaque frappe ; le store, lui, est « debouncé ». */
  protected readonly textDraft = linkedSignal(() => this.store.filters().text);
  private textTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.textTimer));
  }

  protected onTextInput(value: string): void {
    this.textDraft.set(value);
    clearTimeout(this.textTimer);
    this.textTimer = setTimeout(() => this.store.updateFilters({ text: value }), TEXT_DEBOUNCE_MS);
  }

  protected onDateChange(key: 'from' | 'to', value: string): void {
    this.store.updateFilters({ [key]: value || null });
  }

  protected isChecked(id: CategoryId): boolean {
    return this.store.filters().categories.includes(id);
  }

  protected toggleCategory(id: CategoryId, checked: boolean): void {
    const current = this.store.filters().categories;
    const next = checked ? [...current, id] : current.filter((c) => c !== id);
    // Garde l'ordre de référence pour que deux états équivalents produisent le même filtre.
    this.store.updateFilters({
      categories: CATEGORIES.map((c) => c.id).filter((c) => next.includes(c)),
    });
  }

  protected setAllCategories(all: boolean): void {
    this.store.updateFilters({ categories: all ? CATEGORIES.map((c) => c.id) : [] });
  }

  protected reset(): void {
    clearTimeout(this.textTimer);
    this.store.resetFilters();
  }
}
