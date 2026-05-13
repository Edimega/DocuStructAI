"use client";

import { useMemo, useState } from "react";
import { type DocumentStatus, type DocumentType, type Extraction, fieldDefinitions } from "@docustruct/core";

type ValidationIssue = {
  field: string;
  message: string;
  severity: "error" | "warning";
};

function toEditable(value: unknown) {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value) || typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}

function parseEditable(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return value;
    }
  }
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  return value;
}

function summaryFields(documentType: DocumentType) {
  if (documentType === "invoice") {
    return [
      { key: "invoiceNumber", label: "Factura" },
      { key: "total", label: "Total" },
      { key: "currency", label: "Moneda" },
      { key: "supplier", label: "Proveedor" },
      { key: "customer", label: "Cliente" },
      { key: "items", label: "Items" }
    ];
  }

  return [
    { key: "fullName", label: "Nombre" },
    { key: "email", label: "Email" },
    { key: "estimatedYearsExperience", label: "Experiencia" },
    { key: "skills", label: "Habilidades" },
    { key: "workExperience", label: "Experiencia laboral" },
    { key: "education", label: "Educacion" }
  ];
}

function formatSummaryValue(key: string, value: unknown) {
  if (value === null || value === undefined || value === "") return "No disponible";
  if (key === "items" && Array.isArray(value)) return `${value.length} item${value.length === 1 ? "" : "s"}`;
  if (Array.isArray(value)) return value.slice(0, 3).map((item) => (typeof item === "string" ? item : JSON.stringify(item))).join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export default function ReviewForm({
  documentId,
  documentType,
  status,
  extraction,
  validationIssues
}: {
  documentId: string;
  documentType: DocumentType;
  status: DocumentStatus;
  extraction: Extraction | null;
  validationIssues: ValidationIssue[];
}) {
  const definitions = fieldDefinitions[documentType];
  const initialValues = useMemo(
    () =>
      Object.fromEntries(
        definitions.map((definition) => [
          definition.key,
          toEditable(extraction?.fields[definition.key]?.value ?? null)
        ])
      ),
    [definitions, extraction]
  );
  const [values, setValues] = useState<Record<string, string>>(initialValues);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function saveCorrections() {
    setPending(true);
    setMessage(null);
    const response = await fetch(`/api/documents/${documentId}/review`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        corrections: Object.fromEntries(Object.entries(values).map(([key, value]) => [key, parseEditable(value)]))
      })
    });
    setPending(false);
    if (!response.ok) {
      const body = await response.json();
      setMessage(body.error ?? "No se pudieron guardar los cambios.");
      return;
    }
    window.location.reload();
  }

  async function decision(action: "approve" | "reject") {
    setPending(true);
    setMessage(null);
    const response = await fetch(`/api/documents/${documentId}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action })
    });
    setPending(false);
    if (!response.ok) {
      const body = await response.json();
      setMessage(body.error ?? "No se pudo completar la accion.");
      return;
    }
    window.location.reload();
  }

  if (!extraction) {
    return (
      <div className="panel p-4">
        <h2 className="font-black">Extraccion</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          El worker aun no ha producido una extraccion estructurada para revisar.
        </p>
      </div>
    );
  }

  return (
    <div className="panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-black">Datos extraidos</h2>
          <p className="text-sm text-[var(--muted)]">
            {extraction.model} · {extraction.schemaVersion}
          </p>
        </div>
        {status === "approved" ? (
          <div className="flex gap-2">
            <a className="btn secondary" href={`/api/documents/${documentId}/export?format=json`}>
              JSON
            </a>
            <a className="btn secondary" href={`/api/documents/${documentId}/export?format=csv`}>
              CSV
            </a>
          </div>
        ) : null}
      </div>

      {validationIssues.length > 0 ? (
        <div className="my-4 grid gap-2">
          {validationIssues.map((issue, index) => (
            <p key={`${issue.field}-${index}`} className="rounded-md bg-white/5 p-2 text-sm text-[var(--warning)]">
              <strong>{issue.field}:</strong> {issue.message}
            </p>
          ))}
        </div>
      ) : null}

      <section className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {summaryFields(documentType).map((item) => {
          const field = extraction.fields[item.key];
          const available = field && !field.error && field.value !== null && field.value !== "";
          return (
            <div key={item.key} className="rounded-lg border border-[var(--line)] bg-white/5 p-3">
              <p className="text-xs font-bold uppercase text-[var(--muted)]">{item.label}</p>
              <p className="mt-2 break-words text-lg font-black">{formatSummaryValue(item.key, field?.value)}</p>
              <p className={`mt-2 text-xs ${available ? "text-[var(--accent-strong)]" : "text-[var(--muted)]"}`}>
                {available ? `Confianza ${Math.round((field?.confidence ?? 0) * 100)}%` : field?.error ?? "No detectado"}
              </p>
            </div>
          );
        })}
      </section>

      {extraction.rawModelResponse ? (
        <details className="mt-4 rounded-md border border-[var(--line)] bg-white/5 p-3">
          <summary className="cursor-pointer text-sm font-bold text-[var(--accent-strong)]">
            Ver respuesta cruda del modelo
          </summary>
          <pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap text-xs text-[var(--muted)]">
            {extraction.rawModelResponse}
          </pre>
        </details>
      ) : null}

      {Object.keys(extraction.additionalData).length > 0 ? (
        <details className="mt-4 rounded-md border border-[var(--line)] bg-white/5 p-3" open>
          <summary className="cursor-pointer text-sm font-bold text-[var(--accent-strong)]">
            Datos adicionales extraidos
          </summary>
          <div className="mt-3 grid gap-3">
            {Object.entries(extraction.additionalData).map(([key, field]) => (
              <div key={key} className="rounded-md bg-black/20 p-3 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <strong>{key}</strong>
                  <span className="text-[var(--muted)]">confianza {Math.round(field.confidence * 100)}%</span>
                </div>
                <p className="mt-2 text-[var(--foreground)]">{toEditable(field.value)}</p>
                {field.sourceText ? <p className="mt-2 text-xs text-[var(--muted)]">{field.sourceText}</p> : null}
              </div>
            ))}
          </div>
        </details>
      ) : null}

      <div className="mt-4 grid gap-4">
        {definitions.map((definition) => {
          const field = extraction.fields[definition.key];
          return (
            <div key={definition.key} className="field">
              <label htmlFor={definition.key}>
                {definition.label} {definition.required ? "*" : ""} · confianza{" "}
                {Math.round((field?.confidence ?? 0) * 100)}%
              </label>
              <textarea
                id={definition.key}
                rows={definition.kind === "array" ? 5 : 2}
                value={values[definition.key] ?? ""}
                onChange={(event) => setValues((current) => ({ ...current, [definition.key]: event.target.value }))}
                disabled={status === "approved"}
              />
            </div>
          );
        })}
      </div>

      {message ? <p className="mt-4 text-sm font-bold text-[var(--danger)]">{message}</p> : null}

      {status !== "approved" ? (
        <div className="mt-5 flex flex-wrap gap-2">
          <button className="btn secondary" disabled={pending} onClick={saveCorrections} type="button">
            Guardar correcciones
          </button>
          <button className="btn" disabled={pending} onClick={() => decision("approve")} type="button">
            Aprobar
          </button>
          <button className="btn danger" disabled={pending} onClick={() => decision("reject")} type="button">
            Rechazar
          </button>
        </div>
      ) : null}
    </div>
  );
}
