"use client";

import { useEffect, useState } from "react";
import { useInventory } from "./inventory-store";

/** True once the persisted store has been read from localStorage. */
export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    const unsub = useInventory.persist.onFinishHydration(() => setHydrated(true));
    if (useInventory.persist.hasHydrated()) setHydrated(true);
    return unsub;
  }, []);
  return hydrated;
}
