import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  CircleCheck,
  History,
  PackageCheck,
  ReceiptText,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
  Warehouse,
  ChevronDown,
  LayoutDashboard,
} from "lucide-react";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/brand/logo";
import { Hero, Navigation } from "@/components/ui/saa-s-template";
import { INTRO_BOOT_SCRIPT, IntroLoader } from "@/components/landing/intro-loader";
import { cn } from "@/lib/utils";

const REPO_URL = process.env.NEXT_PUBLIC_REPO_URL;

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.26 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
    </svg>
  );
}

const btn =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md border font-medium transition-colors duration-[120ms] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500";

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <span className="text-[13px] font-semibold tracking-[0.06em] text-brand-700 uppercase">
      {children}
    </span>
  );
}

function H2({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h2
      className={cn(
        "text-[30px] leading-[36px] font-bold tracking-[-0.025em] text-ink-950 md:text-[38px] md:leading-[44px]",
        className,
      )}
    >
      {children}
    </h2>
  );
}

const STEPS = [
  {
    n: "01",
    icon: PackageCheck,
    iconCls: "bg-brand-50 text-brand-700",
    title: "Receive a purchase",
    text: "Mark a purchase order as received. You see exactly how much each item will go up before you confirm.",
    effect: "Stock goes up",
    effectCls: "text-success",
    effectIcon: TrendingUp,
  },
  {
    n: "02",
    icon: ReceiptText,
    iconCls: "bg-info-bg text-info",
    title: "Invoice a customer",
    text: "Pick the godown you're shipping from. Godown checks every line against what's actually there, so you can't oversell.",
    effect: "Stock goes down",
    effectCls: "text-danger",
    effectIcon: TrendingDown,
  },
  {
    n: "03",
    icon: TriangleAlert,
    iconCls: "bg-warning-bg text-warning",
    title: "Catch low stock early",
    text: "When an item drops to its minimum, it appears on the dashboard with a Reorder button that fills in the purchase order for you.",
    effect: "Flagged on the dashboard",
    effectCls: "text-warning",
    effectIcon: LayoutDashboard,
  },
];

const FEATURES = [
  {
    icon: Warehouse,
    title: "Stock per godown",
    text: "See quantities in each location and in total, and move stock between them with a two-sided transfer record.",
  },
  {
    icon: ShieldCheck,
    title: "Invoices that can't oversell",
    text: "Draft freely. When you invoice, each line is checked against available stock, with a clear fix when it's short.",
  },
  {
    icon: ArrowLeftRight,
    title: "One-click reorder",
    text: "Reorder opens a purchase order with the preferred supplier and a suggested quantity that accounts for what's already on order.",
  },
  {
    icon: History,
    title: "Full stock history",
    text: "Every movement records the date, godown, quantity, new balance and the document behind it.",
  },
  {
    icon: BarChart3,
    title: "Reports in three clicks",
    text: "Stock valuation, sales with margin and overdue amounts, and purchases by supplier. Export any of them to CSV.",
  },
  {
    icon: null,
    title: "Made for Indian businesses",
    text: "Rupees with lakh grouping, GST on every invoice, credit days per customer and overdue tracking built in.",
  },
];

const FAQ = [
  {
    q: "Do I need an account to try it?",
    a: "No. The demo opens straight into a sample business with two godowns, 24 items and two months of history. Your changes stay in your browser, and Reset sample data starts it fresh.",
  },
  {
    q: "What happens if I invoice more than I have?",
    a: "Godown stops the invoice and tells you how many are left in that godown, with options to reduce the quantity or transfer stock first.",
  },
  {
    q: "Can I cancel an invoice?",
    a: "Yes, while it's unpaid. Cancelling returns the stock to the godown and records it in the item's history.",
  },
  {
    q: "Does it work on my phone?",
    a: "Yes. Every screen adapts to mobile, so you can check stock or receive a delivery from the godown floor.",
  },
];

export default function LandingPage() {
  return (
    <>
      {/* Once-per-session intro: decides before first paint (see intro-loader.tsx) */}
      <script dangerouslySetInnerHTML={{ __html: INTRO_BOOT_SCRIPT }} />
      <IntroLoader contentId="landing-content" />
      <div id="landing-content" className="min-h-dvh bg-white text-ink-700">
        <Navigation repoUrl={REPO_URL} />

        <main>
          <Hero />

          {/* How it works */}
          <section
            id="how"
            className="mx-auto flex max-w-[1200px] scroll-mt-20 flex-col gap-12 px-4 py-16 md:px-8 md:py-24"
          >
            <div className="flex max-w-[640px] flex-col gap-3">
              <Eyebrow>How it works</Eyebrow>
              <H2>One flow, from supplier to customer</H2>
              <p className="text-[17px] leading-[27px] text-ink-600">
                Stock never changes on its own. Every unit that comes in or goes out is tied to a
                purchase order, an invoice, a transfer or an adjustment with a reason.
              </p>
            </div>
            <ol className="grid gap-5 md:grid-cols-3">
              {STEPS.map((s) => {
                const Icon = s.icon;
                const EffectIcon = s.effectIcon;
                return (
                  <li
                    key={s.n}
                    className="flex flex-col gap-3.5 rounded-lg border border-ink-200 bg-white p-6 shadow-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={cn(
                          "inline-flex size-11 items-center justify-center rounded-lg",
                          s.iconCls,
                        )}
                      >
                        <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                      </span>
                      <span className="font-mono text-[13px] font-medium text-ink-400">{s.n}</span>
                    </div>
                    <h3 className="text-[18px] font-semibold text-ink-950">{s.title}</h3>
                    <p className="text-[15px] leading-[23px] text-ink-600">{s.text}</p>
                    <span
                      className={cn(
                        "mt-auto inline-flex items-center gap-1.5 text-[13px] font-medium",
                        s.effectCls,
                      )}
                    >
                      <EffectIcon className="size-4" aria-hidden />
                      {s.effect}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>

          {/* Features */}
          <section id="features" className="scroll-mt-20 border-y border-ink-200 bg-ink-50">
            <div className="mx-auto flex max-w-[1200px] flex-col gap-12 px-4 py-16 md:px-8 md:py-24">
              <div className="flex max-w-[640px] flex-col gap-3">
                <Eyebrow>Features</Eyebrow>
                <H2>Everything a busy godown needs, nothing it doesn&apos;t</H2>
              </div>
              <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
                {FEATURES.map((f) => {
                  const Icon = f.icon;
                  return (
                    <div key={f.title} className="flex gap-4">
                      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-[10px] border border-ink-200 bg-white text-brand-700">
                        {Icon ? (
                          <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                        ) : (
                          <span className="text-[18px] font-semibold">₹</span>
                        )}
                      </span>
                      <div className="flex flex-col gap-1.5">
                        <h3 className="text-[16px] font-semibold text-ink-950">{f.title}</h3>
                        <p className="text-[15px] leading-[23px] text-ink-600">{f.text}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Modules / history */}
          <section
            id="modules"
            className="mx-auto flex max-w-[1200px] scroll-mt-20 flex-wrap items-center gap-14 px-4 py-16 md:px-8 md:py-24"
          >
            <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-5">
              <Eyebrow>Every change has a reason</Eyebrow>
              <H2>Open any item and see its whole story</H2>
              <p className="text-[17px] leading-[27px] text-ink-600">
                No more guessing why the count is off. Each line in the history links to the sale,
                purchase or transfer that caused it.
              </p>
              <ul className="flex flex-col gap-3">
                {[
                  "Five modules: Dashboard, Sales, Purchases, Stock, Reports",
                  "Godowns, Transfers, Customers and Suppliers alongside",
                  "Search and filters on every list, kept in the link you share",
                ].map((t) => (
                  <li key={t} className="flex gap-2.5 text-[15px] text-ink-700">
                    <CircleCheck
                      className="mt-0.5 size-[18px] shrink-0 text-brand-700"
                      aria-hidden
                    />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="min-w-0 flex-[1_1_520px] overflow-hidden rounded-lg border border-ink-200 bg-white shadow-[0_16px_40px_rgb(15_23_42/0.10)]">
              <div className="flex items-center gap-3 border-b border-ink-200 px-5 py-4">
                <div className="flex flex-1 flex-col">
                  <span className="text-[15px] font-semibold text-ink-950">
                    Non-stick Tawa 28cm
                  </span>
                  <span className="font-mono text-[12px] font-medium text-ink-500">GD-CW-014</span>
                </div>
                <span className="inline-flex h-[22px] items-center gap-1.5 rounded-full bg-warning-bg px-2 text-[12px] font-medium text-warning">
                  <TriangleAlert className="size-3" aria-hidden />
                  Low stock
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[14px]">
                  <thead>
                    <tr>
                      {["Date", "Type", "Change", "Balance", "Reference"].map((h, i) => (
                        <th
                          key={h}
                          scope="col"
                          className={cn(
                            "border-b border-ink-200 bg-ink-50 px-4 py-2.5 caption",
                            i === 2 || i === 3 ? "text-right" : "text-left",
                          )}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ["22 Nov", "Sale", "bg-info-bg text-info", -6, 3, "SO-1087"],
                      ["19 Nov", "Transfer out", "bg-neutral-bg text-neutral", -4, 9, "TR-0312"],
                      ["10 Nov", "Adjustment", "bg-warning-bg text-warning", -1, 25, "Damaged"],
                      ["4 Nov", "Purchase in", "bg-success-bg text-success", 20, 26, "PO-2036"],
                    ].map(([date, type, cls, qty, bal, ref], i, arr) => (
                      <tr
                        key={String(date)}
                        className={cn(i < arr.length - 1 && "border-b border-ink-100")}
                      >
                        <td className="px-4 py-3 whitespace-nowrap">{date}</td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              "inline-flex h-[22px] items-center rounded-full px-2 text-[12px] font-medium whitespace-nowrap",
                              cls as string,
                            )}
                          >
                            {type}
                          </span>
                        </td>
                        <td
                          className={cn(
                            "px-4 py-3 text-right font-semibold tabular-nums",
                            Number(qty) > 0 ? "text-success" : "text-danger",
                          )}
                        >
                          {Number(qty) > 0 ? `+${qty}` : `−${Math.abs(Number(qty))}`}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">{bal}</td>
                        <td className="px-4 py-3">
                          {ref === "Damaged" ? (
                            <span className="text-ink-500">{ref}</span>
                          ) : (
                            <span className="font-mono text-[13px] font-medium text-brand-700">
                              {ref}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* FAQ */}
          <section id="faq" className="scroll-mt-20 border-t border-ink-200 bg-ink-50">
            <div className="mx-auto flex max-w-[820px] flex-col gap-8 px-4 py-16 md:px-8 md:py-24">
              <H2 className="text-center">Questions</H2>
              <div className="rounded-lg border border-ink-200 bg-white px-5 shadow-xs md:px-6">
                {FAQ.map((f, i) => (
                  <details
                    key={f.q}
                    open={i === 0}
                    className={cn("group py-5", i < FAQ.length - 1 && "border-b border-ink-200")}
                  >
                    <summary className="flex cursor-pointer items-center justify-between gap-4 text-[16px] font-semibold text-ink-950">
                      {f.q}
                      <ChevronDown
                        className="size-5 shrink-0 text-ink-500 transition-transform group-open:rotate-180"
                        aria-hidden
                      />
                    </summary>
                    <p className="mt-3 text-[15px] leading-[23px] text-ink-600">{f.a}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>

          {/* CTA */}
          <section className="bg-ink-950">
            <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-8 px-4 py-16 md:px-8 md:py-20">
              <div className="flex max-w-[620px] flex-col gap-3">
                <h2 className="text-[30px] leading-[36px] font-bold tracking-[-0.025em] text-white md:text-[38px] md:leading-[44px]">
                  See it with real-looking data
                </h2>
                <p className="text-[17px] leading-[27px] text-ink-300">
                  Receive a delivery, invoice a customer, and watch your stock and dashboard update
                  in real time.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/dashboard"
                  className={cn(
                    btn,
                    "h-12 border-white bg-white px-[22px] text-[15px] text-ink-950 hover:bg-ink-100",
                  )}
                >
                  Open live demo
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
                {REPO_URL ? (
                  <a
                    href={REPO_URL}
                    className={cn(
                      btn,
                      "h-12 border-ink-700 bg-transparent px-[22px] text-[15px] text-white hover:bg-white/10",
                    )}
                  >
                    <GitHubIcon className="size-4" />
                    View on GitHub
                  </a>
                ) : null}
              </div>
            </div>
          </section>
        </main>

        <footer className="border-t border-[#1E293B] bg-ink-950">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-4 py-7 text-[13px] text-ink-400 md:px-8">
            <span className="flex items-center gap-2.5 font-semibold text-white">
              <LogoMark size={22} />
              Godown
            </span>
            <span>Built with Next.js and Tailwind CSS · Sample data only</span>
            <nav aria-label="Footer" className="flex gap-5">
              <a href="#features" className="text-ink-300 hover:text-white">
                Features
              </a>
              <a href="#faq" className="text-ink-300 hover:text-white">
                FAQ
              </a>
              {REPO_URL ? (
                <a href={REPO_URL} className="text-ink-300 hover:text-white">
                  GitHub
                </a>
              ) : (
                <Link href="/dashboard" className="text-ink-300 hover:text-white">
                  Demo
                </Link>
              )}
            </nav>
          </div>
        </footer>
      </div>
    </>
  );
}
