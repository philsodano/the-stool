import { notFound } from "next/navigation";
import { AdminConsole } from "../console";
import { SECTIONS, type SectionKey } from "../sections";

export default async function Page({ params }: { params: Promise<{ section?: string[] }> }) {
  const { section } = await params;
  const key = (section?.[0] ?? "overview") as SectionKey;
  if ((section?.length ?? 0) > 1 || !SECTIONS.some((s) => s.key === key)) notFound();
  return <AdminConsole section={key} />;
}
