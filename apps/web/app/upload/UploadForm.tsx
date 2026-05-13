"use client";

import { useState } from "react";

export default function UploadForm() {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    const response = await fetch("/api/documents", {
      method: "POST",
      body: new FormData(event.currentTarget)
    });
    setPending(false);
    const body = await response.json();
    if (!response.ok) {
      setMessage(body.error ?? "No se pudo subir el documento.");
      return;
    }
    window.location.href = `/documents/${body.document.id}`;
  }

  return (
    <form onSubmit={submit} className="panel mx-auto grid max-w-2xl gap-5 p-6">
      <div>
        <h1 className="text-3xl font-black">Subir documento</h1>
        <p className="mt-1 text-[var(--muted)]">PDF o imagen privada; el procesamiento queda en cola.</p>
      </div>
      <div className="field">
        <label htmlFor="documentType">Tipo documental</label>
        <select id="documentType" name="documentType" required>
          <option value="invoice">Factura</option>
          <option value="resume">CV / Hoja de vida</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="file">Archivo</label>
        <input id="file" name="file" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" required />
      </div>
      {message ? <p className="text-sm font-bold text-[var(--danger)]">{message}</p> : null}
      <button className="btn" disabled={pending} type="submit">
        {pending ? "Subiendo..." : "Subir y procesar"}
      </button>
    </form>
  );
}
