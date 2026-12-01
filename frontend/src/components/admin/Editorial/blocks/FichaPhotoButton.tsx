"use client";

// One click on a player visual in the editor: pick the player's photo, NEXUS
// removes the backdrop in the browser, uploads a transparent PNG and the
// poster updates in place. A ficha has one player; a player duel has two.

import { useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cutoutBlob } from "@/lib/visual-engine/cutout";
import { duelProfile, fichaParts, renderVisual, withDuelPhoto, withFichaPhoto, type Visual } from "@/lib/visual-engine";
import { uploadImage } from "./editing";

function PhotoSlot({ label, has, artifactId, onUrl }: { label: string; has: boolean; artifactId: string; onUrl: (url: string | null) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);
  const pick = async (file: File) => {
    try {
      setBusy("Quitando fondo…");
      const { blob, removed, already } = await cutoutBlob(file);
      setBusy("Subiendo…");
      onUrl(await uploadImage(artifactId, new File([blob], "jugador.png", { type: "image/png" })));
      toast.success(already ? "Foto lista (ya venía sin fondo)" : removed > 0.05 ? "Foto lista, sin fondo" : "Foto lista (no encontré un fondo liso para quitar)");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo cargar la foto");
    } finally {
      setBusy(null);
      if (ref.current) ref.current.value = "";
    }
  };
  return (
    <>
      <button type="button" disabled={!!busy} onClick={() => ref.current?.click()}
        className="inline-flex items-center gap-1 rounded-full bg-neutral-900 px-2.5 py-1 font-sans text-[11px] font-bold text-white shadow hover:bg-neutral-700 disabled:opacity-70">
        {busy ? <Loader2 size={12} className="animate-spin" /> : <Camera size={12} />} {busy ?? `${has ? "Cambiar" : "Subir"} ${label}`}
      </button>
      {has && !busy && (
        <button type="button" onClick={() => onUrl(null)} className="rounded-full bg-white px-2 py-1 font-sans text-[11px] font-semibold text-neutral-600 shadow ring-1 ring-neutral-200 hover:text-neutral-900">
          Quitar
        </button>
      )}
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && void pick(e.target.files[0])} />
    </>
  );
}

/** Photo buttons for a ficha (one player) or a player duel (two). Nothing for other visuals. */
export default function FichaPhotoButton({ visual, artifactId, onHtml }: { visual: Visual; artifactId: string; onHtml: (html: string) => void }) {
  if (visual.kind === "ficha") {
    return <PhotoSlot label="foto del jugador" has={!!fichaParts(visual).photo} artifactId={artifactId} onUrl={(url) => onHtml(renderVisual(withFichaPhoto(visual, url)))} />;
  }
  const duel = visual.kind === "comparativa" ? duelProfile(visual) : null;
  if (!duel) return null;
  return (
    <>
      {duel.map((side, i) => (
        <PhotoSlot key={i} label={`foto de ${side.name.split(/\s+/).pop() || (i ? "B" : "A")}`} has={!!side.photo} artifactId={artifactId}
          onUrl={(url) => onHtml(renderVisual(withDuelPhoto(visual, (i + 1) as 1 | 2, url)))} />
      ))}
    </>
  );
}
