import type { Feature, FeatureFilter, FilterSpecification, Map as MaplibreMap } from 'maplibre-gl';

/** Source et couche invisibles qui ne servent qu'à faire compiler le filtre par MapLibre. */
const PROBE_ID = 'filter-matcher-probe';

/** Prédicat sur les propriétés d'un point (un objet plat, comme `feature.properties`). */
export type PropertiesMatcher = (properties: object) => boolean;

/**
 * Compile `filter` avec le moteur d'expressions déjà embarqué par maplibre-gl, et renvoie un
 * prédicat à appliquer en JS aux propriétés d'un point.
 *
 * maplibre-gl n'exporte pas `featureFilter`, mais chaque couche garde le résultat de
 * `featureFilter(layer.filter)` dans `_featureFilter` (typé dans maplibre-gl.d.ts). On pose donc
 * le filtre sur une couche invisible, branchée sur une source vide, et on réutilise ce résultat :
 * pas de seconde copie de @maplibre/maplibre-gl-style-spec dans le bundle, et exactement le
 * moteur (et la version) qui filtre la carte.
 *
 * Évalué comme le `filter` d'une source GeoJSON dans le worker : zoom 0, propriétés du point.
 * Les expressions qui dépendent de la géométrie (`geometry-type`, `within`, `distance`) ne sont
 * pas gérées. À appeler une fois le style chargé.
 */
export function compileFilter(
  map: MaplibreMap,
  filter: FilterSpecification | undefined,
): PropertiesMatcher {
  if (!filter) return () => true;

  if (!map.getSource(PROBE_ID)) {
    map.addSource(PROBE_ID, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  }
  // Couche recréée à chaque fois : si le filtre est invalide, addLayer le signale et ne crée rien,
  // au lieu de garder en silence le filtre précédent comme le ferait setFilter.
  if (map.getLayer(PROBE_ID)) map.removeLayer(PROBE_ID);
  map.addLayer({
    id: PROBE_ID,
    type: 'circle',
    source: PROBE_ID,
    filter,
    layout: { visibility: 'none' },
  });

  const compiled: FeatureFilter | undefined = map.getLayer(PROBE_ID)?._featureFilter;
  if (!compiled) throw new Error(`Filtre MapLibre invalide : ${JSON.stringify(filter)}`);

  return (properties) =>
    compiled.filter({ zoom: 0 }, { type: 1, properties: properties as Feature['properties'] });
}
