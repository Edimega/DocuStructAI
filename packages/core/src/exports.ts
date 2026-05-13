import { type DocumentType, type Extraction, fieldDefinitions } from "./documents";
import { preventCsvFormulaInjection } from "./security";

function scalarToExport(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value) || typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function csvEscape(value: string) {
  const protectedValue = preventCsvFormulaInjection(value);
  return `"${protectedValue.replace(/"/g, '""')}"`;
}

export function extractionToPlainObject(type: DocumentType, extraction: Extraction) {
  return {
    ...Object.fromEntries(
      fieldDefinitions[type].map((field) => [field.key, extraction.fields[field.key]?.value ?? null])
    ),
    additionalData: Object.fromEntries(
      Object.entries(extraction.additionalData).map(([key, field]) => [key, field.value])
    )
  };
}

export function extractionToCsv(type: DocumentType, extraction: Extraction) {
  const definitions = fieldDefinitions[type];
  const header = [...definitions.map((field) => field.key), "additionalData"].map(csvEscape).join(",");
  const values = [
    ...definitions.map((field) => scalarToExport(extraction.fields[field.key]?.value)),
    scalarToExport(Object.fromEntries(Object.entries(extraction.additionalData).map(([key, field]) => [key, field.value])))
  ]
    .map(csvEscape)
    .join(",");
  return `${header}\n${values}\n`;
}
