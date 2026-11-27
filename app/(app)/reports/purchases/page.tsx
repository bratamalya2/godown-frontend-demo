import type { Metadata } from "next";
import { PurchasesReport } from "@/components/reports/purchases-report";

export const metadata: Metadata = { title: "Reports · Purchases" };

export default function PurchasesReportPage() {
  return <PurchasesReport />;
}
