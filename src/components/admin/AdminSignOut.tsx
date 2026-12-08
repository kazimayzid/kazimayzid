"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";

export default function AdminSignOut() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  async function signOut() {
    setPending(true);
    setError(false);
    try {
      const result = await authClient.signOut({});
      if (result.error) {
        setError(true);
        return;
      }
      router.replace("/admin/login");
      router.refresh();
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }
  return <div>
    <button type="button" disabled={pending} onClick={() => void signOut()} className="hud-button min-h-10 px-3 text-xs">{pending ? "SIGNING OUT…" : "LOGOUT"}</button>
    {error && <p role="alert" className="mt-2 text-xs text-red-300">Sign-out could not be completed. Try again.</p>}
  </div>;
}
