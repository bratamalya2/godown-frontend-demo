import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], weight: ["500"] });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
  ? process.env.NEXT_PUBLIC_SITE_URL
  : process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Godown — inventory for traders with more than one godown", template: "%s · Godown" },
  description:
    "Godown connects your purchases, sales and stock. Receive a purchase order and stock goes up. Invoice a customer and it goes down.",
  openGraph: {
    title: "Godown",
    description: "Know what's in every godown before you sell it.",
    images: ["/logo.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#0F766E",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" className={`${geistSans.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body>
        {children}
        <Toaster
          position="bottom-right"
          duration={4000}
          toastOptions={{
            classNames: {
              toast:
                "!rounded-[12px] !border !border-ink-200 !shadow-md !font-sans !text-[14px] !text-ink-700",
              title: "!text-ink-950 !font-medium",
              description: "!text-ink-500",
              actionButton: "!bg-brand-700 !text-white",
            },
          }}
        />
      </body>
    </html>
  );
}
