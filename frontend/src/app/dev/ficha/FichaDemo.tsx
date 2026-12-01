"use client";

// Dev: the player cutout and the ficha poster, with any photo you pick.

import { useEffect, useRef, useState } from "react";
import { cutoutBlob } from "@/lib/visual-engine/cutout";
import { parseVisual, renderVisual } from "@/lib/visual-engine";
import { dressPlayers } from "@/lib/visual-engine/players";
import { apiUrl } from "@/studio/lab/api-client";

const JUNIOR = { "--nx-art-a": "#d1001f", "--nx-art-a-ink": "#b0001a", "--nx-art-a-soft": "#fdecee", "--nx-art-b": "#1d2a5b", "--nx-art-b-ink": "#1d2a5b" } as React.CSSProperties;

const ROWS = (photo: string | null) => [
  ...(photo ? [`Foto | ${photo}`] : []),
  "Posición | Extremo", "Club | Junior", "Dorsal | 10", "Edad | 28 años", "Nacionalidad | Colombia", "Contrato hasta | diciembre de 2028",
  "Partidos | 31", "Titularidades | 24", "Goles | 9", "Asistencias | 7", "Fuente: datos de ejemplo",
];

export default function FichaDemo() {
  const [src, setSrc] = useState<string | null>(null);
  const [info, setInfo] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const onFile = async (f: File) => {
    const t = performance.now();
    const debug: Record<string, unknown> = {};
    const { blob, removed, already } = await cutoutBlob(f, 1400, debug);
    setInfo(`${JSON.stringify(debug)} · fondo quitado: ${(removed * 100).toFixed(1)} % · ya transparente: ${already} · ${Math.round(performance.now() - t)} ms`);
    setSrc(URL.createObjectURL(blob));
  };
  const withCut = parseVisual("ficha", "Duván Vergara", ROWS(src));
  const withPhoto = parseVisual("ficha", "Luis Díaz", ["Posición | Extremo", "Club | Bayern Múnich", "Dorsal | 14", "Edad | 29 años", "Nacionalidad | Colombia", "Partidos | 19", "Goles | 12", "Asistencias | 8", "Fuente: datos de ejemplo"]);
  const duel = parseVisual("comparativa", "Duván Vergara vs Luis Díaz", [
    ...(src ? [`Foto | ${src} | -`] : []),
    "Club | Junior | Bayern Múnich", "Posición | Extremo | Extremo", "Dorsal | 10 | 14",
    "Partidos | 31 | 19", "Goles | 9 | 12", "Asistencias | 7 | 8", "Remates al arco | 28 | 31", "Fuente: datos de ejemplo",
  ]);
  useEffect(() => { if (ref.current) dressPlayers(ref.current, apiUrl); });
  return (
    <main className="min-h-screen bg-neutral-100 p-6 font-sans">
      <input type="file" accept="image/*" data-file onChange={(e) => e.target.files?.[0] && void onFile(e.target.files[0])} />
      <p data-info className="my-2 text-xs">{info}</p>
      <div ref={ref} data-cards className="article-content grid max-w-[1400px] gap-8 bg-white p-6 lg:grid-cols-2" style={JUNIOR}>
        {withCut && <div data-card-cut dangerouslySetInnerHTML={{ __html: renderVisual(withCut) }} />}
        {withPhoto && <div dangerouslySetInnerHTML={{ __html: renderVisual(withPhoto) }} />}
        {duel && <div data-duel dangerouslySetInnerHTML={{ __html: renderVisual(duel) }} />}
        {/* Narrow column (editor phone preview / sidebar): nothing may overflow. */}
        <div data-narrow className="flex gap-4">
          {withCut && <div className="w-[340px] shrink-0 overflow-visible border border-dashed border-red-300" dangerouslySetInnerHTML={{ __html: renderVisual(withCut) }} />}
          {duel && <div className="w-[340px] shrink-0 overflow-visible border border-dashed border-red-300" dangerouslySetInnerHTML={{ __html: renderVisual(duel) }} />}
        </div>
      </div>
      {src && (
        // eslint-disable-next-line @next/next/no-img-element
        <div data-big className="mt-4 inline-block bg-[#1d2a5b]"><img src={src} alt="" /></div>
      )}
    </main>
  );
}
