"use client";

import Link from "next/link";
import { useState } from "react";

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: form.get("email"),
        password: form.get("password")
      })
    });
    setPending(false);
    if (!response.ok) {
      const body = await response.json();
      setError(body.error ?? "No se pudo iniciar sesion.");
      return;
    }
    window.location.href = "/dashboard";
  }

  return (
    <main className="container grid min-h-screen place-items-center">
      <form onSubmit={submit} className="panel grid w-full max-w-md gap-5 p-6">
        <div>
          <h1 className="text-2xl font-black">DocuStruct AI</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">Ingreso seguro al workspace documental.</p>
        </div>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="field">
          <label htmlFor="password">Contrasena</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        {error ? <p className="text-sm font-bold text-[var(--danger)]">{error}</p> : null}
        <button className="btn" disabled={pending} type="submit">
          {pending ? "Ingresando..." : "Ingresar"}
        </button>
        <Link className="text-sm font-bold text-[var(--accent-strong)]" href="/register">
          Crear cuenta
        </Link>
      </form>
    </main>
  );
}
