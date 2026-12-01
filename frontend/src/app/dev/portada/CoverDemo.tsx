"use client";

import { useEffect, useRef } from "react";
import { COVER_H, COVER_W, drawCover } from "@/components/admin/Editorial/cover/compose";

/** A fictional shield crest drawn on the fly (no real club). */
function fakeCrest(fill: string, letter: string): Promise<HTMLImageElement> {
  const c = document.createElement("canvas");
  c.width = 400; c.height = 480;
  const x = c.getContext("2d")!;
  x.fillStyle = fill;
  x.beginPath(); x.moveTo(40, 30); x.lineTo(360, 30); x.lineTo(360, 260); x.quadraticCurveTo(360, 400, 200, 460); x.quadraticCurveTo(40, 400, 40, 260); x.closePath(); x.fill();
  x.lineWidth = 18; x.strokeStyle = "#fff"; x.stroke();
  x.fillStyle = "#fff"; x.font = "900 200px Inter, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(letter, 200, 250);
  return new Promise((r) => { const img = new Image(); img.onload = () => r(img); img.src = c.toDataURL(); });
}

const CASES = [
  { headline: "Atlético Norte remonta 3-1 y es líder", teams: true, chip: "RESULTADO" },
  { headline: "Deportivo Sur ficha a su nuevo goleador", teams: false, chip: "FICHAJE" },
];

export default function CoverDemo() {
  const refs = useRef<(HTMLCanvasElement | null)[]>([]);
  useEffect(() => {
    void (async () => {
      const [a, b] = await Promise.all([fakeCrest("#16a34a", "N"), fakeCrest("#0284c7", "S")]);
      CASES.forEach((c, i) => {
        const ctx = refs.current[i]?.getContext("2d");
        if (!ctx) return;
        drawCover(ctx, {
          background: null, headline: c.headline, chip: c.chip, accent: "#4ade80", crests: c.teams,
          teams: [{ name: "Atlético Norte", short: "Norte", crest: a, color: "#16a34a" }, { name: "Deportivo Sur", short: "Sur", crest: b, color: "#0284c7" }],
        });
      });
    })();
  }, []);
  return (
    <main className="min-h-screen space-y-6 bg-neutral-100 p-6 font-sans" data-covers>
      <h1 className="text-lg font-bold text-neutral-900">Portada con escudos · desarrollo (equipos y escudos ficticios)</h1>
      {CASES.map((c, i) => <canvas key={i} ref={(el) => { refs.current[i] = el; }} width={COVER_W} height={COVER_H} className="block w-[720px] rounded-xl" />)}
    </main>
  );
}
