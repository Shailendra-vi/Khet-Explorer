/**
 * Minimal Planetary Computer client (STAC search + point values), with in-memory caching
 * and request de-duplication so repeated clicks / tab switches never refetch.
 */
import { PC } from "@/config/planetary";
import { createLRU } from "./lru";

const searchCache = createLRU(24);
const pointCache = createLRU(400); // one entry per (item, spot, assets) ≈ a few hundred bytes each
const inflight = new Map();

/** De-duplicate identical concurrent requests and cache the result. */
function cached(cache, key, fn) {
  const hit = cache.get(key);
  if (hit !== undefined) return Promise.resolve(hit);
  if (inflight.has(key)) return inflight.get(key);
  const p = fn()
    .then((v) => (cache.set(key, v), v))
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

/**
 * STAC search at a point. Only the fields we need (no assets/geometry → tiny responses).
 * opts: { start, end, maxCloud (0–100; ≥ 100 = every scene), sort: "asc" | "desc", limit }
 */
export function searchAt({ lon, lat }, { start, end, maxCloud = 40, sort = "asc", limit = 500 }, signal) {
  const key = `${lon.toFixed(4)},${lat.toFixed(4)}|${start.toISOString().slice(0, 10)}|${end.toISOString().slice(0, 10)}|${maxCloud}|${sort}|${limit}`;
  return cached(searchCache, key, async () => {
    const items = [];
    let body = {
      collections: [PC.collection],
      intersects: { type: "Point", coordinates: [lon, lat] },
      datetime: `${start.toISOString()}/${end.toISOString()}`,
      ...(maxCloud < 100 && { query: { "eo:cloud_cover": { lt: maxCloud } } }),
      sortby: [{ field: "properties.datetime", direction: sort }],
      limit,
      fields: {
        // bbox (4 numbers) lets the map request tiles only inside the scene's footprint
        include: ["id", "bbox", "properties.datetime", "properties.eo:cloud_cover", "properties.s2:processing_baseline"],
        exclude: ["assets", "links", "geometry"],
      },
    };
    for (let page = 0; page < 4 && body && items.length < limit; page++) {
      const res = await fetch(PC.stacSearch, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
      if (!res.ok) throw new Error(`STAC search failed (${res.status})`);
      const json = await res.json();
      items.push(...json.features);
      const next = json.links?.find((l) => l.rel === "next");
      body = next?.body ? { ...body, ...next.body } : null;
    }
    return items;
  });
}

/** Pixel values for one item at a point (one request, any set of assets). Retries once. */
export function pointValues(item, { lon, lat }, assets, signal) {
  const key = `${item.id}|${lon.toFixed(4)},${lat.toFixed(4)}|${assets.join(",")}`;
  return cached(pointCache, key, async () => {
    const url = new URL(PC.point(lon, lat));
    url.searchParams.set("collection", PC.collection);
    url.searchParams.set("item", item.id);
    for (const a of assets) url.searchParams.append("assets", a);
    for (let attempt = 0; ; attempt++) {
      try {
        const res = await fetch(url, { signal });
        if (!res.ok) throw new Error(`point ${res.status}`);
        return (await res.json()).values;
      } catch (err) {
        if (signal?.aborted || attempt >= 1) throw err;
      }
    }
  });
}

/**
 * Look up items by id (one small STAC search) → [{ id, date, cloud, baseline, bbox }] in the order given.
 * Used to restore dates from a shared link.
 */
export async function getItems(ids, signal) {
  const res = await fetch(PC.stacSearch, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      collections: [PC.collection],
      ids,
      limit: ids.length,
      fields: { include: ["id", "bbox", "properties.datetime", "properties.eo:cloud_cover", "properties.s2:processing_baseline"], exclude: ["assets", "links", "geometry"] },
    }),
    signal,
  });
  if (!res.ok) throw new Error(`STAC search failed (${res.status})`);
  const byId = new Map(
    (await res.json()).features.map((f) => [
      f.id,
      {
        id: f.id,
        date: Date.parse(f.properties.datetime),
        cloud: f.properties["eo:cloud_cover"] / 100,
        baseline: Number(f.properties["s2:processing_baseline"]) || 0,
        bbox: f.bbox ?? null,
      },
    ]),
  );
  return ids.map((id) => byId.get(id) ?? null);
}
