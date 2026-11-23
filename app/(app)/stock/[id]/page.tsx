import type { Metadata } from "next";
import { ItemDetailView } from "@/components/stock/item-detail";

export const metadata: Metadata = { title: "Item" };

export default async function ItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ItemDetailView id={decodeURIComponent(id)} />;
}
