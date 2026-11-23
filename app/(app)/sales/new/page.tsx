import type { Metadata } from "next";
import { NewSaleView } from "@/components/sales/sales-form";

export const metadata: Metadata = { title: "New sales order" };

export default function NewSalePage() {
  return <NewSaleView />;
}
