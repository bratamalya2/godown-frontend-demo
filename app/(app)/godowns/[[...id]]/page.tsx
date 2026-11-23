import type { Metadata } from "next";
import { GodownsView } from "@/components/directory/godowns-view";

export const metadata: Metadata = { title: "Godowns" };

export default async function Page({ params }: { params: Promise<{ id?: string[] }> }) {
  const { id } = await params;
  return <GodownsView id={id?.[0] ? decodeURIComponent(id[0]) : undefined} />;
}
