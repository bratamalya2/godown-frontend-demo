"use client";

import { useEffect, useState } from "react";
import { now } from "@/lib/domain/clock";

/** The app clock (see lib/domain/clock), refreshed periodically for relative times. */
export function useNow(intervalMs = 60_000): Date {
  const [t, setT] = useState(() => now());
  useEffect(() => {
    const id = setInterval(() => setT(now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return t;
}
