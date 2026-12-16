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

Le panneau de droite part de **ce que la carte affiche** :

1. À chaque `idle` de la carte, `visibleIdsFromMap` (`src/app/maps/shared/visible-ids.ts`) lit
   les IDs visibles : `queryRenderedFeatures` sur une couche invisible dédiée, élargi de
   2 × `clusterRadius` px autour de l'écran, puis `getClusterLeaves` pour chaque cluster, et on ne
   garde que les points dont la position est dans `map.getBounds()`.
2. Ces IDs partent vers un faux back (`EventsApi.getByIds`, 200 ms de latence) qui renvoie le
   détail de chaque événement. Au-delà de 200 IDs, la liste invite à zoomer.
3. Contrôle : les mêmes IDs sont aussi calculés en JS (filtre + emprise, `EventsStore.idsInView`)
   et le panneau affiche si les deux concordent.

La marge et le filtrage par l'emprise sont nécessaires : sans marge, des points visibles regroupés
dans un cluster centré hors écran manquent ; sans le filtrage, un cluster au bord apporte des
points hors écran.

## Correctif temporaire de `mgl-markers-for-clusters`

La 22.3.3 de ngx-maplibre-gl recalcule les marqueurs HTML sur `data` et `moveend`, avant que la
frame suivante soit dessinée : après un `easeTo` (clic sur un cluster), les marqueurs restent
périmés. Le correctif de [maplibre/ngx-maplibre-gl#375](https://github.com/maplibre/ngx-maplibre-gl/pull/375)
(attendre le `render` suivant) est appliqué par `patch-package` au `postinstall`
(`patches/@maplibre+ngx-maplibre-gl+22.3.3.patch`).

Mesuré image par image (marqueurs HTML vs `queryRenderedFeatures`), 3 essais par scénario :

| | sans correctif | avec correctif |
|---|---|---|
| Marqueurs périmés après clic cluster, carte au repos (A et B) | 3/3 | 0/3 |
| Frames sans aucun marqueur après un changement de filtre, A | 1 sur 6 changements | 2 sur 6 changements |
| Frames sans aucun marqueur après un changement de filtre, B | 0 | 0 |

Le clignotement de A ne vient pas de ce bug mais de la suppression puis recréation de la source et
de sa couche à chaque changement de filtre.

À retirer dès qu'une version publiée contient le correctif : supprimer `patches/`, le script
`postinstall` et `patch-package`, puis mettre à jour `@maplibre/ngx-maplibre-gl`.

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
