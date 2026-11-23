import type { Metadata } from "next";
import { InvoicePrintView } from "@/components/sales/invoice-print";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return { title: `Invoice ${decodeURIComponent(id)}` };
}

export default async function InvoicePrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <InvoicePrintView id={decodeURIComponent(id)} />;
}
