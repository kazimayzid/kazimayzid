import AssetManager from "@/components/admin/AssetManager";
import { requireAdmin } from "@/server/admin";

export const dynamic = "force-dynamic";

export default async function AdminAssetsPage() {
  const { email } = await requireAdmin();
  return (
    <main className="mx-auto w-full max-w-6xl pt-7"><AssetManager email={email} /></main>
  );
}
