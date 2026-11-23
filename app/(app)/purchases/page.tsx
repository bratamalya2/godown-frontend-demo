import type { Metadata } from "next";
import { PurchaseListView } from "@/components/purchases/purchase-list";

export const metadata: Metadata = { title: "Purchase orders" };

export default function PurchasesPage() {
  return <PurchaseListView />;
}
