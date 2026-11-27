/**
 * Sentinel-2 scene search at the map centre.
 * Results live in their own store (they hold geometry objects, so not in the app store).
 */
import { useEffect } from "react";
import { create } from "zustand";
import { watch } from "@arcgis/core/core/reactiveUtils.js";
import Graphic from "@arcgis/core/Graphic.js";
import { markerLayer, s2Layer } from "@/map/engine";
import { useAppStore } from "@/store/useAppStore";
import { inSeason } from "@/config/seasons";
import { SENTINEL2 } from "@/config/sentinel2";

export const MIN_SCENE_ZOOM = 8;
const REQUERY_DISTANCE_KM = 20;

export const useScenesStore = create(() => ({
  scenes: [], // newest first: { oid, name, product, satellite, date, day, cloud, tile, geometry }
  status: "idle", // idle | zoom | loading | done | error
  at: null, // { lon, lat } where the last query ran
}));

const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);

function toScene(f) {
  const a = f.attributes;
  return {
    oid: a.objectid,
    name: a.name,
    product: a.productname,
    satellite: a.productname?.slice(0, 3) ?? "S2",
    date: a.acquisitiondate,
    day: dayKey(a.acquisitiondate),
    cloud: (a.cloudcover ?? 0) / SENTINEL2.cloudCoverScale,
    tile: a.tilename,
    geometry: f.geometry,
  };
}

/** One scene per day: keep the clearest of overlapping tiles. */
function dedupeByDay(scenes) {
  const best = new Map();
  for (const s of scenes) {
    const cur = best.get(s.day);
    if (!cur || s.cloud < cur.cloud) best.set(s.day, s);
  }
  return [...best.values()].sort((a, b) => b.date - a.date);
}

let controller = null;

export async function queryScenesAt(point) {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  useScenesStore.setState({ status: "loading" });
  try {
    const fs = await s2Layer.queryRasters(
      {
        where: "category = 1",
        geometry: point,
        spatialRelationship: "intersects",
        outFields: ["objectid", "name", "productname", "acquisitiondate", "cloudcover", "tilename"],
        orderByFields: ["acquisitiondate DESC"],
        returnGeometry: true,
        num: 1000,
      },
      { signal },
    );
    if (signal.aborted) return;
    useScenesStore.setState({
      scenes: dedupeByDay(fs.features.map(toScene)),
      status: "done",
      at: { lon: point.longitude, lat: point.latitude },
    });
  } catch (err) {
    if (err?.name === "AbortError" || signal.aborted) return;
    console.warn("Scene query failed", err);
    useScenesStore.setState({ status: "error" });
  }
}

function distanceKm(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Filtered view of the scene list (cloud + season are client-side, so no re-query). */
export function filterScenes(scenes, { maxCloud, season }) {
  return scenes.map((s) => ({ ...s, matches: s.cloud <= maxCloud + 1e-9 && (season === "all" || inSeason(s.date, season)) }));
}

/** Runs scene queries while the timeline is open: on open, and whenever the map settles somewhere new. */
export function useSceneQuery(view) {
  const timelineOpen = useAppStore((s) => s.timelineOpen);

  useEffect(() => {
    if (!view || !timelineOpen) return;
    let timer;
    const run = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (view.zoom < MIN_SCENE_ZOOM) {
          useScenesStore.setState({ status: "zoom" });
          return;
        }
        const c = view.center;
        const here = { lon: c.longitude, lat: c.latitude };
        const { at, status } = useScenesStore.getState();
        if (status === "done" && at && distanceKm(at, here) < REQUERY_DISTANCE_KM) return;
        queryScenesAt(c.clone());
      }, 400);
    };
    run();
    const h = watch(
      () => view.stationary,
      (stationary) => stationary && run(),
    );
    return () => {
      clearTimeout(timer);
      h.remove();
    };
  }, [view, timelineOpen]);
}

/** Draws the selected scene's footprint as a dashed outline. */
export function useSceneFootprint() {
  const scene = useAppStore((s) => s.scene);
  useEffect(() => {
    const old = markerLayer.graphics.filter((g) => g.attributes?.kind === "footprint");
    markerLayer.graphics.removeMany(old);
    if (!scene) return;
    const full = useScenesStore.getState().scenes.find((s) => s.name === scene.name);
    if (!full?.geometry) return;
    markerLayer.add(
      new Graphic({
        geometry: full.geometry,
        attributes: { kind: "footprint" },
        symbol: {
          type: "simple-fill",
          color: [0, 0, 0, 0],
          outline: { type: "simple-line", color: [45, 212, 191, 0.9], width: 1.5, style: "dash" },
        },
      }),
    );
  }, [scene]);
}

/** Select a scene object from the list (stores only serialisable fields). */
export function pickScene(s) {
  const { selectScene, scene } = useAppStore.getState();
  if (scene?.name === s.name) return;
  selectScene({ oid: s.oid, name: s.name, date: s.date, cloud: s.cloud, tile: s.tile, satellite: s.satellite });
}

/** Lock the map to an Esri scene by its name (restoring a shared link). Returns false if it's gone. */
export async function selectSceneByName(name) {
  const fs = await s2Layer.queryRasters({
    where: `name = '${name.replace(/'/g, "''")}'`,
    outFields: ["objectid", "name", "productname", "acquisitiondate", "cloudcover", "tilename"],
    returnGeometry: true,
    num: 1,
  });
  const f = fs.features[0];
  if (!f) return false;
  const scene = toScene(f);
  const store = useScenesStore.getState();
  if (!store.scenes.some((s) => s.name === scene.name)) useScenesStore.setState({ scenes: dedupeByDay([...store.scenes, scene]) });
  pickScene(scene);
  return true;
}

/** Step to the previous/next matching scene in time. dir: -1 older, +1 newer. */
export function stepScene(dir) {
  const { scene, sceneFilter } = useAppStore.getState();
  const list = filterScenes(useScenesStore.getState().scenes, sceneFilter)
    .filter((s) => s.matches)
    .sort((a, b) => a.date - b.date);
  if (!list.length) return;
  if (!scene) return pickScene(dir > 0 ? list[list.length - 1] : list[list.length - 1]);
  const i = list.findIndex((s) => s.name === scene.name);
  const next = list[Math.min(list.length - 1, Math.max(0, (i === -1 ? list.length : i) + dir))];
  if (next) pickScene(next);
}
