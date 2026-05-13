"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { DocumentStatus } from "@docustruct/core";
import { formatDateTime } from "@/lib/dates";

const activeStatuses = new Set<DocumentStatus>(["uploaded", "extracting_text", "extracting_fields"]);

const labels: Record<DocumentStatus, string> = {
  uploaded: "En cola de procesamiento",
  extracting_text: "Extrayendo texto del documento",
  extracting_fields: "Consultando OpenRouter y validando campos",
  validation_failed: "Procesamiento fallido",
  needs_review: "Extraccion lista para revision",
  approved: "Documento aprobado",
  rejected: "Documento rechazado"
};

const steps: Array<{ status: DocumentStatus; label: string }> = [
  { status: "uploaded", label: "Cola" },
  { status: "extracting_text", label: "Texto/OCR" },
  { status: "extracting_fields", label: "IA" },
  { status: "needs_review", label: "Revision" },
  { status: "approved", label: "Aprobado" }
];

function stepState(current: DocumentStatus, step: DocumentStatus) {
  const currentIndex = steps.findIndex((item) => item.status === current);
  const stepIndex = steps.findIndex((item) => item.status === step);
  if (current === "validation_failed" || current === "rejected") return "idle";
  if (stepIndex < currentIndex) return "done";
  if (stepIndex === currentIndex) return "active";
  return "idle";
}

export default function ProcessingStatus({
  documentId,
  status,
  processingError,
  updatedAt
}: {
  documentId: string;
  status: DocumentStatus;
  processingError?: string | null;
  updatedAt?: string | null;
}) {
  const router = useRouter();

  useEffect(() => {
    if (!activeStatuses.has(status)) return;
    const interval = window.setInterval(() => router.refresh(), 3000);
    return () => window.clearInterval(interval);
  }, [router, status]);

  return (
    <div className="panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-black">Procesamiento</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">{labels[status]}</p>
        </div>
        {activeStatuses.has(status) ? <span className="processing-dot" aria-label="Procesando" /> : null}
      </div>

      <div className="mt-4 grid grid-cols-5 gap-2">
        {steps.map((step) => (
          <div key={step.status} className={`process-step ${stepState(status, step.status)}`}>
            <span />
            <p>{step.label}</p>
          </div>
        ))}
      </div>

      {processingError ? (
        <p className="mt-4 rounded-md border border-[rgba(255,107,107,0.35)] bg-[rgba(255,107,107,0.12)] p-3 text-sm text-[#ffc2c2]">
          {processingError}
        </p>
      ) : null}

      {status === "validation_failed" ? (
        <button
          className="btn secondary mt-4"
          onClick={async () => {
            const response = await fetch(`/api/documents/${documentId}/process`, { method: "POST" });
            if (!response.ok) {
              const body = await response.json().catch(() => ({ error: "No se pudo reintentar la extraccion." }));
              window.alert(body.error ?? "No se pudo reintentar la extraccion.");
              return;
            }
            router.refresh();
          }}
          type="button"
        >
          Reintentar extraccion
        </button>
      ) : null}

      {updatedAt ? (
        <p className="mt-3 text-xs text-[var(--muted)]" suppressHydrationWarning>
          Ultima actualizacion: {formatDateTime(updatedAt)}
        </p>
      ) : null}
    </div>
  );
}
