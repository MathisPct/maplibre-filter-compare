import { Component, computed, input } from '@angular/core';
import { CATEGORY_BY_ID, CategoryId } from '../../core/event.model';

/** Marqueur d'un point isolé : épingle à la couleur de sa catégorie. */
@Component({
  selector: 'app-event-pin',
  template: `
    <button type="button" class="pin" [attr.aria-label]="label()" [title]="label()">
      <svg viewBox="0 0 24 32" width="22" height="30" aria-hidden="true">
        <path
          d="M12 0C5.4 0 0 5.3 0 11.9 0 20.8 12 32 12 32s12-11.2 12-20.1C24 5.3 18.6 0 12 0z"
          [attr.fill]="color()"
        />
        <circle cx="12" cy="12" r="4.5" fill="#fff" />
      </svg>
    </button>
  `,
  styles: `
    .pin { display: block; padding: 0; border: 0; background: none; cursor: pointer; filter: drop-shadow(0 1px 2px rgb(0 0 0 / 0.35)); }
    .pin:hover { transform: translateY(-2px); }
    .pin:focus-visible { outline: 2px solid #111; outline-offset: 2px; border-radius: 4px; }
    svg { display: block; }
  `,
})
export class EventPin {
  readonly category = input.required<CategoryId>();
  readonly eventTitle = input('');

  protected readonly color = computed(() => CATEGORY_BY_ID[this.category()]?.color ?? '#64748b');
  protected readonly label = computed(() => this.eventTitle() || CATEGORY_BY_ID[this.category()]?.label);
}
