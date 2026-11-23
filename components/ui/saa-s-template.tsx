"use client";

/**
 * Landing-page navigation + hero, adapted from the "SaaS template" hero component.
 *
 * Kept from the template: fixed blurred dark nav with centred links and a mobile menu,
 * announcement pill, gradient headline, single primary CTA, large product shot with a
 * glow behind it, fade-in on load.
 *
 * Adapted to Godown's design system (Design.md):
 * - Geist (via next/font) instead of a global Poppins override
 * - ink / brand tokens instead of raw gray/black; dark surface = ink-950
 * - shared <Button>/<ButtonLink> (new `inverse` / `ghost-inverse` variants) instead of an inline button
 * - lucide icons instead of inline SVGs
 * - a real screenshot of the Godown dashboard (public/hero-dashboard.png) instead of
 *   third-party CDN images; the glow is a CSS gradient
 * - "Sign in / Sign up" replaced by "Open live demo" — the product has no login (PRD non-goal)
 * - motion via `animate-rise-in`, which the global prefers-reduced-motion rule disables
 */

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpen, Check, Menu, X } from "lucide-react";
import { memo, useEffect, useId, useState } from "react";
import { LogoMark } from "@/components/brand/logo";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "#features", label: "Features" },
  { href: "#how", label: "How it works" },
  { href: "#modules", label: "Modules" },
  { href: "#faq", label: "FAQ" },
];

/* ------------------------------------------------------------------ */
/* Navigation                                                          */
/* ------------------------------------------------------------------ */

export const Navigation = memo(function Navigation({ repoUrl }: { repoUrl?: string }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-ink-950/80 backdrop-blur-md">
      <nav aria-label="Primary" className="relative mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 md:px-8">
        <Link href="/" className="flex items-center gap-2.5 text-white" aria-label="Godown home">
          <LogoMark size={30} />
          <span className="text-[19px] font-bold tracking-[-0.02em]">Godown</span>
        </Link>

        <div className="absolute top-1/2 left-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-8 md:flex">
          {NAV_LINKS.map((l) => (
            <a key={l.href} href={l.href} className="text-[14px] font-medium text-ink-400 transition-colors duration-[120ms] hover:text-white">
              {l.label}
            </a>
          ))}
        </div>

        <div className="hidden items-center gap-2 md:flex">
          {repoUrl ? (
            <a href={repoUrl} className={buttonClass("ghost-inverse", "md")}>
              <BookOpen className="size-4" aria-hidden />
              Docs
            </a>
          ) : null}
          <ButtonLink href="/dashboard" variant="inverse">
            Open live demo
            <ArrowRight className="size-4" aria-hidden />
          </ButtonLink>
        </div>

        <button
          type="button"
          className="inline-flex size-10 items-center justify-center rounded-md text-white hover:bg-white/10 md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={menuId}
          aria-label={open ? "Close menu" : "Open menu"}
        >
          {open ? <X className="size-6" aria-hidden /> : <Menu className="size-6" aria-hidden />}
        </button>
      </nav>

      {open ? (
        <div id={menuId} className="animate-slide-down border-t border-white/10 bg-ink-950/95 backdrop-blur-md md:hidden">
          <div className="flex flex-col gap-1 px-4 py-4">
            {NAV_LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="rounded-md px-2 py-2.5 text-[15px] font-medium text-ink-300 transition-colors hover:bg-white/5 hover:text-white"
              >
                {l.label}
              </a>
            ))}
            <div className="mt-3 flex flex-col gap-2 border-t border-white/10 pt-4">
              {repoUrl ? (
                <a href={repoUrl} className={buttonClass("ghost-inverse", "lg")}>
                  <BookOpen className="size-4" aria-hidden />
                  Docs
                </a>
              ) : null}
              <ButtonLink href="/dashboard" variant="inverse" size="lg">
                Open live demo
                <ArrowRight className="size-4" aria-hidden />
              </ButtonLink>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
});

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

export const Hero = memo(function Hero() {
  return (
    <section className="relative isolate overflow-hidden bg-ink-950 px-4 pt-32 pb-16 md:px-8 md:pt-40 md:pb-24">
      {/* Ambient brand glow at the top of the hero */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[640px] bg-[radial-gradient(60%_60%_at_50%_0%,rgb(20_184_166/0.20),transparent_70%)]"
      />

      <div className="mx-auto flex max-w-[1200px] flex-col items-center text-center">
        <aside className="mb-8 inline-flex max-w-full animate-rise-in flex-wrap items-center justify-center gap-2 rounded-full border border-white/10 bg-white/5 py-1.5 pr-3 pl-1.5 backdrop-blur-sm">
          <span className="inline-flex h-5 items-center rounded-full bg-brand-500/15 px-2 text-[12px] font-medium text-brand-100">New</span>
          <span className="text-[13px] text-ink-300">Inventory for traders with more than one godown</span>
          <a
            href="#how"
            className="hidden items-center gap-1 text-[13px] font-medium text-white/80 transition-colors hover:text-white sm:inline-flex"
            aria-label="See how Godown works"
          >
            See how it works
            <ArrowRight className="size-3" aria-hidden />
          </a>
        </aside>

        <h1
          className="mb-6 max-w-4xl animate-rise-in bg-linear-to-b from-white via-white to-white/60 bg-clip-text text-[40px] leading-[44px] font-semibold tracking-[-0.04em] text-transparent md:text-[56px] md:leading-[60px] lg:text-[64px] lg:leading-[68px]"
          style={{ animationDelay: "60ms" }}
        >
          Know what&apos;s in every godown <br className="hidden sm:block" />
          before you sell it.
        </h1>

        <p
          className="mb-10 max-w-2xl animate-rise-in text-[16px] leading-[26px] text-ink-300 md:text-[18px] md:leading-[28px]"
          style={{ animationDelay: "120ms" }}
        >
          Godown connects your purchases, sales and stock. Receive a purchase order and stock goes up. Invoice a customer and
          it goes down. Anything running low shows up on your dashboard straight away.
        </p>

        <div className="relative z-10 mb-6 flex animate-rise-in items-center gap-3" style={{ animationDelay: "180ms" }}>
          <ButtonLink href="/dashboard" variant="inverse" size="xl" aria-label="Open the live demo">
            Open live demo
            <ArrowRight className="size-4" aria-hidden />
          </ButtonLink>
        </div>

        <ul
          className="mb-16 flex animate-rise-in flex-wrap justify-center gap-x-5 gap-y-2 text-[13px] text-ink-400"
          style={{ animationDelay: "220ms" }}
        >
          {["No sign-up needed", "Sample data included", "Reset anytime"].map((t) => (
            <li key={t} className="inline-flex items-center gap-1.5">
              <Check className="size-4 text-brand-500" aria-hidden />
              {t}
            </li>
          ))}
        </ul>

        <div className="relative w-full max-w-5xl animate-rise-in" style={{ animationDelay: "280ms" }}>
          {/* Glow behind the product shot (replaces the template's decorative image) */}
          <div
            aria-hidden
            className="pointer-events-none absolute -top-[12%] left-1/2 -z-10 h-[70%] w-[85%] -translate-x-1/2 rounded-full bg-brand-500/25 blur-[100px]"
          />
          <div className="rounded-xl border border-white/10 bg-white/5 p-1.5 shadow-[0_40px_120px_rgb(0_0_0/0.5)] md:p-2">
            <Image
              src="/hero-dashboard.png"
              alt="Godown dashboard: stock value ₹18,42,650, sales this month ₹6,84,920, three pending purchase orders, low-stock alerts with Reorder buttons and a recent activity feed."
              width={2880}
              height={1800}
              priority
              sizes="(max-width: 1024px) calc(100vw - 32px), 1024px"
              className="h-auto w-full rounded-lg"
            />
          </div>
        </div>
      </div>
    </section>
  );
});

/* ------------------------------------------------------------------ */
/* Composite (same API as the original template's default export)      */
/* ------------------------------------------------------------------ */

export default function Component({ repoUrl, className }: { repoUrl?: string; className?: string }) {
  return (
    <div className={cn("bg-ink-950 text-white", className)}>
      <Navigation repoUrl={repoUrl} />
      <Hero />
    </div>
  );
}
