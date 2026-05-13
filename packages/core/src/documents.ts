import { z } from "zod";

export const documentTypes = ["invoice", "resume"] as const;
export const documentStatuses = [
  "uploaded",
  "extracting_text",
  "extracting_fields",
  "validation_failed",
  "needs_review",
  "approved",
  "rejected"
] as const;

export const documentTypeSchema = z.enum(documentTypes);
export const documentStatusSchema = z.enum(documentStatuses);

export type DocumentType = z.infer<typeof documentTypeSchema>;
export type DocumentStatus = z.infer<typeof documentStatusSchema>;

export type FieldKind = "string" | "number" | "date" | "array";

export type FieldDefinition = {
  key: string;
  label: string;
  kind: FieldKind;
  required: boolean;
};

export const schemaVersions: Record<DocumentType, string> = {
  invoice: "invoice.v1",
  resume: "resume.v1"
};

export const fieldDefinitions: Record<DocumentType, FieldDefinition[]> = {
  invoice: [
    { key: "invoiceNumber", label: "Numero de factura", kind: "string", required: true },
    { key: "issuedAt", label: "Fecha de emision", kind: "date", required: true },
    { key: "dueAt", label: "Fecha de vencimiento", kind: "date", required: false },
    { key: "supplier", label: "Proveedor", kind: "string", required: true },
    { key: "customer", label: "Cliente", kind: "string", required: true },
    { key: "taxId", label: "Identificacion fiscal", kind: "string", required: false },
    { key: "items", label: "Items", kind: "array", required: true },
    { key: "subtotal", label: "Subtotal", kind: "number", required: false },
    { key: "taxes", label: "Impuestos", kind: "number", required: false },
    { key: "total", label: "Total", kind: "number", required: true },
    { key: "currency", label: "Moneda", kind: "string", required: true },
    { key: "paymentTerms", label: "Terminos de pago", kind: "string", required: false }
  ],
  resume: [
    { key: "fullName", label: "Nombre completo", kind: "string", required: true },
    { key: "email", label: "Email", kind: "string", required: true },
    { key: "phone", label: "Telefono", kind: "string", required: false },
    { key: "location", label: "Ubicacion", kind: "string", required: false },
    { key: "professionalProfile", label: "Perfil profesional", kind: "string", required: false },
    { key: "workExperience", label: "Experiencia laboral", kind: "array", required: true },
    { key: "education", label: "Educacion", kind: "array", required: true },
    { key: "skills", label: "Habilidades", kind: "array", required: true },
    { key: "languages", label: "Idiomas", kind: "array", required: false },
    { key: "certifications", label: "Certificaciones", kind: "array", required: false },
    { key: "estimatedYearsExperience", label: "Anos de experiencia estimados", kind: "number", required: false }
  ]
};

export const extractedFieldSchema = z.object({
  value: z.unknown().nullable(),
  confidence: z.number().min(0).max(1),
  sourceText: z.string().max(1000).nullable().default(null),
  corrected: z.boolean().default(false),
  error: z.string().max(300).nullable().default(null)
});

export const extractionSchema = z.object({
  schemaVersion: z.string().min(1),
  documentType: documentTypeSchema,
  fields: z.record(z.string(), extractedFieldSchema),
  additionalData: z.record(z.string(), extractedFieldSchema).default({}),
  model: z.string().min(1),
  promptVersion: z.string().min(1),
  extractedAt: z.string().datetime(),
  rawModelResponse: z.string().max(30000).optional()
});

export type ExtractedField = z.infer<typeof extractedFieldSchema>;
export type Extraction = z.infer<typeof extractionSchema>;

export type ValidationIssue = {
  field: string;
  message: string;
  severity: "error" | "warning";
};

export function requiredFieldKeys(type: DocumentType) {
  return fieldDefinitions[type].filter((field) => field.required).map((field) => field.key);
}

export function isEmptyValue(value: unknown) {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim().length === 0;
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

function normalizeFieldValue(definition: FieldDefinition, field: ExtractedField): ExtractedField {
  if (definition.kind !== "date" || typeof field.value !== "string") return field;

  const value = field.value.trim();
  if (!value || value === "0000-00-00" || value.includes("DD/MM/YYYY")) {
    return {
      ...field,
      value: null,
      confidence: 0,
      error: field.error ?? "Fecha no disponible."
    };
  }

  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) {
    return {
      ...field,
      value: null,
      confidence: 0,
      error: field.error ?? "Fecha invalida."
    };
  }

  return field;
}

export function normalizeExtraction(input: unknown, expectedType: DocumentType, model: string): Extraction {
  const now = new Date().toISOString();
  const parsed = z
    .object({
      schemaVersion: z.string().optional(),
      documentType: documentTypeSchema.optional(),
      rawModelResponse: z.string().optional(),
      fields: z.record(z.string(), z.unknown()).default({}),
      additionalData: z.record(z.string(), z.unknown()).default({})
    })
    .parse(input);

  const fields: Record<string, ExtractedField> = {};
  for (const definition of fieldDefinitions[expectedType]) {
    const raw = parsed.fields[definition.key];
    const field =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? extractedFieldSchema.safeParse(raw)
        : extractedFieldSchema.safeParse({ value: raw ?? null, confidence: raw == null ? 0 : 0.5 });

    const parsedField = field.success
      ? field.data
      : {
          value: null,
          confidence: 0,
          sourceText: null,
          corrected: false,
          error: "El campo no cumple la estructura esperada."
        };

    fields[definition.key] = normalizeFieldValue(definition, parsedField);
  }

  const additionalData: Record<string, ExtractedField> = {};
  for (const [key, raw] of Object.entries(parsed.additionalData)) {
    if (Object.hasOwn(fields, key)) continue;
    const field =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? extractedFieldSchema.safeParse(raw)
        : extractedFieldSchema.safeParse({ value: raw ?? null, confidence: raw == null ? 0 : 0.5 });

    if (field.success) additionalData[key] = field.data;
  }

  return extractionSchema.parse({
    schemaVersion: parsed.schemaVersion ?? schemaVersions[expectedType],
    documentType: parsed.documentType ?? expectedType,
    fields,
    additionalData,
    model,
    promptVersion: "prompt.v1",
    extractedAt: now,
    rawModelResponse: typeof parsed.rawModelResponse === "string" ? parsed.rawModelResponse.slice(0, 30000) : undefined
  });
}

export function validateExtraction(type: DocumentType, extraction: Extraction): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (extraction.documentType !== type) {
    issues.push({
      field: "documentType",
      message: "El tipo de documento extraido no coincide con el tipo esperado.",
      severity: "error"
    });
  }

  for (const definition of fieldDefinitions[type]) {
    const field = extraction.fields[definition.key];

    if (!field) {
      if (definition.required) {
        issues.push({
          field: definition.key,
          message: "Campo requerido faltante.",
          severity: "error"
        });
      }
      continue;
    }

    const empty = isEmptyValue(field.value);

    if (!definition.required && empty) {
      continue;
    }

    if (definition.required && empty) {
      issues.push({
        field: definition.key,
        message: field.error ?? "Campo requerido faltante.",
        severity: "error"
      });
      continue;
    }

    if (field.error) {
      issues.push({ field: definition.key, message: field.error, severity: definition.required ? "error" : "warning" });
      continue;
    }

    if (!empty && field.confidence < 0.65 && !field.corrected) {
      issues.push({
        field: definition.key,
        message: "Confianza baja; requiere revision humana.",
        severity: "warning"
      });
    }
  }

  return issues;
}

export function canApprove(type: DocumentType, extraction: Extraction) {
  return validateExtraction(type, extraction).every((issue) => issue.severity !== "error");
}

export function applyFieldCorrections(extraction: Extraction, corrections: Record<string, unknown>) {
  const fields = { ...extraction.fields };
  for (const [key, value] of Object.entries(corrections)) {
    if (!Object.hasOwn(fields, key)) continue;
    fields[key] = {
      ...fields[key],
      value,
      confidence: 1,
      corrected: true,
      error: null
    };
  }

  return extractionSchema.parse({
    ...extraction,
    fields
  });
}
