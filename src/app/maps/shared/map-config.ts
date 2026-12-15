import type { LngLatLike, StyleSpecification } from 'maplibre-gl';

/**
 * Remplace `style` par ton propre style (ex. '/map/styles/tesmo_groupe_sncf_light.json').
 * OpenFreeMap est gratuit et sans clé ; il faut juste un accès réseau à tiles.openfreemap.org.
 */
export const MAP_CONFIG = {
  style: 'https://tiles.openfreemap.org/styles/positron' as string | StyleSpecification,
  center: [2.6028, 46.4939] as LngLatLike,
  zoom: 5,
  clusterRadius: 50,
  clusterMaxZoom: 14,
};
