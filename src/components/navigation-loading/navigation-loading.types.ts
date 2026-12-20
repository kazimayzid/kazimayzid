export type NavigationLoadingSession = {
  id: number;
  targetRoute: string;
  sourceRoute: string;
  supersededRoutes: readonly string[];
  startedAt: number;
  ready: boolean;
};
