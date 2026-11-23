import type { Metadata } from "next";
import { PurchaseDetailView } from "@/components/purchases/purchase-detail";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return { title: decodeURIComponent(id) };
}

export default async function PurchasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PurchaseDetailView id={decodeURIComponent(id)} />;
}
