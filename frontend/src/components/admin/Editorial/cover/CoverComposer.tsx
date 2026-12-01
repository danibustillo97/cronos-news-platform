"use client";

// "Portada con escudos": the scene (AI or a real photo) + the OFFICIAL crests
// + the EXACT headline, composed by NEXUS and saved as the story's cover.

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Download, Loader2, Upload, X } from "lucide-react";
import { loadAssets, ImageAssets } from "../reels/media";
import { sideTones, type Team } from "@/lib/visual-engine/teams";
import { COVER_H, COVER_W, drawCover } from "./compose";

function forStage(hex: string): string {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  let [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  for (let i = 0; i < 10 && (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.45; i += 1) { r += (255 - r) * 0.18; g += (255 - g) * 0.18; b += (255 - b) * 0.18; }
  return `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
}

export default function CoverComposer({ currentUrl, teams, headline: initialHeadline, chip, onUse, onClose }: {
  currentUrl: string | null;
  teams: Team[];
  headline: string;
  chip: string;
  /** Saves the composed PNG as the cover. `ai`: the background was AI-generated (caption disclosure). */
  onUse: (file: File, meta: { alt: string; ai: boolean }) => Promise<void>;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [headline, setHeadline] = useState(initialHeadline);
  const [bgUrl, setBgUrl] = useState<string | null>(currentUrl);
  const [crests, setCrests] = useState(teams.length > 0);
  const [ai, setAi] = useState(true);
  const [assets, setAssets] = useState(() => new ImageAssets(new Map()));
  const [busy, setBusy] = useState(false);
  const accent = useMemo(() => { const [a] = sideTones(teams[0] ?? null, teams[1] ?? null); return a ? forStage(a.fill) : "#facc15"; }, [teams]);
  const urls = useMemo(() => [bgUrl, ...teams.slice(0, 2).map((t) => t.logo)].filter((u): u is string => !!u), [bgUrl, teams]);

  useEffect(() => {
    let alive = true;
    void loadAssets(urls, assets).then((a) => { if (alive) setAssets(a); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urls.join("|")]);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    drawCover(ctx, {
      background: assets.get(bgUrl),
      headline: headline || " ",
      teams: teams.slice(0, 2).map((t) => ({ name: t.name, short: t.short || t.name, crest: assets.get(t.logo), color: forStage(t.color ?? "#facc15") })),
      chip, accent, crests,
    });
  }, [assets, bgUrl, headline, teams, chip, accent, crests]);

  const blob = () => new Promise<Blob>((resolve, reject) => {
    canvasRef.current?.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo crear la imagen"))), "image/jpeg", 0.92);
  });
  const use = async () => {
    setBusy(true);
    try {
      const file = new File([await blob()], `portada-${Date.now()}.jpg`, { type: "image/jpeg" });
      await onUse(file, { alt: headline, ai: ai && !!bgUrl });
      toast.success("Portada con escudos guardada");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo guardar la portada");
    } finally { setBusy(false); }
  };
  const download = async () => {
    const url = URL.createObjectURL(await blob());
    const a = document.createElement("a");
    a.href = url; a.download = "portada-nexus.jpg"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 font-sans sm:items-center sm:p-4" onClick={onClose}>
      <div className="flex max-h-[95dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-3">
          <div>
            <h3 className="text-base font-semibold text-neutral-900">Portada con escudos</h3>
            <p className="text-[12px] text-neutral-500">Escudos oficiales y titular exacto puestos por NEXUS sobre la imagen. La IA nunca dibuja logos ni texto.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-md p-1 text-neutral-400 hover:text-neutral-900"><X size={18} /></button>
        </div>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-5">
          <canvas ref={canvasRef} width={COVER_W} height={COVER_H} className="aspect-[3/2] w-full rounded-xl bg-neutral-900" aria-label="Vista previa de la portada" />
          <label className="block text-[12px] font-medium text-neutral-700">
            Titular en la imagen (se escribe tal cual, en mayúsculas)
            <input value={headline} onChange={(e) => setHeadline(e.target.value)} maxLength={80}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-[14px] font-semibold uppercase text-neutral-900 outline-none focus:border-neutral-600" />
          </label>
          <div className="flex flex-wrap items-center gap-3 text-[12px] text-neutral-700">
            <span className="font-medium">Fondo:</span>
            {currentUrl && <button type="button" onClick={() => setBgUrl(currentUrl)} className={`rounded-full px-2.5 py-1 ${bgUrl === currentUrl ? "bg-neutral-900 text-white" : "bg-neutral-100"}`}>Portada actual</button>}
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) setBgUrl(URL.createObjectURL(f)); }} />
            <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-1 hover:bg-neutral-200"><Upload size={12} /> Otra imagen</button>
            <button type="button" onClick={() => setBgUrl(null)} className={`rounded-full px-2.5 py-1 ${bgUrl === null ? "bg-neutral-900 text-white" : "bg-neutral-100"}`}>Sin foto (colores de los equipos)</button>
          </div>
          <div className="flex flex-wrap gap-4 text-[12px] text-neutral-700">
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={crests} disabled={!teams.length} onChange={(e) => setCrests(e.target.checked)} />
              Escudos oficiales {teams.length ? `(${teams.slice(0, 2).map((t) => t.short || t.name).join(" vs ")})` : "— no se detectaron equipos en el titular"}</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={ai} onChange={(e) => setAi(e.target.checked)} /> El fondo es una imagen generada con IA (se indica en el pie)</label>
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-neutral-200 px-5 py-3">
          <button type="button" onClick={() => void download()} className="inline-flex items-center gap-1.5 rounded-md border border-neutral-300 px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50"><Download size={13} /> Descargar</button>
          <button type="button" onClick={() => void use()} disabled={busy || !headline.trim()} className="inline-flex items-center gap-1.5 rounded-md bg-neutral-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60">
            {busy && <Loader2 size={13} className="animate-spin" />} Usar como portada
          </button>
        </div>
      </div>
    </div>
  );
}
