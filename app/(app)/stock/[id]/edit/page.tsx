import type { Metadata } from "next";
import { ItemFormView } from "@/components/stock/item-form";

export const metadata: Metadata = { title: "Edit item" };

export default async function EditItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ItemFormView id={decodeURIComponent(id)} />;
}
