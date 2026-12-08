import 'expo-sqlite/localStorage/install';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import type { Template } from './recognition';
import type { Target } from './targets';

// Everything the app saves, stored as one JSON value in on-device storage.
export type Shortcut = { id: string; name: string; target: Target; samples: Template[] };
type Data = { version: 1; shortcuts: Shortcut[] };
const empty: Data = { version: 1, shortcuts: [] };
const key = 'sketch-launch/v1';

function loadData(): Data {
  const stored = globalThis.localStorage.getItem(key);
  const parsed: Data = stored ? JSON.parse(stored) : empty;
  if (parsed?.version !== 1 || !Array.isArray(parsed.shortcuts)) throw new Error('Unexpected data format.');
  // Older saves may contain fields this version no longer uses; keep only the shortcuts.
  return { version: 1, shortcuts: parsed.shortcuts };
}

type Store = {
  data: Data;
  ready: boolean;
  storageError: string | null;
  // Applies a change and saves it. Returns false, and shows storageError, if saving fails.
  update: (edit: (current: Data) => Data) => boolean;
};

const DataContext = createContext<Store | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  // The latest saved data, readable synchronously inside update(). Null until loading succeeds.
  const latest = useRef<Data | null>(null);
  const [data, setData] = useState(empty);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    // Load after the first render, so the app can show its loading state.
    Promise.resolve().then(() => {
      if (!active) return;
      const loaded = loadData();
      latest.current = loaded;
      setData(loaded);
    }).catch(() => {
      if (active) setStorageError('Saved data could not be loaded. Reopen Sketch Launch to try again.');
    }).finally(() => {
      if (active) setReady(true);
    });
    return () => { active = false; };
  }, []);

  function update(edit: (current: Data) => Data) {
    if (!latest.current) return false;
    try {
      const next = edit(latest.current);
      globalThis.localStorage.setItem(key, JSON.stringify(next));
      latest.current = next;
      setData(next);
      setStorageError(null);
      return true;
    } catch {
      setStorageError('Changes could not be saved on this device. Try again.');
      return false;
    }
  }

  return <DataContext.Provider value={{ data, ready, storageError, update }}>{children}</DataContext.Provider>;
}

export function useData() {
  const store = useContext(DataContext);
  if (!store) throw new Error('Missing DataProvider.');
  return store;
}
