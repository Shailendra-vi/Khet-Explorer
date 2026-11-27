/**
 * Small keyed store in localStorage with least-recently-used eviction.
 * One localStorage key per record (`<prefix>:<key>`) plus an index of last-used times,
 * so loading one record never parses the others. Quota errors evict the oldest half and retry.
 */
export function createRecordStore(prefix, maxEntries) {
  const INDEX = `${prefix}.index`;
  const keyOf = (k) => `${prefix}:${k}`;

  const readIndex = () => {
    try {
      return JSON.parse(localStorage.getItem(INDEX)) ?? {};
    } catch {
      return {};
    }
  };
  const writeIndex = (index) => {
    try {
      localStorage.setItem(INDEX, JSON.stringify(index));
    } catch {
      /* ignore */
    }
  };
  /** Keep only the `keep` most recently used records. */
  const evict = (index, keep) => {
    for (const [k] of Object.entries(index).sort((a, b) => b[1] - a[1]).slice(keep)) {
      localStorage.removeItem(keyOf(k));
      delete index[k];
    }
    writeIndex(index);
  };

  return {
    load(k) {
      try {
        return JSON.parse(localStorage.getItem(keyOf(k)));
      } catch {
        return null;
      }
    },
    save(k, value) {
      const body = JSON.stringify(value);
      const index = readIndex();
      index[k] = Date.now();
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          localStorage.setItem(keyOf(k), body);
          if (Object.keys(index).length > maxEntries) evict(index, maxEntries);
          else writeIndex(index);
          return;
        } catch {
          const others = Object.keys(index).length - 1;
          if (others <= 0) return;
          evict(index, Math.max(1, Math.floor(others / 2))); // the current key is newest, so it's kept
          index[k] = Date.now();
        }
      }
    },
  };
}
