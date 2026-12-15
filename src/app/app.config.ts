import { provideHttpClient, withFetch } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideMaplibreWorker } from '@maplibre/ngx-maplibre-gl/config';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withFetch()),
    // MapLibre GL JS v6 charge son worker depuis un fichier séparé (copié via angular.json).
    provideMaplibreWorker('maplibre-gl-worker.mjs'),
  ],
};
