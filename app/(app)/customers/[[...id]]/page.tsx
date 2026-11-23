import type { Metadata } from "next";
import { CustomersView } from "@/components/directory/parties-view";

export const metadata: Metadata = { title: "Customers" };

export default async function Page({ params }: { params: Promise<{ id?: string[] }> }) {
  const { id } = await params;
  return <CustomersView id={id?.[0] ? decodeURIComponent(id[0]) : undefined} />;
}
