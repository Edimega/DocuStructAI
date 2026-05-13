import { type DocumentType, fieldDefinitions } from "./documents";

export type GroundTruthRecord = {
  id: string;
  documentType: DocumentType;
  expected: Record<string, unknown>;
  actual: Record<string, unknown>;
};

export function normalizeComparable(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.trim().toLowerCase();
  return JSON.stringify(value);
}

export function scoreRecord(record: GroundTruthRecord) {
  const fields = fieldDefinitions[record.documentType];
  let exact = 0;
  let missing = 0;
  let invented = 0;

  for (const field of fields) {
    const expected = normalizeComparable(record.expected[field.key]);
    const actual = normalizeComparable(record.actual[field.key]);
    if (!actual && expected) missing += 1;
    if (actual && !expected) invented += 1;
    if (actual && expected && actual === expected) exact += 1;
  }

  return {
    id: record.id,
    documentType: record.documentType,
    fieldCount: fields.length,
    exact,
    missing,
    invented,
    accuracy: fields.length === 0 ? 0 : exact / fields.length
  };
}
