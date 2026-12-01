"use client";

// Editorial engine panel: reads the story, proposes the visuals that kind of
// story needs, and checks the ones already in it. The journalist decides:
// every suggestion opens the studio (review, edit, insert) or is dismissed.

import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Sparkles, X } from "lucide-react";
import { getSpec, validateVisuals, visualFromSource, type VisualKind } from "@/lib/visual-engine";
import { CONTEXT_LABEL, suggestVisuals, type Extracted, type StoryContext } from "@/lib/visual-engine/intel";

export default function VisualAdvisor({ title, excerpt, paragraphs, charts, chartBlockIds, look, onCreate, onEdit, onClose }: {
  title: string;
  /** This story's visual identity (frame + colours), already applied to the preview. */
  look?: { skin: string; colors: [string, string]; fromTeams: boolean; teams?: { name: string; logo: string }[] };
  excerpt: string;
  paragraphs: string[];
  /** Fence sources of the visuals in the article, in order. */
  charts: string[];
  chartBlockIds: string[];
  onCreate: (kind: VisualKind | null, prefill?: Extracted) => void;
  onEdit: (blockId: string) => void;
  onClose: () => void;
}) {
  const [override, setOverride] = useState<StoryContext | null>(null);
  const [dismissed, setDismissed] = useState<Set<VisualKind>>(new Set());
  const present = useMemo(() => charts.map((c) => visualFromSource(c)?.kind).filter((k): k is VisualKind => !!k), [charts]);
  const { read, suggestions, note } = useMemo(
    () => suggestVisuals({ title, excerpt, paragraphs }, present, override ?? undefined),
    [title, excerpt, paragraphs, present, override],
  );
  const issues = useMemo(() => validateVisuals(charts), [charts]);
  const visible = suggestions.filter((s) => !dismissed.has(s.kind));

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/40 font-sans" onClick={onClose}>
      <aside className="h-full w-full overflow-y-auto overscroll-contain bg-white shadow-2xl sm:max-w-md" onClick={(e) => e.stopPropagation()} aria-label="Motor visual">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-neutral-100 bg-white px-4 py-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-neutral-900"><Sparkles size={15} className="text-yellow-500" /> Motor visual</p>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="-mr-2 rounded-full p-2 text-neutral-400 hover:text-neutral-900"><X size={18} /></button>
        </div>

        <section className="border-b border-neutral-100 px-4 py-4">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-neutral-400">Tipo de noticia</p>
          <div className="mt-1.5 flex items-center gap-2">
            <select value={read.context} onChange={(e) => setOverride(e.target.value as StoryContext)}
              className="rounded-lg border border-neutral-300 px-2 py-1.5 text-sm font-semibold text-neutral-900">
              {(Object.keys(CONTEXT_LABEL) as StoryContext[]).map((c) => <option key={c} value={c}>{CONTEXT_LABEL[c]}</option>)}
            </select>
            {!override && <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${read.confidence === "alta" ? "bg-emerald-100 text-emerald-800" : read.confidence === "media" ? "bg-amber-100 text-amber-800" : "bg-neutral-100 text-neutral-600"}`}>confianza {read.confidence}</span>}
          </div>
          {!override && read.signals.length > 0 && <p className="mt-1.5 text-[11px] text-neutral-500">Señales: {read.signals.map((s) => `«${s}»`).join(", ")}</p>}
          {note && <p className="mt-2 rounded-lg bg-neutral-50 px-3 py-2 text-[11.5px] text-neutral-700">{note}</p>}
          {look && (
            <p className="mt-2 flex items-center gap-2 text-[11.5px] text-neutral-600">
              <span className="flex" aria-hidden>
                <span className="h-3 w-3 rounded-full ring-2 ring-white" style={{ background: look.colors[0] }} />
                <span className="-ml-1 h-3 w-3 rounded-full ring-2 ring-white" style={{ background: look.colors[1] }} />
              </span>
              Diseño propio: <b className="font-semibold text-neutral-900">{look.skin}</b> · {look.fromTeams ? "colores de los equipos" : "colores del tipo de noticia"}
            </p>
          )}
          {look?.teams && look.teams.length > 0 && (
            <p className="mt-1.5 flex flex-wrap items-center gap-2 text-[11.5px] text-neutral-600">
              {look.teams.map((t) => (
                // eslint-disable-next-line @next/next/no-img-element
                <span key={t.name} className="inline-flex items-center gap-1 rounded-full bg-neutral-50 px-2 py-0.5"><img src={t.logo} alt="" width={14} height={14} className="h-3.5 w-3.5 object-contain" />{t.name}</span>
              ))}
              <span className="text-neutral-400">escudos en los gráficos</span>
            </p>
          )}
        </section>

        <section className="border-b border-neutral-100 px-4 py-4">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-neutral-400">Visuales que pide esta historia</p>
          <ul className="mt-2 space-y-2">
            {visible.map((s) => {
              const spec = getSpec(s.kind);
              return (
                <li key={s.kind} className="rounded-xl border border-neutral-200 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-neutral-900">{spec.label}</p>
                      <p className="text-[11.5px] leading-snug text-neutral-500">{s.why}</p>
                    </div>
                    {s.status !== "ya" && (
                      <button type="button" onClick={() => setDismissed((d) => new Set(d).add(s.kind))} aria-label={`Descartar ${spec.label}`} className="rounded p-1 text-neutral-300 hover:text-neutral-700"><X size={14} /></button>
                    )}
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    {s.status === "ya" && <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-emerald-700"><CheckCircle2 size={13} /> Ya está en la noticia</span>}
                    {s.status === "listo" && (
                      <>
                        <button type="button" onClick={() => onCreate(s.kind, s.prefill)} className="rounded-md bg-yellow-400 px-2.5 py-1.5 text-[11.5px] font-bold text-black">Revisar e insertar</button>
                        <span className="text-[11px] text-neutral-500">{s.prefill!.rows.length} fila(s) tomadas del texto</span>
                      </>
                    )}
                    {s.status === "datos" && (
                      <>
                        <button type="button" onClick={() => onCreate(s.kind)} className="rounded-md border border-neutral-300 px-2.5 py-1.5 text-[11.5px] font-semibold text-neutral-800">Crear con datos</button>
                        <span className="text-[11px] text-neutral-500">El texto no trae estos datos</span>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
            {!visible.length && <li className="text-[12px] text-neutral-500">Descartaste todas las sugerencias.</li>}
          </ul>
          <button type="button" onClick={() => onCreate(null)} className="mt-3 text-[12px] font-medium text-neutral-700 underline underline-offset-2">Otro visual…</button>
        </section>

        <section className="px-4 py-4">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-neutral-400">Revisión de los {charts.length} visual(es)</p>
          {!charts.length && <p className="mt-2 text-[12px] text-neutral-500">La noticia aún no tiene visuales.</p>}
          {charts.length > 0 && !issues.length && <p className="mt-2 inline-flex items-center gap-1.5 text-[12px] text-emerald-700"><CheckCircle2 size={14} /> Todos tienen procedencia y datos coherentes.</p>}
          <ul className="mt-2 space-y-1.5">
            {issues.map((issue, i) => (
              <li key={i} className={`flex items-start justify-between gap-2 rounded-lg px-3 py-2 text-[11.5px] ${issue.level === "error" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>
                <span><AlertTriangle size={12} className="mr-1 inline" /><b>{issue.label}:</b> {issue.message}</span>
                {chartBlockIds[issue.index] && <button type="button" onClick={() => onEdit(chartBlockIds[issue.index])} className="shrink-0 font-semibold underline">Editar</button>}
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </div>
  );
}
