"use client";

import Link from "next/link";
import { useState } from "react";

export default function RegisterPage() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        organizationName: form.get("organizationName"),
        name: form.get("name"),
        email: form.get("email"),
        password: form.get("password")
      })
    });
    setPending(false);
    if (!response.ok) {
      const body = await response.json();
      setError(body.error ?? "No se pudo crear la cuenta.");
      return;
    }
    window.location.href = "/dashboard";
  }

  return (
    <main className="container grid min-h-screen place-items-center">
      <form onSubmit={submit} className="panel grid w-full max-w-md gap-5 p-6">
        <div>
          <h1 className="text-2xl font-black">Crear workspace</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">Cada workspace aisla usuarios, documentos y exportaciones.</p>
        </div>
        <div className="field">
          <label htmlFor="organizationName">Organizacion</label>
          <input id="organizationName" name="organizationName" required />
        </div>
        <div className="field">
          <label htmlFor="name">Nombre</label>
          <input id="name" name="name" required />
        </div>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="field">
          <label htmlFor="password">Contrasena</label>
          <input id="password" name="password" type="password" minLength={10} autoComplete="new-password" required />
        </div>
        {error ? <p className="text-sm font-bold text-[var(--danger)]">{error}</p> : null}
        <button className="btn" disabled={pending} type="submit">
          {pending ? "Creando..." : "Crear cuenta"}
        </button>
        <Link className="text-sm font-bold text-[var(--accent-strong)]" href="/login">
          Ya tengo cuenta
        </Link>
      </form>
    </main>
  );
}
