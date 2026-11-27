import type { Metadata } from "next";
import { StockReport } from "@/components/reports/stock-report";

export const metadata: Metadata = { title: "Reports · Stock" };

export default function StockReportPage() {
  return <StockReport />;
}
