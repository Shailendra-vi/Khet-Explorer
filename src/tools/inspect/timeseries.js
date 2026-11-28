/**
 * Crop-health time series at a point (NDVI / NDMI), from Planetary Computer Sentinel-2 L2A.
 *
 *  - One STAC search finds every pass over the spot (≈1 s, no cloud pre-filter: a cloudy scene
 *    can still be clear over this field). Overlapping tiles on the same day count once.
 *  - Each pass is read with one tiny point request (5 values), 16 in parallel:
 *    1 year ≈ 90 passes in ~4.5 s, 3 years ≈ 250 passes in ~10 s.
 *  - Results are saved in localStorage per spot (seriesStorage.js). A revisit draws instantly,
 *    even after a reload, and only passes we haven't read yet are fetched.
 *  - UI updates are batched (every 300 ms), so the chart redraws a handful of times while loading.
 */
import { create } from "zustand";
import { PC, SCL, sclName, toReflectance } from "@/config/planetary";
import { searchAt, pointValues } from "@/lib/planetary";
import { loadSpot, saveSpot } from "./seriesStorage";
import { t as tr } from "@/i18n";

export const RANGES = [1, 2, 3].map((value) => ({
  value,
  get label() {
    return tr("ranges.years", { count: value });
  },
}));

const CONCURRENCY = 16;
const FLUSH_MS = 300;
const DAY = 86_400_000;

export const useTimeseriesStore = create(() => ({
  status: "idle", // idle | searching | checking | sampling | done | empty | error
  location: null, // { lon, lat }
  years: 1,
  total: 0, // passes in range (read + to read)
  points: [], // sorted by date: { id, date, cloud, baseline, bbox, scl, sclLabel, valid, ndvi, ndmi }
}));

let controller = null;

const dayOf = (ms) => Math.floor(ms / DAY);
const byDate = (a, b) => a.date - b.date;

/** One item per UTC day (overlapping MGRS tiles of the same pass); keep the least cloudy. */
function onePerDay(items) {
  const days = new Map();
  for (const it of items) {
    const d = dayOf(Date.parse(it.properties.datetime));
    const cur = days.get(d);
    if (!cur || it.properties["eo:cloud_cover"] < cur.properties["eo:cloud_cover"]) days.set(d, it);
  }
  return [...days.values()];
}

function toPoint(item, values) {
  const baseline = item.properties["s2:processing_baseline"];
  const [b2, b4, b8, b11] = values.slice(0, 4).map((v) => toReflectance(v, baseline));
  const scl = Math.round(values[4]);
  const nd = (a, b) => (a + b > 0 ? (a - b) / (a + b) : null);
  const sclInfo = SCL[scl] ?? { valid: false };
  return {
    id: item.id,
    date: Date.parse(item.properties.datetime),
    cloud: item.properties["eo:cloud_cover"] / 100,
    baseline: Number(baseline) || 0,
    bbox: item.bbox ?? null,
    scl,
    // SCL says clear AND the blue band isn't implausibly bright (catches winter fog/haze that SCL misses).
    valid: !!sclInfo.valid && b2 < (scl === 7 ? 0.15 : 0.25),
    ndvi: nd(b8, b4),
    ndmi: nd(b8, b11),
  };
}

const withLabel = (p) => ({ ...p, sclLabel: sclName(p.scl) });

/** Small promise pool so at most `concurrency` requests are in flight. */
async function pool(items, worker, concurrency, signal) {
  let i = 0;
  const run = async () => {
    while (i < items.length && !signal.aborted) await worker(items[i++]);
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, run));
}

export async function loadTimeseries(location, years = useTimeseriesStore.getState().years) {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  const set = useTimeseriesStore.setState;

  const end = new Date();
  const start = new Date(end);
  start.setFullYear(start.getFullYear() - years);
  const from = start.getTime();

  // 1. Saved readings draw immediately
  const saved = loadSpot(location);
  const inRange = () => [...saved.values()].filter((p) => p.date >= from).sort(byDate).map(withLabel);
  const cached = inRange();
  set({ status: cached.length ? "checking" : "searching", location, years, points: cached, total: cached.length });

  try {
    // 2. Every pass in range; skip the days we already have
    const items = onePerDay(await searchAt(location, { start, end, maxCloud: 101 }, signal));
    if (signal.aborted) return;
    const savedDays = new Set([...saved.values()].map((p) => dayOf(p.date)));
    const missing = items.filter((it) => !savedDays.has(dayOf(Date.parse(it.properties.datetime))));
    const total = cached.length + missing.length;
    if (!missing.length) return set({ status: total ? "done" : "empty", total });
    set({ status: "sampling", total });

    // 3. Read the missing passes in parallel; flush to the store + localStorage in batches
    let dirty = false;
    const flush = () => {
      if (!dirty || signal.aborted) return;
      dirty = false;
      set({ points: inRange() });
      saveSpot(location, saved);
    };
    const timer = setInterval(flush, FLUSH_MS);
    let failed = 0;
    try {
      await pool(
        missing,
        async (item) => {
          try {
            const values = await pointValues(item, location, PC.assets, signal);
            if (signal.aborted || !values) return;
            saved.set(item.id, toPoint(item, values));
            dirty = true;
          } catch (err) {
            if (!signal.aborted) failed++;
          }
        },
        CONCURRENCY,
        signal,
      );
    } finally {
      clearInterval(timer);
    }
    if (signal.aborted) return;
    dirty = true;
    flush();
    const { points } = useTimeseriesStore.getState();
    if (failed) console.warn(`${failed} pass reads failed; they'll be retried next time`);
    set({ status: points.length ? "done" : "error", total: points.length });
  } catch (err) {
    if (err?.name === "AbortError" || signal.aborted) return;
    console.warn("Time series failed", err);
    // Offline or service down: keep showing what we saved
    set({ status: cached.length ? "done" : "error" });
  }
}

/** Stop work in flight (panel closed). A half-done run is forgotten so the next visit reloads (saved passes stay cached). */
export function cancelTimeseries() {
  controller?.abort();
  const { status } = useTimeseriesStore.getState();
  if (status === "searching" || status === "sampling" || status === "checking") useTimeseriesStore.setState({ status: "idle", location: null, points: [] });
}
