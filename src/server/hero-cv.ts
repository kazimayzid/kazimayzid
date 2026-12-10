import "server-only";

export const DEFAULT_CV_MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const HARD_CV_MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export function getCvMaxUploadBytes() {
  const configured = Number(process.env.CV_MAX_UPLOAD_BYTES);
  return Number.isSafeInteger(configured) && configured >= 1024 && configured <= HARD_CV_MAX_UPLOAD_BYTES
    ? configured
    : DEFAULT_CV_MAX_UPLOAD_BYTES;
}

export function isPdfFile(fileName: string, mimeType: string, bytes: Uint8Array) {
  const extensionMatches = /\.pdf$/i.test(fileName.trim());
  const mimeMatches = mimeType.toLowerCase() === "application/pdf";
  const signatureMatches = bytes.length >= 5 &&
    bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
  return extensionMatches && mimeMatches && signatureMatches;
}

export function isPrivateHeroCvStorageKey(storageKey: string) {
  return /^admin\/[a-zA-Z0-9_-]+\/cv\/[a-zA-Z0-9-]+\.pdf$/i.test(storageKey);
}
