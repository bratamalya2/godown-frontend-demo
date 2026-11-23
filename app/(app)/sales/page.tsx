import type { Metadata } from "next";
import { SalesListView } from "@/components/sales/sales-list";

export const metadata: Metadata = { title: "Sales orders" };

export default function SalesPage() {
  return <SalesListView />;
}
