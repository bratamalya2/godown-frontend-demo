import type { Metadata } from "next";
import { StockListView } from "@/components/stock/stock-list";

export const metadata: Metadata = { title: "Stock" };

export default function StockPage() {
  return <StockListView />;
}
