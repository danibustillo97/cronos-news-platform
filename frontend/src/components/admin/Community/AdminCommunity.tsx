"use client";

// Comunidad (admin): the reader-facing obligations that have legal deadlines.
// Today: habeas data requests (Ley 1581 — consultas 10 business days, reclamos
// 15) with the due date the backend computed, sorted by urgency. FAN ID, Rewards
// and moderation tools join this same section as those phases ship.

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { apiFetch } from "@/studio/lab/api-client";
import { HABEAS_KINDS, type HabeasKind } from "@/lib/dataPolicy";

interface DataRequest {
  id: string; email: string; kind: HabeasKind; message: string; status: "recibida" | "en_tramite" | "resuelta";
  due_at: string; response: string | null; created_at: string; resolved_at: string | null;
}

const STATUS_LABEL = { recibida: "Recibida", en_tramite: "En trámite", resuelta: "Resuelta" } as const;

function daysLeft(due: string): number {
  const end = new Date(`${due}T23:59:59`);
  return Math.ceil((end.getTime() - Date.now()) / 86_400_000);
}

export default function AdminCommunity() {
  const [requests, setRequests] = useState<DataRequest[] | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"open" | "all">("open");
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setError("");
    try {
      const response = await apiFetch("/api/admin/data-requests");
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(typeof body?.detail === "string" ? body.detail : `HTTP ${response.status}`);
      setRequests(body.requests);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar las solicitudes");
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const update = async (id: string, status: DataRequest["status"]) => {
    const response = await apiFetch(`/api/admin/data-requests/${id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, response: drafts[id] ?? null }),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) { toast.error(typeof body?.detail === "string" ? body.detail : "No se pudo actualizar"); return; }
    toast.success(status === "resuelta" ? "Solicitud resuelta" : "Solicitud en trámite");
    void load();
  };

  const shown = (requests ?? []).filter((r) => filter === "all" || r.status !== "resuelta");
  const overdue = (requests ?? []).filter((r) => r.status !== "resuelta" && daysLeft(r.due_at) < 0).length;

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 text-neutral-200 md:p-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-yellow-400">Comunidad</p>
        <h1 className="mt-1 text-2xl font-black text-white">Habeas data</h1>
        <p className="mt-1 text-sm text-neutral-400">
          Solicitudes de titulares (Ley 1581): consultas en máximo 10 días hábiles, reclamos en 15. Responde al correo del titular y registra aquí la respuesta enviada.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        {(["open", "all"] as const).map((f) => (
          <button key={f} type="button" onClick={() => setFilter(f)}
            className={`rounded-full px-3 py-1 font-medium ${filter === f ? "bg-yellow-400 text-black" : "bg-white/5 text-neutral-300 hover:bg-white/10"}`}>
            {f === "open" ? "Pendientes" : "Todas"}
          </button>
        ))}
        {overdue > 0 && <span className="rounded-full bg-red-600 px-3 py-1 text-xs font-bold text-white">{overdue} vencida(s)</span>}
        <button type="button" onClick={() => void load()} className="ml-auto text-xs text-neutral-400 underline">Actualizar</button>
      </div>

      {error && <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
      {requests && !shown.length && <p className="text-sm text-neutral-500">No hay solicitudes {filter === "open" ? "pendientes" : ""}.</p>}

      <ul className="space-y-3">
        {shown.map((r) => {
          const left = daysLeft(r.due_at);
          const urgent = r.status !== "resuelta" && left <= 2;
          return (
            <li key={r.id} className={`rounded-xl border p-4 ${urgent ? "border-red-500/50 bg-red-500/5" : "border-white/10 bg-white/[0.03]"}`}>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded bg-white/10 px-2 py-0.5 font-semibold text-white">{HABEAS_KINDS[r.kind]?.split(":")[0] ?? r.kind}</span>
                <span className="text-neutral-400">{r.email}</span>
                <span className="text-neutral-500">· recibida {new Date(r.created_at).toLocaleDateString("es-CO")}</span>
                <span className={`ml-auto font-semibold ${r.status === "resuelta" ? "text-emerald-400" : left < 0 ? "text-red-400" : urgent ? "text-amber-300" : "text-neutral-300"}`}>
                  {r.status === "resuelta" ? `Resuelta ${r.resolved_at ? new Date(r.resolved_at).toLocaleDateString("es-CO") : ""}` : left < 0 ? `Vencida hace ${-left} día(s)` : `Vence ${new Date(`${r.due_at}T12:00:00`).toLocaleDateString("es-CO")} (${left} día(s))`}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-neutral-200">{r.message}</p>
              {r.status === "resuelta" ? (
                r.response && <p className="mt-2 border-l-2 border-emerald-500/50 pl-3 text-sm text-neutral-400">{r.response}</p>
              ) : (
                <div className="mt-3 space-y-2">
                  <textarea rows={2} maxLength={4000} placeholder="Respuesta enviada al titular (obligatoria para resolver)"
                    value={drafts[r.id] ?? r.response ?? ""} onChange={(e) => setDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
                    className="w-full rounded-lg border border-white/10 bg-black/40 p-2 text-sm text-white outline-none focus:border-yellow-400" />
                  <div className="flex gap-2">
                    {r.status === "recibida" && <button type="button" onClick={() => void update(r.id, "en_tramite")} className="rounded-md bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20">Marcar en trámite</button>}
                    <button type="button" onClick={() => void update(r.id, "resuelta")} className="rounded-md bg-yellow-400 px-3 py-1.5 text-xs font-bold text-black hover:bg-yellow-300">Resolver</button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
