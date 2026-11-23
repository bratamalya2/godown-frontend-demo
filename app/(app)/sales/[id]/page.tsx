import type { Metadata } from "next";
import { SalesDetailView } from "@/components/sales/sales-detail";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return { title: decodeURIComponent(id) };
}

export default async function SalePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SalesDetailView id={decodeURIComponent(id)} />;
}
