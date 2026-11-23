import type { Metadata } from "next";
import { ItemFormView } from "@/components/stock/item-form";

export const metadata: Metadata = { title: "Add item" };

export default function NewItemPage() {
  return <ItemFormView />;
}
