export function userAssetPrefix(userId: string): string {
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, "_");
  return `admin/${safeId}/`;
}
