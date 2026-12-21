"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { authClient } from "@/lib/auth/client";
import AsyncActionContent from "@/components/ui/AsyncActionContent";
import { useAdminNavigation } from "@/components/admin/AdminHUD";

export default function AdminSignOut() {
  const router = useRouter();
  const startNavigation = useAdminNavigation();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const pendingRef = useRef(false);
  async function signOut() {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    setError(false);
    try {
      const result = await authClient.signOut({});
      if (result.error) {
        setError(true);
        return;
      }
      startNavigation("/admin/login");
      router.replace("/admin/login");
      router.refresh();
    } catch {
      setError(true);
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }
  return <div>
    <button type="button" disabled={pending} aria-busy={pending || undefined} onClick={() => void signOut()} className="hud-button min-h-10 px-3 text-xs"><AsyncActionContent pending={pending} pendingLabel="SIGNING OUT…">LOGOUT</AsyncActionContent></button>
    {error && <p role="alert" className="mt-2 text-xs text-red-300">Sign-out could not be completed. Try again.</p>}
  </div>;
}
