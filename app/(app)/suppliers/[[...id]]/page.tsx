import type { Metadata } from "next";
import { SuppliersView } from "@/components/directory/parties-view";

export const metadata: Metadata = { title: "Suppliers" };

export default async function Page({ params }: { params: Promise<{ id?: string[] }> }) {
  const { id } = await params;
  return <SuppliersView id={id?.[0] ? decodeURIComponent(id[0]) : undefined} />;
}
