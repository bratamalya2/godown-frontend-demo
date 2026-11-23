"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

/** WebGL radar is only fetched when the intro actually plays (first visit of the session). */
const Radar = dynamic(() => import("@/components/ui/radar"), { ssr: false });

export const INTRO_STORAGE_KEY = "godown:intro-seen";

/**
 * Runs before the landing page paints (inline <script>). Shows the intro once per browser
 * session: if the session hasn't seen it, record that and flag <html data-intro="show">.
 * Storage errors (private mode, blocked storage) skip the intro rather than repeat it.
 */
export const INTRO_BOOT_SCRIPT = `(function(){try{var k=${JSON.stringify(INTRO_STORAGE_KEY)};if(!sessionStorage.getItem(k)){sessionStorage.setItem(k,"1");document.documentElement.setAttribute("data-intro","show");}}catch(e){}})();`;

const DURATION_MS = 3200;
const REDUCED_DURATION_MS = 1200;
const EXIT_MS = 450;
const STEPS = ["Scanning Bhiwandi godown", "Scanning Andheri godown", "Checking low-stock alerts", "Ready"];

/**
 * Landing-page intro: Godown's mark at the centre of a radar sweeping both godowns.
 * Markup is server-rendered but hidden unless <html data-intro="show"> (see globals.css),
 * so there is no flash for returning visitors and no flash of the page for first-timers.
 */
export function IntroLoader({ contentId }: { contentId: string }) {
  const [active, setActive] = useState(false);
  const [step, setStep] = useState(0);
  const [duration, setDuration] = useState(DURATION_MS);
  const leaving = useRef(false);

  const finish = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    const html = document.documentElement;
    html.setAttribute("data-intro", "leaving");
    document.getElementById(contentId)?.removeAttribute("inert");
    window.setTimeout(() => {
      html.removeAttribute("data-intro");
      setActive(false);
    }, EXIT_MS);
  }, [contentId]);

  useEffect(() => {
    const html = document.documentElement;
    if (html.getAttribute("data-intro") !== "show") return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const total = reduce ? REDUCED_DURATION_MS : DURATION_MS;
    setDuration(total);
    setActive(true);
    document.getElementById(contentId)?.setAttribute("inert", "");

    const stepTimer = window.setInterval(
      () => setStep((s) => Math.min(s + 1, STEPS.length - 1)),
      total / STEPS.length,
    );
    const doneTimer = window.setTimeout(finish, total);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearInterval(stepTimer);
      window.clearTimeout(doneTimer);
      window.removeEventListener("keydown", onKey);
      // Leaving the page mid-intro: never leave the document locked.
      html.removeAttribute("data-intro");
      document.getElementById(contentId)?.removeAttribute("inert");
    };
  }, [contentId, finish]);

  return (
    <div
      className="intro-overlay fixed inset-0 z-[100] flex-col items-center justify-center overflow-hidden bg-ink-950 text-white"
      role="status"
      aria-live="polite"
      aria-label="Loading Godown"
    >
      {/* Same ambient glow as the hero, so the hand-off is seamless */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[640px] bg-[radial-gradient(60%_60%_at_50%_0%,rgb(20_184_166/0.20),transparent_70%)]"
      />

      {active ? (
        <div className="absolute inset-0" aria-hidden>
          <Radar
            color="#14B8A6"
            mode="sweep"
            speed={2.2}
            trail={0.4}
            scale={0.68}
            ringCount={5}
            spokeCount={12}
            targets={6}
            clutter={0.25}
            glow={0.9}
            gridOpacity={0.9}
            grain={0.03}
            fade={0.3}
            mouseInteraction
          />
        </div>
      ) : null}

      {/* Brand at the radar's centre */}
      <div className="relative flex flex-col items-center gap-4">
        <span className="rounded-[20px] shadow-[0_0_0_10px_rgb(11_18_32/0.85),0_0_60px_rgb(20_184_166/0.35)]">
          <LogoMark size={64} />
        </span>
        <span className="rounded-md bg-ink-950/70 px-2 text-[26px] font-bold tracking-[-0.02em] text-white">Godown</span>
      </div>

      {/* Status, progress and skip */}
      <div className="absolute inset-x-0 bottom-8 flex flex-col items-center gap-3 px-4 md:bottom-10">
        <span className="h-5 text-small text-ink-300 tabular-nums">
          {STEPS[step]}
          {step < STEPS.length - 1 ? "…" : ""}
        </span>
        <div className="h-1 w-[200px] overflow-hidden rounded-full bg-white/10" aria-hidden>
          <div
            key={active ? "run" : "idle"}
            className="intro-progress h-1 origin-left rounded-full bg-brand-500"
            style={{ animationDuration: `${duration}ms` }}
          />
        </div>
        <Button variant="ghost-inverse" size="sm" onClick={finish} className="mt-1">
          Skip intro
          <span className="text-[11px] text-ink-500">Esc</span>
        </Button>
      </div>
    </div>
  );
}
