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

## Popup de l'événement sélectionné après un changement de filtre

La popup ne doit rester ouverte que si son événement passe encore les filtres. Le filtre de la
carte A n'existe qu'en expression MapLibre (`buildFilterExpression`) : il faut donc l'évaluer en
JS sur les propriétés de l'événement, ce que fait `featureFilter` de
`@maplibre/maplibre-gl-style-spec`. Mais `maplibre-gl` ne l'exporte pas : `maplibre-gl.mjs` est un
fichier unique qui embarque sa propre copie du style-spec et n'en réexporte que les types.
Importer le paquet style-spec ajoute donc une seconde copie du moteur d'expressions.

Pistes mesurées (`ng build` de production ; `main.js` d'origine : 1 380 145 o, 386 606 o gzip ;
les écarts comprennent le code de la popup) :

| Piste | Bundle initial | Chargé à la demande | Moteur | Remarques |
|---|---|---|---|---|
| `import { featureFilter } from '@maplibre/maplibre-gl-style-spec'` | +79,6 Ko (+24,3 Ko gzip) | – | 2ᵉ copie, version à aligner | API publique ; dépendance directe à ajouter |
| `import('@maplibre/maplibre-gl-style-spec')` | 0 | 165 Ko (41,9 Ko gzip) | 2ᵉ copie | pas de tree-shaking : tout le paquet part |
| `import('./reexport')`, un module local qui ne réexporte que `featureFilter` | 0 | 78 Ko (23,7 Ko gzip) | 2ᵉ copie | asynchrone : la popup se ferme après le chargement |
| **`_featureFilter` d'une couche invisible** (retenue) | +0,6 Ko (+0,3 Ko gzip) | – | celui de la carte | champ interne, mais typé dans `maplibre-gl.d.ts` |
| Évaluateur maison (`all`, `in`, `get`, `<=`…) | +1,0 Ko (+0,4 Ko gzip) | – | réécrit | à tenir à jour avec `buildFilterExpression` |
| Prédicat JS (`createEventPredicate`) | 0, déjà là pour B | – | réécrit | 2ᵉ implémentation de la même logique |
| ID sélectionné parmi les IDs lus dans la carte (`store.mapIds`) | ≈ 0 | – | résultat affiché | non mesuré ; asynchrone (au `idle`), limité à l'emprise visible |

Retenue : `compileFilter` (`src/app/maps/shared/filter-matcher.ts`). Chaque couche MapLibre garde
`featureFilter(layer.filter)` dans `_featureFilter`. On pose l'expression sur une couche invisible
branchée sur une source vide, puis on appelle `_featureFilter.filter({ zoom: 0 }, { type: 1, properties })`,
comme le worker le fait pour le `filter` d'une source GeoJSON. Résultat : aucune seconde copie du
moteur et, de fait, le même moteur et la même version que la carte. Le préfixe `_` signale un
détail interne : s'il est renommé, la compilation casse, il n'y a pas d'erreur silencieuse. Si on
refuse ce risque, la solution de repli est l'`import()` du module local de réexport. Limites : les
expressions qui dépendent de la géométrie (`geometry-type`, `within`, `distance`) ne sont pas gérées.

Vérifications :

- **Parité.** Dans Chromium, 302 combinaisons de filtres × 3000 événements, soit 906 000 évaluations :
  0 écart avec `featureFilter` du style-spec, 0 écart avec `createEventPredicate`. Compilation
  ≈ 0,13 ms.
- **Comportement.** Testé sur A et B, une popup ouverte : elle reste ouverte si on décoche une autre
  catégorie ou si le texte correspond encore, et se ferme si on décoche sa catégorie ou si le texte
  ne correspond plus. Avant, elle se fermait à chaque changement de filtre.

## Synchronisation de `mgl-markers-for-clusters`

Jusqu'à la 22.3.3, ngx-maplibre-gl recalculait les marqueurs HTML sur `data` et `moveend`, avant
que la frame suivante soit dessinée : après un `easeTo` (clic sur un cluster), les marqueurs
restaient périmés. Corrigé par [maplibre/ngx-maplibre-gl#375](https://github.com/maplibre/ngx-maplibre-gl/pull/375),
publié en **22.3.4**, version minimale utilisée ici.

Mesuré image par image (marqueurs HTML vs `queryRenderedFeatures`), 3 essais par scénario :

| | 22.3.3 | 22.3.4 |
|---|---|---|
| Marqueurs périmés après clic cluster, carte au repos (A et B) | 3/3 | 0/3 |
| Frames sans aucun marqueur après un changement de filtre, A | 1 sur 6 changements | 1 sur 6 changements |
| Frames sans aucun marqueur après un changement de filtre, B | 0 | 0 |

Le clignotement de A ne vient pas de ce bug mais de la suppression puis recréation de la source et
de sa couche à chaque changement de filtre.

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
    shared/               classe de base (popup, zoom cluster, mesures), marqueurs, styles,
                          filter-matcher.ts (expression évaluée en JS avec le moteur de la carte)
    source-filter-map/    approche A
    data-filter-map/      approche B
```

MapLibre GL JS v6 charge son worker depuis un fichier séparé : il est copié par `angular.json`
(`assets`) et déclaré avec `provideMaplibreWorker('maplibre-gl-worker.mjs')` dans `app.config.ts`.
