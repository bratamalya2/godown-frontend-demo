"use client";

import { create } from "zustand";
import type { ID } from "@/lib/domain/types";

/** Ephemeral UI state for overlays that can be opened from anywhere (New menu, ⌘K, item pages). */
interface UIState {
  palette: boolean;
  transfer: { itemId?: ID; fromGodownId?: ID; qty?: number } | null;
  adjust: { itemId?: ID; godownId?: ID } | null;
  reset: boolean;
  shortcuts: boolean;
  mobileMore: boolean;
  setPalette: (open: boolean) => void;
  openTransfer: (prefill?: UIState["transfer"]) => void;
  openAdjust: (prefill?: UIState["adjust"]) => void;
  close: (key: "transfer" | "adjust") => void;
  setReset: (open: boolean) => void;
  setShortcuts: (open: boolean) => void;
  setMobileMore: (open: boolean) => void;
}

export const useUI = create<UIState>()((set) => ({
  palette: false,
  transfer: null,
  adjust: null,
  reset: false,
  shortcuts: false,
  mobileMore: false,
  setPalette: (palette) => set({ palette }),
  openTransfer: (prefill) => set({ transfer: prefill ?? {} }),
  openAdjust: (prefill) => set({ adjust: prefill ?? {} }),
  close: (key) => set({ [key]: null } as Partial<UIState>),
  setReset: (reset) => set({ reset }),
  setShortcuts: (shortcuts) => set({ shortcuts }),
  setMobileMore: (mobileMore) => set({ mobileMore }),
}));
