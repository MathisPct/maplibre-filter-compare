# Comparaison : filtrer des points clusterisés avec ngx-maplibre-gl

Petite app Angular 22 qui compare deux façons de filtrer une source GeoJSON clusterisée,
affichée avec `mgl-markers-for-clusters`. Les deux cartes reçoivent les mêmes données
(chargées une seule fois) et les mêmes filtres ; on bascule de l'une à l'autre en haut à droite.

| | A · `[filter]` sur la source | B · `[data]` filtré en JS |
|---|---|---|
| Fichier | `src/app/maps/source-filter-map/` | `src/app/maps/data-filter-map/` |
| Filtre | expression MapLibre (`buildFilterExpression`) | prédicat JS (`createEventPredicate`) |
| À chaque changement | ngx-maplibre-gl appelle `refresh()` : `removeSource` (et ses couches) puis `addSource` avec tout le jeu de données | `source.setData(pointsRetenus)`, la source et la couche restent |
| Clusters justes | oui (filtre appliqué avant supercluster) | oui |
| Nombre de résultats | inconnu sans refaire le filtre en JS | disponible |

Le bandeau en haut à gauche de chaque carte affiche : durée jusqu'au `idle` suivant,
nombre de fois où la source a été recréée, et (B) durée du filtrage JS et nombre de points.

## Événements dans la vue

Le panneau de droite liste les événements filtrés dont la position est dans l'emprise visible,
et les IDs qu'on enverrait à la requête de la liste. Le calcul se fait en JS dans
`EventsStore.eventsInView` : filtre JS (le même que la carte B) puis `bounds.contains(...)`
avec l'emprise publiée par la carte au chargement et à chaque `moveEnd`.
On ne passe pas par la carte (`queryRenderedFeatures` + `getClusterLeaves`) : avec des clusters,
le résultat serait approximatif aux bords et asynchrone.

## Lancer

```bash
npm install
npm start          # http://localhost:4200
```

Le fond de carte vient d'OpenFreeMap (`src/app/maps/shared/map-config.ts`) ; remplace
`style` par ton propre style si besoin.

## Déploiement (GitHub Pages)

`.github/workflows/deploy.yml` construit l'app avec `--base-href /<nom-du-dépôt>/` et la publie
sur GitHub Pages à chaque push sur `main` (ou à la main depuis l'onglet *Actions*).
Prérequis, une seule fois : *Settings → Pages → Source* = **GitHub Actions**.

## Données

`public/data/events.geojson` (3000 points) est généré par :

```bash
node scripts/generate-events.mjs 3000
```

Propriétés de chaque point : `title`, `description`, `start` / `end` (`AAAA-MM-JJ`, comparables
comme chaînes, en JS comme en expression), `category`, et `fullTextSearch` = titre + description
normalisés (minuscules, sans accents). La saisie de recherche passe par la même normalisation
(`src/app/core/normalize.ts`) puis est cherchée comme sous-chaîne.

## Organisation

```
src/app/
  core/
    event.model.ts        types, catégories
    normalize.ts          normalisation du texte
    event-filters.ts      état des filtres + les 2 implémentations (JS et expression)
    events.store.ts       données (httpResource), filtres, approche choisie
  filters-panel/          panneau de filtres pliable
  events-in-view/         liste des événements filtrés visibles + IDs
  maps/
    shared/               classe de base (popup, zoom cluster, mesures), marqueurs, styles
    source-filter-map/    approche A
    data-filter-map/      approche B
```

MapLibre GL JS v6 charge son worker depuis un fichier séparé : il est copié par `angular.json`
(`assets`) et déclaré avec `provideMaplibreWorker('maplibre-gl-worker.mjs')` dans `app.config.ts`.
