"use client";

// The player's photo for the ficha poster: the editor drops any photo (a
// press-kit PNG, a picture on a white or checkerboard background) and NEXUS
// removes the backdrop in the browser, crops to the player and uploads a
// transparent PNG. The poster then stands the player over the club colours.

import { useRef, useState } from "react";
import { ImageIcon, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cutoutBlob } from "@/lib/visual-engine/cutout";

export default function PlayerPhotoPicker({ current, upload, onChange }: {
  current: string | null;
  upload: (blob: Blob, name: string) => Promise<string>;
  onChange: (url: string | null) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [cut, setCut] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);

  const pick = async (file: File) => {
    try {
      let blob: Blob = file;
      if (cut) {
        setBusy("Quitando el fondo…");
        const result = await cutoutBlob(file);
        blob = result.blob;
        if (!result.already && result.removed < 0.05) toast.message("No encontré un fondo liso para quitar: se usa la foto completa.");
      }
      setBusy("Subiendo…");
      onChange(await upload(blob, "jugador.png"));
      toast.success(cut ? "Foto del jugador sin fondo lista" : "Foto del jugador lista");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo preparar la foto");
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="mb-4 rounded-xl border border-neutral-200 p-3">
      <p className="text-[11.5px] font-semibold text-neutral-800">Foto del jugador <span className="font-normal text-neutral-500">· para el póster de la ficha</span></p>
      <div className="mt-2 flex items-center gap-3">
        <div className="flex h-20 w-16 shrink-0 items-end justify-center overflow-hidden rounded-lg bg-[linear-gradient(165deg,#d1001f,#07080d)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {current ? <img src={current} alt="" className="h-full w-auto object-contain object-bottom" /> : <ImageIcon size={18} className="mb-6 text-white/50" />}
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap gap-1.5">
            <button type="button" disabled={!!busy} onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md bg-neutral-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-neutral-700 disabled:opacity-60">
              {busy ? <Loader2 size={13} className="animate-spin" /> : <ImageIcon size={13} />} {busy ?? (current ? "Cambiar foto" : "Subir foto")}
            </button>
            {current && !busy && (
              <button type="button" onClick={() => onChange(null)} className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs text-neutral-600 hover:bg-neutral-100">
                <Trash2 size={12} /> Quitar
              </button>
            )}
          </div>
          <label className="flex items-center gap-1.5 text-[11px] text-neutral-600">
            <input type="checkbox" checked={cut} onChange={(e) => setCut(e.target.checked)} /> Quitar el fondo automáticamente (fondo blanco, gris o cuadriculado)
          </label>
          <p className="text-[10.5px] leading-snug text-neutral-500">Usa fotos con derechos (del club, propias o de licencia libre). Sin foto, el portal busca una real del jugador.</p>
        </div>
      </div>
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && void pick(e.target.files[0])} />
    </div>
  );
}
