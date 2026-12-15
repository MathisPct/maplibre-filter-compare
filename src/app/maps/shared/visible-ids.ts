import type { GeoJSONSource, LngLatBounds, Map as MaplibreMap, PointLike } from 'maplibre-gl';

export interface VisibleIdsOptions {
  /** Couche (même invisible) qui dessine la source, clusters compris. */
  layerId: string;
  /** Source GeoJSON clusterisée. */
  sourceId: string;
  /** Propriété qui porte l'identifiant métier de chaque point. */
  idProperty: string;
  /**
   * Marge, en pixels, autour de l'écran pour attraper les clusters dont le centre est
   * juste hors champ mais dont certains points sont visibles. 2 × clusterRadius est sûr.
   */
  marginPx: number;
}

/**
 * IDs des points visibles, lus dans la carte elle-même (et non dans les données JS) :
 * ce que la carte affiche, filtres de source ou de couche compris.
 *
 * 1. `queryRenderedFeatures` sur l'écran élargi d'une marge → clusters et points isolés.
 * 2. Pour chaque cluster, `getClusterLeaves` → les points qu'il regroupe (aller-retour worker).
 * 3. On ne garde que les points dont la position est dans l'emprise visible : un cluster
 *    au bord contient aussi des points hors écran.
 *
 * À appeler quand la carte est `idle` : avant, les tuiles ne sont pas forcément à jour.
 */
export async function visibleIdsFromMap(map: MaplibreMap, opts: VisibleIdsOptions): Promise<number[]> {
  const source = map.getSource<GeoJSONSource>(opts.sourceId);
  if (!source || !map.getLayer(opts.layerId)) return [];

  const canvas = map.getCanvas();
  const m = opts.marginPx;
  const box: [PointLike, PointLike] = [
    [-m, -m],
    [canvas.clientWidth + m, canvas.clientHeight + m],
  ];
  const rendered = map.queryRenderedFeatures(box, { layers: [opts.layerId] });
  const bounds = map.getBounds();

  const ids = new Set<number>();
  const seenClusters = new Set<number>();
  const pending: Promise<void>[] = [];

  for (const feature of rendered) {
    const props = feature.properties;
    if (props['cluster']) {
      const clusterId = props['cluster_id'] as number;
      if (seenClusters.has(clusterId)) continue; // un même cluster peut venir de plusieurs tuiles
      seenClusters.add(clusterId);
      pending.push(
        source.getClusterLeaves(clusterId, Infinity, 0).then((leaves) => {
          for (const leaf of leaves) addIfInView(ids, bounds, leaf.geometry, leaf.properties, opts.idProperty);
        }),
      );
    } else {
      addIfInView(ids, bounds, feature.geometry, props, opts.idProperty);
    }
  }

  await Promise.all(pending);
  return [...ids].sort((a, b) => a - b);
}

function addIfInView(
  ids: Set<number>,
  bounds: LngLatBounds,
  geometry: GeoJSON.Geometry,
  properties: GeoJSON.GeoJsonProperties,
  idProperty: string,
): void {
  if (geometry.type !== 'Point' || !properties) return;
  if (bounds.contains(geometry.coordinates as [number, number])) {
    ids.add(properties[idProperty] as number);
  }
}
