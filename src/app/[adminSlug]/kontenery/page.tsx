import { KonteneryAdmin } from "./KonteneryAdmin";

export const metadata = { title: "Kontenery w sklepie" };
export const dynamic = "force-dynamic";

export default function KonteneryPage() {
  return <KonteneryAdmin />;
}
