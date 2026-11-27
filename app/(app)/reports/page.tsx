import type { Metadata } from "next";
import { SalesReport } from "@/components/reports/sales-report";

export const metadata: Metadata = { title: "Reports · Sales" };

export default function ReportsPage() {
  return <SalesReport />;
}
