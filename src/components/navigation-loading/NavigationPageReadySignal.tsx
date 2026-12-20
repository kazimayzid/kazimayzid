"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useNavigationLoading } from "./NavigationLoadingContext";

export default function NavigationPageReadySignal() {
  const { pageReady } = useNavigationLoading();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();

  useEffect(() => {
    pageReady(window.location.href);
  }, [pageReady, pathname, search]);

  return null;
}
