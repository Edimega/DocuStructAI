"use client";

import { useEffect, useRef, useState } from "react";

export default function DeleteDocumentButton({
  documentId,
  documentName,
  redirectTo = "/dashboard",
  compact = false
}: {
  documentId: string;
  documentName?: string;
  redirectTo?: string;
  compact?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const deleteRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();

    function keydown(event: KeyboardEvent) {
      if (event.key === "Escape" && !pending) {
        setOpen(false);
        openerRef.current?.focus();
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = [cancelRef.current, deleteRef.current].filter(Boolean) as HTMLButtonElement[];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [open, pending]);

  function closeModal() {
    if (pending) return;
    setOpen(false);
    setError(null);
    openerRef.current?.focus();
  }

  async function deleteDocument() {
    setPending(true);
    setError(null);
    const response = await fetch(`/api/documents/${documentId}`, {
      method: "DELETE"
    });
    setPending(false);

    if (!response.ok) {
      const body = await response.json().catch(() => ({ error: "No se pudo eliminar el documento." }));
      setError(body.error ?? "No se pudo eliminar el documento.");
      return;
    }

    window.location.href = redirectTo;
  }

  return (
    <>
      <button className="btn danger" disabled={pending} onClick={() => setOpen(true)} ref={openerRef} type="button">
        {compact ? "Eliminar" : "Eliminar documento"}
      </button>

      {open ? (
        <div className="modal-backdrop" onMouseDown={closeModal} role="presentation">
          <section
            aria-describedby={`delete-description-${documentId}`}
            aria-labelledby={`delete-title-${documentId}`}
            aria-modal="true"
            className="modal-panel"
            onMouseDown={(event) => event.stopPropagation()}
            role="alertdialog"
          >
            <div>
              <p className="text-sm font-bold text-[var(--danger)]">Accion irreversible</p>
              <h2 className="mt-2 text-xl font-black" id={`delete-title-${documentId}`}>
                Eliminar documento
              </h2>
              <p className="mt-3 text-sm leading-6 text-[var(--foreground)]" id={`delete-description-${documentId}`}>
                Esta accion eliminara permanentemente{documentName ? ` "${documentName}"` : " este documento"}.
              </p>
              <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                Se eliminaran el archivo original, los datos extraidos, las validaciones y el historial asociado. Esta
                accion no se puede deshacer.
              </p>
            </div>

            {error ? (
              <p className="rounded-md border border-[rgba(255,107,107,0.35)] bg-[rgba(255,107,107,0.12)] p-3 text-sm text-[#ffc2c2]">
                {error}
              </p>
            ) : null}

            <div className="flex flex-wrap justify-end gap-2">
              <button className="btn secondary" disabled={pending} onClick={closeModal} ref={cancelRef} type="button">
                Cancelar
              </button>
              <button className="btn danger" disabled={pending} onClick={deleteDocument} ref={deleteRef} type="button">
                {pending ? "Eliminando..." : "Eliminar documento"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
