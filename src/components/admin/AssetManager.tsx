"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import AsyncActionContent from "@/components/ui/AsyncActionContent";

type Asset = { key: string; size: number; lastModified: string | null };

export default function AssetManager({ email }: { email: string }) {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [removingKeys, setRemovingKeys] = useState<Set<string>>(new Set());
  const uploadPendingRef = useRef(false);
  const removingKeysRef = useRef(new Set<string>());

  const refresh = useCallback(async () => {
    const response = await fetch("/api/admin/assets", { cache: "no-store" });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(result.error ?? "Could not load uploads.");
    }
    const result = (await response.json()) as { assets: Asset[] };
    setAssets(result.assets);
  }, []);

  useEffect(() => {
    void refresh().catch((error: unknown) =>
      setMessage(error instanceof Error ? error.message : "Could not load uploads."),
    );
  }, [refresh]);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (uploadPendingRef.current) return;
    uploadPendingRef.current = true;
    setPending(true);
    setMessage("");
    const formElement = event.currentTarget;
    try {
      const response = await fetch("/api/admin/assets", {
        method: "POST",
        body: new FormData(formElement),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Upload failed.");
      formElement.reset();
      setMessage("Upload complete.");
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      uploadPendingRef.current = false;
      setPending(false);
    }
  }

  async function remove(key: string) {
    if (removingKeysRef.current.has(key)) return;
    removingKeysRef.current.add(key);
    setRemovingKeys((current) => new Set(current).add(key));
    setMessage("");
    try {
      const response = await fetch("/api/admin/assets", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error ?? "Delete failed.");
      }
      setMessage("Upload deleted.");
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Delete failed.");
    } finally {
      removingKeysRef.current.delete(key);
      setRemovingKeys((current) => {
        const next = new Set(current);
        next.delete(key);
        return next;
      });
    }
  }

  return (
    <section className="hud-panel hud-panel-elevated w-full rounded-2xl p-5 md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="hud-muted text-[10px] font-bold tracking-[.2em]">PRIVATE STORAGE</p>
          <h2 className="hud-display mt-2 text-lg">MEDIA LIBRARY</h2>
          <p className="hud-muted mt-2 text-sm">Signed in as {email}. Files are private to this account.</p>
        </div>
        <Link href="/admin/dashboard" className="hud-link text-sm text-cyan-200 underline-offset-4 hover:underline">Return to command center →</Link>
      </div>

      <form onSubmit={upload} className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex-1 space-y-2 text-sm text-cyan-50">
          <span>Upload an image or PDF (max 10 MB)</span>
          <input name="file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required className="hud-file-control block w-full text-sm" />
        </label>
        <button disabled={pending} aria-busy={pending || undefined} className="hud-button">
          <AsyncActionContent pending={pending} pendingLabel="UPLOADING…">UPLOAD PRIVATELY</AsyncActionContent>
        </button>
      </form>

      {message && <p role="status" aria-live="polite" className="mt-4 text-sm text-cyan-100">{message}</p>}

      <ul className="hud-asset-list mt-8">
        {assets.map((asset) => (
          <li key={asset.key} className="hud-asset-row flex flex-wrap items-center justify-between gap-3 py-3 text-sm text-cyan-50">
            <span className="min-w-0 flex-1 break-all">{asset.key.split("/").at(-1)} <span className="hud-muted">({Math.ceil(asset.size / 1024)} KB)</span></span>
            <div className="flex gap-3">
              <a href={`/api/admin/assets?key=${encodeURIComponent(asset.key)}`} target="_blank" rel="noreferrer" className="text-cyan-200 underline">Open</a>
              <button type="button" disabled={removingKeys.has(asset.key)} aria-busy={removingKeys.has(asset.key) || undefined} onClick={() => void remove(asset.key)} className="text-rose-300 underline"><AsyncActionContent pending={removingKeys.has(asset.key)} pendingLabel="Deleting…">Delete</AsyncActionContent></button>
            </div>
          </li>
        ))}
        {assets.length === 0 && <li className="hud-muted py-3 text-sm">No uploads yet.</li>}
      </ul>
    </section>
  );
}
