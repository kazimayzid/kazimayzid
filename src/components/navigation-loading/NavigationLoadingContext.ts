"use client";

import { createContext, useContext } from "react";

export type NavigationLoadingContextValue = {
  overlayPresent: boolean;
  pageReady: (committedHref: string) => void;
};

export const NavigationLoadingContext = createContext<NavigationLoadingContextValue | null>(null);

export function useNavigationLoading() {
  const context = useContext(NavigationLoadingContext);
  if (!context) throw new Error("Navigation loading components must be rendered inside NavigationLoadingProvider.");
  return context;
}
