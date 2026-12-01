"use client";

// NEXUS Visual Studio: create or edit one visual without writing code.
// Pick a kind (grouped by editorial family), fill a grid (or paste rows from
// a spreadsheet), state where the data comes from, and see the REAL portal
// rendering — interactive, at phone / tablet / desktop width — before it
// goes into the article. Nothing is saved until the data parses.

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Check, ClipboardCopy, ClipboardPaste, Monitor, Plus, Smartphone, Tablet, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import DOMPurify from "isomorphic-dompurify";
import PlayerDataPicker from "./PlayerDataPicker";
import PlayerPhotoPicker from "./PlayerPhotoPicker";
import {
  BASIS_LABEL, FAMILY_LABEL, getSpec, listSpecs, parseVisual, renderVisual, validateVisual, visualFromSource, visualSource,
  type Basis, type Family, type Visual, type VisualKind, type VisualSpec,
} from "@/lib/visual-engine";

export interface StudioSeed {
  /** Existing fence source (editing). */
  source?: string;
  kind?: VisualKind;
  title?: string;
  rows?: string[][];
  /** Where the seed rows came from, shown to the editor. */
  origin?: string;
}

const WIDTHS = { movil: 375, tablet: 720, escritorio: 860 } as const;
type Device = keyof typeof WIDTHS;
const FAMILY_ORDER: Family[] = ["sintesis", "partido", "rendimiento", "historia", "contexto", "tactica", "lector"];

function seedState(seed: StudioSeed): { kind: VisualKind | null; title: string; rows: string[][]; source: string; basis: Basis } {
  const v = seed.source ? visualFromSource(seed.source) : null;
  if (v) return { kind: v.kind, title: v.title, rows: v.rows.map((r) => [...r]), source: v.source ?? "", basis: v.basis ?? "fuente" };
  return { kind: seed.kind ?? null, title: seed.title ?? "", rows: seed.rows?.map((r) => [...r]) ?? [], source: "", basis: "fuente" };
}

/** Spreadsheet (tabs) or "a | b" lines -> rows. */
function pastedRows(text: string): string[][] {
  return text.replace(/\r/g, "").split("\n").map((l) => l.trim()).filter(Boolean)
    .map((l) => (l.includes("\t") ? l.split("\t") : l.split("|")).map((c) => c.trim()));
}

const FENCE = /^:::\s*([a-záéíóúñ]+)[^\n]*\n[\s\S]*?\n\s*:::\s*$/im;

/** The ChatGPT prompt for one visual: kind, format, rules and the article as the only data source. */
function visualPrompt(spec: VisualSpec, title: string, context?: string): string {
  return [
    `Eres editor de datos de NEXUS (medio deportivo). Arma UN gráfico tipo «${spec.label}»: ${spec.purpose}.`,
    "",
    "Devuelve SOLO este bloque, en un bloque de código, sin texto antes ni después:",
    `:::${spec.kind} ${title || spec.exampleTitle}`.trimEnd(),
    ...spec.example.map((r) => r.join(" | ")),
    "Fuente: medio u organismo de donde salen los datos",
    ":::",
    "",
    `Columnas: ${spec.columns.join(" | ")}.${spec.rule ? ` ${spec.rule}.` : ""}`,
    "Reglas: los valores de ejemplo son marcadores, nunca los copies. Solo datos reales que aparezcan en la noticia o en una fuente confirmada; si falta un dato, quita la fila. Nada de cifras aproximadas ni inventadas.",
    "La última línea antes de ::: es la procedencia: «Oficial: …» (club/liga/federación), «Fuente: …» (medio u organismo) o «Cálculo: …» (con qué datos lo calculaste).",
    ...(context ? ["", "NOTICIA:", context.slice(0, 6000)] : []),
  ].join("\n");
}

export default function VisualStudio({ seed, context, onSave, onClose, uploadImage }: {
  seed: StudioSeed;
  /** Article text: the data source the visual prompt hands to ChatGPT. */
  context?: string;
  onSave: (html: string, visual: Visual) => void;
  onClose: () => void;
  /** Uploads an image to the article's storage and returns its public URL (player cutouts). */
  uploadImage?: (blob: Blob, name: string) => Promise<string>;
}) {
  const init = useMemo(() => seedState(seed), [seed]);
  const [kind, setKind] = useState<VisualKind | null>(init.kind);
  const [title, setTitle] = useState(init.title);
  const [rows, setRows] = useState<string[][]>(init.rows);
  const [source, setSource] = useState(init.source);
  const [basis, setBasis] = useState<Basis>(init.basis);
  const [device, setDevice] = useState<Device>("movil");
  const [mode, setMode] = useState<"tabla" | "texto">("tabla");
  const [text, setText] = useState("");
  const spec = kind ? getSpec(kind) : null;

  const width = spec ? Math.max(spec.columns.length, ...rows.map((r) => r.length), 1) : 1;
  const visual = useMemo(() => {
    if (!kind) return null;
    const lines = rows.filter((r) => r.some((c) => c.trim())).map((r) => r.map((c) => c.replace(/\|/g, "/").trim()).join(" | "));
    if (source.trim()) lines.push(`${basis === "oficial" ? "Oficial" : basis === "calculo" ? "Cálculo" : "Fuente"}: ${source.trim()}`);
    return parseVisual(kind, title, lines);
  }, [kind, title, rows, source, basis]);
  const warnings = useMemo(() => (visual ? validateVisual(visual) : []), [visual]);
  const html = useMemo(() => (visual ? DOMPurify.sanitize(renderVisual(visual), { USE_PROFILES: { html: true, svg: true, svgFilters: true } }) : ""), [visual]);

  // The preview is the real reader experience: same CSS, same reader layer.
  const previewRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = previewRef.current;
    if (!el || !html) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    void import("@/lib/visual-engine/interact").then(({ enhanceVisuals }) => { if (!cancelled) stop = enhanceVisuals(el); });
    return () => { cancelled = true; stop?.(); };
  }, [html, device]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const pick = (k: VisualKind) => {
    const s = getSpec(k);
    setKind(k);
    if (!rows.length) setRows(s.example.map((r) => r.map(() => "")));
    if (!title && s.needsSides) setTitle("");
  };
  const setCell = (r: number, c: number, value: string) => setRows((prev) => prev.map((row, i) => {
    if (i !== r) return row;
    const next = [...row];
    while (next.length <= c) next.push("");
    next[c] = value;
    return next;
  }));
  const moveRow = (r: number, d: -1 | 1) => setRows((prev) => {
    const next = [...prev];
    const t = r + d;
    if (t < 0 || t >= next.length) return prev;
    [next[r], next[t]] = [next[t], next[r]];
    return next;
  });
  /** Paste: a whole :::visual block (from ChatGPT) or bare rows (spreadsheet / "a | b"). */
  const applyPasted = (raw: string): boolean => {
    const text = raw.replace(/\r/g, "").replace(/```[a-z]*\n?/gi, "");
    const fence = text.match(FENCE);
    const v = fence ? visualFromSource(fence[0].trim()) : null;
    if (v) {
      setKind(v.kind); setTitle(v.title); setRows(v.rows.map((r) => [...r]));
      if (v.source) { setSource(v.source); setBasis(v.basis ?? "fuente"); }
      setMode("tabla");
      toast.success(`«${getSpec(v.kind).label}» listo con ${v.rows.length} fila(s)`);
      return true;
    }
    if (!kind) return false;
    const pasted = pastedRows(text).filter((r) => !/^:::/.test(r[0] ?? ""));
    const prov = pasted.findIndex((r) => /^(fuente|oficial|c[aá]lculo)\s*:/i.test(r[0] ?? ""));
    if (prov >= 0) {
      const [word, ...rest] = pasted[prov][0].split(":");
      const w = word.trim().toLowerCase();
      setBasis(w.startsWith("ofi") ? "oficial" : w.startsWith("c") ? "calculo" : "fuente");
      setSource(rest.join(":").trim());
      pasted.splice(prov, 1);
    }
    if (!pasted.length) return false;
    setRows(pasted); setMode("tabla");
    toast.success(`${pasted.length} fila(s) pegadas`);
    return true;
  };
  /** A ::: block built from real player data: replaces the grid quietly (no toast per season change). */
  const applyFence = (fence: string) => {
    const v = visualFromSource(fence);
    if (!v) return;
    const isPhoto = (r: string[]) => /^(foto|imagen|recorte)/i.test((r[0] ?? "").trim());
    setKind(v.kind); setTitle(v.title);
    // The player photo the editor uploaded survives a change of player data or season.
    setRows((prev) => { const photo = prev.find(isPhoto); const next = v.rows.map((r) => [...r]); return photo && !next.some(isPhoto) ? [photo, ...next] : next; });
    if (v.source) { setSource(v.source); setBasis(v.basis ?? "fuente"); }
    setMode("tabla");
  };
  const pasteClipboard = async () => {
    let text = "";
    try { text = await navigator.clipboard.readText(); } catch { toast.error("El navegador no dejó leer el portapapeles: usa «Pegar / texto» y Ctrl+V."); return; }
    if (!text.trim() || !applyPasted(text)) toast.error(kind ? "No encontré filas en el portapapeles." : "No encontré un bloque :::visual en el portapapeles. Elige un tipo y copia su prompt.");
  };
  const copyPrompt = async () => {
    if (!spec) return;
    try {
      await navigator.clipboard.writeText(visualPrompt(spec, title, context));
      toast.success("Prompt copiado. Pégalo en ChatGPT, copia su respuesta y pulsa «Pegar».");
    } catch { toast.error("El navegador no dejó copiar. Prueba de nuevo con la pestaña activa."); }
  };

  const toText = () => { setText(rows.map((r) => r.join(" | ")).join("\n")); setMode("texto"); };
  const fromText = () => { setRows(pastedRows(text)); setMode("tabla"); };

  const specs = listSpecs();
  const placeholder = (r: number, c: number) => spec?.example[r % spec.example.length]?.[c] ?? spec?.columns[c] ?? "";

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/60 font-sans sm:p-4" onClick={onClose}>
      <div className="flex h-full w-full max-w-6xl flex-col overflow-hidden bg-white shadow-2xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Estudio de visuales">
        <header className="flex items-center justify-between gap-3 border-b border-neutral-100 px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-neutral-900">{spec ? `${spec.label}` : "Nuevo visual"}<span className="ml-2 text-[11px] font-normal text-neutral-500">Motor visual NEXUS</span></p>
            {spec && <p className="truncate text-[11.5px] text-neutral-500">{spec.purpose}</p>}
          </div>
          <div className="flex items-center gap-1.5">
            {spec && (
              <button type="button" onClick={() => void copyPrompt()} title="Copia un prompt para que ChatGPT arme este gráfico con los datos de la noticia"
                className="inline-flex items-center gap-1.5 rounded-md border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50">
                <ClipboardCopy size={13} /> <span className="hidden sm:inline">Copiar prompt</span>
              </button>
            )}
            <button type="button" onClick={() => void pasteClipboard()} title="Pega la respuesta de ChatGPT (bloque :::) o filas de una hoja de cálculo"
              className="inline-flex items-center gap-1.5 rounded-md bg-neutral-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-neutral-700">
              <ClipboardPaste size={13} /> Pegar
            </button>
            {spec && !seed.source && (
              <button type="button" onClick={() => setKind(null)} className="rounded-md px-2.5 py-1.5 text-xs text-neutral-600 hover:bg-neutral-100">Cambiar tipo</button>
            )}
            <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-full p-2 text-neutral-400 hover:text-neutral-900"><X size={18} /></button>
          </div>
        </header>

        {!spec ? (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            <p className="mb-4 text-[12.5px] text-neutral-600">¿Ya tienes el bloque <code>:::</code> de ChatGPT? Pulsa «Pegar» arriba. Si no, elige qué quieres explicar. Cada visual se construye con datos reales y se publica como gráfico nativo (indexable, accesible y animado).</p>
            {FAMILY_ORDER.map((family) => {
              const items = specs.filter((s) => s.family === family);
              if (!items.length) return null;
              return (
                <section key={family} className="mb-5">
                  <h4 className="mb-2 text-[10.5px] font-bold uppercase tracking-[0.16em] text-neutral-400">{FAMILY_LABEL[family]}</h4>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {items.map((s) => (
                      <button key={s.kind} type="button" onClick={() => pick(s.kind)}
                        className="rounded-xl border border-neutral-200 p-3 text-left transition-colors hover:border-yellow-400 hover:bg-yellow-50/40">
                        <span className="block text-sm font-semibold text-neutral-900">{s.label}</span>
                        <span className="mt-0.5 block text-[11.5px] leading-snug text-neutral-500">{s.purpose}</span>
                        {s.interaction && <span className="mt-1.5 block text-[10.5px] font-medium text-amber-700">Interactivo: {s.interaction}</span>}
                      </button>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            {/* Data */}
            <div className="min-h-0 overflow-y-auto border-b border-neutral-100 p-4 lg:border-b-0 lg:border-r">
              {seed.origin && <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-[11.5px] text-amber-800">{seed.origin}</p>}
              {(spec.kind === "ficha" || spec.kind === "comparativa") && <PlayerDataPicker mode={spec.kind} onFence={applyFence} />}
              {spec.kind === "ficha" && uploadImage && (
                <PlayerPhotoPicker
                  current={rows.find((r) => /^(foto|imagen|recorte)/i.test((r[0] ?? "").trim()))?.[1] ?? null}
                  upload={uploadImage}
                  onChange={(url) => setRows((prev) => {
                    const rest = prev.filter((r) => !/^(foto|imagen|recorte)/i.test((r[0] ?? "").trim()));
                    return url ? [["Foto", url], ...rest] : rest;
                  })}
                />
              )}
              <label className="block text-[11.5px] font-medium text-neutral-600">Título {spec.needsSides && <span className="text-neutral-400">(«A vs B»)</span>}
                <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={spec.exampleTitle || "Opcional"}
                  className="mt-1 w-full rounded-lg border border-neutral-300 px-2.5 py-2 text-sm outline-none focus:border-yellow-400" />
              </label>

              <div className="mt-4 flex items-center justify-between">
                <span className="text-[11.5px] font-medium text-neutral-600">Datos</span>
                <div className="flex rounded-md border border-neutral-200 p-0.5 text-[11px]">
                  <button type="button" onClick={() => (mode === "texto" ? fromText() : undefined)} className={`rounded px-2 py-1 ${mode === "tabla" ? "bg-neutral-900 text-white" : "text-neutral-600"}`}>Tabla</button>
                  <button type="button" onClick={() => (mode === "tabla" ? toText() : undefined)} className={`rounded px-2 py-1 ${mode === "texto" ? "bg-neutral-900 text-white" : "text-neutral-600"}`}>Pegar / texto</button>
                </div>
              </div>
              {spec.rule && <p className="mt-1 text-[11px] leading-snug text-neutral-500">{spec.rule}</p>}

              {mode === "texto" ? (
                <div className="mt-2">
                  <textarea value={text} onChange={(e) => setText(e.target.value)} rows={10} spellCheck={false}
                    placeholder={spec.example.map((r) => r.join(" | ")).join("\n")}
                    className="w-full rounded-lg border border-neutral-300 p-2.5 font-mono text-[12px] outline-none focus:border-yellow-400" />
                  <p className="mt-1 text-[11px] text-neutral-500">Una fila por línea, columnas separadas por «|» o pegadas desde una hoja de cálculo.</p>
                  <button type="button" onClick={fromText} className="mt-2 rounded-md bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-white">Usar estas filas</button>
                </div>
              ) : (
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full border-separate border-spacing-y-1 text-[12.5px]">
                    <thead>
                      <tr>{Array.from({ length: width }, (_, c) => <th key={c} className="px-1 text-left text-[10.5px] font-semibold text-neutral-400">{spec.columns[c] ?? `Col. ${c + 1}`}</th>)}<th /></tr>
                    </thead>
                    <tbody>
                      {rows.map((row, r) => (
                        <tr key={r}>
                          {Array.from({ length: width }, (_, c) => (
                            <td key={c} className="px-0.5">
                              <input value={row[c] ?? ""} onChange={(e) => setCell(r, c, e.target.value)} placeholder={placeholder(r, c)} aria-label={`${spec.columns[c] ?? `Columna ${c + 1}`}, fila ${r + 1}`}
                                className="w-full min-w-[4.5rem] rounded-md border border-neutral-200 px-2 py-1.5 outline-none placeholder:text-neutral-300 focus:border-yellow-400" />
                            </td>
                          ))}
                          <td className="whitespace-nowrap pl-1">
                            <button type="button" onClick={() => moveRow(r, -1)} aria-label="Subir fila" className="p-1 text-neutral-400 hover:text-neutral-800"><ArrowUp size={13} /></button>
                            <button type="button" onClick={() => moveRow(r, 1)} aria-label="Bajar fila" className="p-1 text-neutral-400 hover:text-neutral-800"><ArrowDown size={13} /></button>
                            <button type="button" onClick={() => setRows((p) => p.filter((_, i) => i !== r))} aria-label="Quitar fila" className="p-1 text-neutral-400 hover:text-red-600"><Trash2 size={13} /></button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="mt-1 flex gap-2">
                    <button type="button" onClick={() => setRows((p) => [...p, Array.from({ length: width }, () => "")])} className="inline-flex items-center gap-1 rounded-md border border-dashed border-neutral-300 px-2.5 py-1.5 text-[11.5px] text-neutral-600 hover:border-neutral-500"><Plus size={12} /> Fila</button>
                    {(kind === "tabla" || kind === "evolucion") && width < 6 && (
                      <button type="button" onClick={() => setRows((p) => p.map((r) => [...r, ...Array.from({ length: width + 1 - r.length }, () => "")]))} className="inline-flex items-center gap-1 rounded-md border border-dashed border-neutral-300 px-2.5 py-1.5 text-[11.5px] text-neutral-600 hover:border-neutral-500"><Plus size={12} /> Columna</button>
                    )}
                  </div>
                </div>
              )}

              <fieldset className="mt-5">
                <legend className="text-[11.5px] font-medium text-neutral-600">Procedencia de los datos</legend>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {(["oficial", "fuente", "calculo"] as Basis[]).map((b) => (
                    <button key={b} type="button" onClick={() => setBasis(b)} aria-pressed={basis === b}
                      className={`rounded-full border px-3 py-1 text-[11.5px] font-medium ${basis === b ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200 text-neutral-600"}`}>
                      {BASIS_LABEL[b]}
                    </button>
                  ))}
                </div>
                <input value={source} onChange={(e) => setSource(e.target.value)}
                  placeholder={basis === "oficial" ? "Club, liga o federación que lo confirma" : basis === "calculo" ? "Con qué datos y de dónde (p. ej. «con datos de Opta»)" : "Medio u organismo (p. ej. Opta, Dimayor)"}
                  className="mt-2 w-full rounded-lg border border-neutral-300 px-2.5 py-2 text-sm outline-none focus:border-yellow-400" />
                <p className="mt-1 text-[11px] text-neutral-500">El lector ve la procedencia en el pie del gráfico. Nada de cifras sin origen.</p>
              </fieldset>

              <div className="mt-4 space-y-1">
                {!visual && <p className="rounded-lg bg-red-50 px-3 py-2 text-[11.5px] text-red-700">Faltan datos válidos para este visual{spec.minRows && spec.minRows > 1 ? ` (mínimo ${spec.minRows} filas)` : ""}. {spec.rule ?? ""}</p>}
                {warnings.map((w) => <p key={w} className="rounded-lg bg-amber-50 px-3 py-2 text-[11.5px] text-amber-800">⚠ {w}</p>)}
              </div>
            </div>

            {/* Preview */}
            <div className="flex min-h-0 flex-col bg-neutral-50">
              <div className="flex items-center justify-between gap-2 border-b border-neutral-100 px-4 py-2">
                <span className="text-[11px] font-medium text-neutral-500">Vista previa real{spec.interaction ? " · interactiva" : ""}</span>
                <div className="flex rounded-md border border-neutral-200 bg-white p-0.5">
                  {([["movil", Smartphone], ["tablet", Tablet], ["escritorio", Monitor]] as const).map(([d, Icon]) => (
                    <button key={d} type="button" onClick={() => setDevice(d)} aria-pressed={device === d} aria-label={d} title={`${d} (${WIDTHS[d]} px)`}
                      className={`rounded p-1.5 ${device === d ? "bg-neutral-900 text-white" : "text-neutral-500"}`}><Icon size={14} /></button>
                  ))}
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-auto p-4">
                <div className="mx-auto bg-white px-3 py-1 shadow-sm ring-1 ring-neutral-200 transition-[width] duration-300" style={{ width: WIDTHS[device], maxWidth: "100%" }}>
                  {html
                    ? <div key={html + device} ref={previewRef} className="article-content max-w-none" dangerouslySetInnerHTML={{ __html: html }} />
                    : <p className="py-16 text-center text-[12px] text-neutral-400">La vista previa aparece cuando los datos se pueden dibujar.</p>}
                </div>
                {spec.interaction && <p className="mx-auto mt-3 max-w-md text-center text-[11px] text-neutral-500">Lector: {spec.interaction}</p>}
              </div>
            </div>
          </div>
        )}

        {spec && (
          <footer className="flex items-center justify-between gap-2 border-t border-neutral-100 px-4 py-3">
            <code className="hidden max-w-[50%] truncate text-[10.5px] text-neutral-400 sm:block">{visual ? visualSource(visual).split("\n")[0] : ""}</code>
            <div className="ml-auto flex gap-2">
              <button type="button" onClick={onClose} className="rounded-md px-3 py-2 text-xs text-neutral-500">Cancelar</button>
              <button type="button" disabled={!visual} onClick={() => visual && onSave(renderVisual(visual), visual)}
                className="inline-flex items-center gap-1.5 rounded-md bg-yellow-400 px-4 py-2 text-xs font-bold text-black disabled:opacity-40">
                <Check size={13} /> {seed.source ? "Guardar cambios" : "Insertar en la noticia"}
              </button>
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}
