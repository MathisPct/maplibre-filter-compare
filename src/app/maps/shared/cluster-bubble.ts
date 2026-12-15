import { Component, computed, input } from '@angular/core';

/** Marqueur d'un cluster : bulle dont la taille suit le nombre de points. */
@Component({
  selector: 'app-cluster-bubble',
  template: `
    <button
      type="button"
      class="bubble"
      [style.--size.px]="size()"
      [attr.aria-label]="count() + ' événements, zoomer'"
    >
      {{ abbreviated() }}
    </button>
  `,
  styles: `
    .bubble {
      display: grid; place-items: center;
      width: var(--size); height: var(--size);
      border-radius: 50%;
      border: 3px solid rgb(255 255 255 / 0.9);
      background: #1e3a8a;
      color: #fff; font: 600 12px/1 system-ui, sans-serif;
      box-shadow: 0 0 0 4px rgb(30 58 138 / 0.25), 0 1px 3px rgb(0 0 0 / 0.3);
      cursor: pointer;
    }
    .bubble:hover { background: #1d4ed8; }
    .bubble:focus-visible { outline: 2px solid #111; outline-offset: 3px; }
  `,
})
export class ClusterBubble {
  readonly count = input.required<number>();

  protected readonly size = computed(() => Math.round(26 + Math.min(26, Math.log10(this.count()) * 11)));
  protected readonly abbreviated = computed(() => {
    const n = this.count();
    return n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : String(n);
  });
}
