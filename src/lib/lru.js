/** Tiny least-recently-used cache. Keeps memory bounded (default 16 entries). */
export function createLRU(max = 16) {
  const map = new Map();
  return {
    get(key) {
      if (!map.has(key)) return undefined;
      const v = map.get(key);
      map.delete(key); // refresh recency
      map.set(key, v);
      return v;
    },
    set(key, value) {
      map.delete(key);
      map.set(key, value);
      if (map.size > max) map.delete(map.keys().next().value);
      return value;
    },
    has: (key) => map.has(key),
    clear: () => map.clear(),
  };
}

/**
 * Cache key for a location, snapped to ~10 m (4 decimals ≈ 11 m at the equator)
 * so clicks inside the same 10 m Sentinel-2 pixel reuse results.
 */
export const spotKey = ({ lon, lat }) => `${lon.toFixed(4)},${lat.toFixed(4)}`;
