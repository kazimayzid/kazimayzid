import { Suspense } from "react";
import NavigationPageReadySignal from "./NavigationPageReadySignal";

/** Place at the end of a route's rendered tree to mark its committed page as ready. */
export default function NavigationPageReady() {
  return <Suspense fallback={null}><NavigationPageReadySignal /></Suspense>;
}
