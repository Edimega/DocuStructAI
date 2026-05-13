import { extname } from "node:path";

export const allowedMimeTypes = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp"
]);

export const allowedExtensions = new Set([".pdf", ".png", ".jpg", ".jpeg", ".webp"]);

export function sanitizeFilename(filename: string) {
  const normalized = filename.normalize("NFKD").replace(/[^\w.\- ]+/g, "");
  const compact = normalized.trim().replace(/\s+/g, "-").slice(0, 120);
  return compact.length > 0 ? compact : "document";
}

export function assertSafeUpload(input: {
  originalName: string;
  detectedMime: string | undefined;
  size: number;
  maxBytes: number;
}) {
  const extension = extname(input.originalName).toLowerCase();
  if (input.size <= 0) {
    throw new Error("El archivo esta vacio.");
  }
  if (input.size > input.maxBytes) {
    throw new Error(`El archivo supera el limite de ${input.maxBytes} bytes.`);
  }
  if (!allowedExtensions.has(extension)) {
    throw new Error("Extension no permitida.");
  }
  if (!input.detectedMime || !allowedMimeTypes.has(input.detectedMime)) {
    throw new Error("MIME real no permitido.");
  }
}

export function preventCsvFormulaInjection(value: string) {
  return /^[=+\-@]/.test(value) ? `'${value}` : value;
}
