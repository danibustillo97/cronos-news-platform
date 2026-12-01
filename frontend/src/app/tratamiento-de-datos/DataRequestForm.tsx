"use client";

// Habeas data request form (Ley 1581 arts. 14–15). Works without an account:
// the answer goes to the email written here. The backend stores the request
// with its legal due date and rate-limits by email.

import { useState } from "react";
import { HABEAS_KINDS, type HabeasKind } from "@/lib/dataPolicy";
import { apiFetch } from "@/studio/lab/api-client";

export default function DataRequestForm() {
  const [email, setEmail] = useState("");
  const [kind, setKind] = useState<HabeasKind>("consulta");
  const [message, setMessage] = useState("");
  const [state, setState] = useState<{ status: "idle" | "sending" | "done" | "error"; text?: string }>({ status: "idle" });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState({ status: "sending" });
    try {
      const response = await apiFetch("/api/fan/data-requests", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, kind, message }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(typeof body?.detail === "string" ? body.detail : "No pudimos registrar tu solicitud. Escríbenos al correo indicado.");
      const due = body?.dueAt ? new Date(`${body.dueAt}T12:00:00`).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" }) : null;
      setState({ status: "done", text: `Recibimos tu solicitud. Te responderemos a ${email}${due ? ` a más tardar el ${due}` : ""}.` });
      setMessage("");
    } catch (err) {
      setState({ status: "error", text: err instanceof Error ? err.message : "Error inesperado" });
    }
  };

  return (
    <form onSubmit={submit} className="mt-4 space-y-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-5">
      <p className="font-bold text-neutral-900">Formulario de habeas data</p>
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-neutral-800">Tu correo (te responderemos ahí)</span>
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254}
          className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-neutral-900 outline-none focus:border-neutral-900" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-neutral-800">Tipo de solicitud</span>
        <select value={kind} onChange={(e) => setKind(e.target.value as HabeasKind)}
          className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-neutral-900">
          {(Object.keys(HABEAS_KINDS) as HabeasKind[]).map((k) => <option key={k} value={k}>{HABEAS_KINDS[k]}</option>)}
        </select>
      </label>
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-neutral-800">Cuéntanos tu solicitud</span>
        <textarea required minLength={10} maxLength={2000} rows={4} value={message} onChange={(e) => setMessage(e.target.value)}
          className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-neutral-900 outline-none focus:border-neutral-900" />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={state.status === "sending"}
          className="rounded-full bg-neutral-900 px-5 py-2 text-sm font-bold text-white hover:bg-neutral-700 disabled:opacity-50">
          {state.status === "sending" ? "Enviando…" : "Enviar solicitud"}
        </button>
        {state.text && <p role="status" className={`text-sm ${state.status === "error" ? "text-red-600" : "text-emerald-700"}`}>{state.text}</p>}
      </div>
    </form>
  );
}
