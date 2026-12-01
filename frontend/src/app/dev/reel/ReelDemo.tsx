"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import ReelPlayer from "@/components/admin/Editorial/reels/ReelPlayer";
import { buildPlan, type ReelTeam } from "@/components/admin/Editorial/reels/plan";
import { visualFromSource } from "@/lib/visual-engine";
import { drawFrame, planImages, H, W } from "@/components/admin/Editorial/reels/draw";
import { ImageAssets, loadAssets, type MixOptions } from "@/components/admin/Editorial/reels/media";
import { useReelMix } from "@/components/admin/Editorial/reels/useMix";
import type { ReelSlide } from "@/components/admin/Editorial/blocks/markdown";
import { findPlayer } from "@/lib/visual-engine/players";
import { apiUrl } from "@/studio/lab/api-client";
import { playersIn } from "@/components/admin/Editorial/reels/plan";
import PlatformOverlay, { SafeZone } from "@/components/admin/Editorial/reels/PlatformOverlay";
import type { Platform, Target } from "@/components/admin/Editorial/reels/platforms";

const TEAMS: ReelTeam[] = [
  { id: "n", name: "Atlético Norte", short: "Norte", crest: "", color: "#16a34a" },
  { id: "s", name: "Deportivo Sur", short: "Sur", crest: "", color: "#38bdf8" },
];

const fence = (kind: string, title: string, rows: string[]) => [`:::${kind} ${title}`, ...rows, "Fuente: datos de ejemplo", ":::"].join("\n");

const SLIDES: ReelSlide[] = [
  { text: "Atlético Norte remonta 3-1 y es líder" },
  { text: "Ramírez marcó dos goles en 20 minutos y cambió el partido en el segundo tiempo.", beat: "desarrollo" },
  { text: "", chart: fence("marcador", "Atlético Norte vs Deportivo Sur", ["Atlético Norte | 3", "Deportivo Sur | 1", "12' | Gol de Julián Ramírez", "45+2' | Gol de Andrés Mora", "67' | Gol de Julián Ramírez", "88' | Gol de Luis Peña"]), beat: "dato" },
  { text: "", chart: fence("comparativa", "Atlético Norte vs Deportivo Sur", ["Posesión | 58% | 42%", "Remates | 17 | 8", "Remates al arco | 7 | 3", "Faltas | 11 | 16"]), beat: "comparacion" },
  { text: "", chart: fence("itinerario", "Final del torneo", ["Ida | 2026-12-03 19:30 | Estadio del Norte", "Vuelta | 2026-12-07 15:30 | Estadio del Sur"]), beat: "dato" },
  { text: "", chart: fence("estadio", "Estadio del Norte", ["Ciudad | Ciudad Norte", "Capacidad | 16.000", "Asistencia | 15.200", "Altitud | 2 m", "Césped | Natural"]), beat: "dato" },
  { text: "", chart: fence("ficha", "Duván Vergara", ["Posición | Extremo", "Club | Junior", "Dorsal | 10", "Edad | 28 años", "Partidos | 31", "Titularidades | 24", "Goles | 9", "Asistencias | 7"]), beat: "dato" },
  { text: "", chart: fence("comparativa", "Duván Vergara vs Luis Díaz", ["Club | Junior | Bayern Múnich", "Posición | Extremo | Extremo", "Dorsal | 10 | 14", "Goles | 12 | 21", "Asistencias | 8 | 5", "Remates al arco | 31 | 48"]), beat: "comparacion" },
  { text: "", chart: fence("barras", "Goleadores de la liga", ["Julián Ramírez | 14", "Andrés Mora | 11", "Luis Peña | 9", "Pedro Gil | 7"]), beat: "dato" },
  { text: "", chart: fence("destacado", "", ["14 | goles de Ramírez: su mejor temporada"]), beat: "impacto" },
  { text: "¿Llega Norte al título? Cuéntanos en comentarios" },
];

export default function ReelDemo() {
  const params = useSearchParams();
  const strip = params.get("strip") !== null;
  const target = (params.get("target") ?? "todas") as Target;
  const app = (params.get("app") || null) as Platform | null;
  const safe = params.get("safe") !== null;
  const [assets, setAssets] = useState(() => new ImageAssets(new Map()));
  const real = params.get("real") !== null;
  // Dev: a player photo for the ficha (background removed in the browser).
  const [cut, setCut] = useState<string | null>(null);
  const slidesNow = useMemo(() => SLIDES.map((sl) => (cut && sl.chart?.startsWith(":::ficha") ? { ...sl, chart: sl.chart.replace("\n", `\nFoto | ${cut}\n`) }
    : cut && sl.chart?.startsWith(":::comparativa Duván") ? { ...sl, chart: sl.chart.replace("\n", `\nFoto | ${cut} | -\n`) } : sl)), [cut]);
  const [faces, setFaces] = useState<Record<string, string>>({});
  useEffect(() => {
    const names = playersIn(SLIDES.map((sl) => ({ visual: sl.chart ? visualFromSource(sl.chart) : null })));
    void Promise.all(names.map(async (n) => [n, (await findPlayer(apiUrl, n))?.image ?? null] as const))
      .then((found) => setFaces(Object.fromEntries(found.filter(([, i]) => i)) as Record<string, string>));
  }, []);
  const plan = useMemo(() => {
    if (!real) return buildPlan({ slides: slidesNow, photos: [], chip: "RESULTADO", teams: TEAMS, palette: { a: "#22c55e", b: "#38bdf8" }, target, faces });
    // Dev: production-like reel — busy photo backgrounds and a fake voice track (word timings).
    const photo = fakePhoto();
    const slides = slidesNow.map((s) => (s.chart ? s : { ...s, image: photo }));
    const draft = buildPlan({ slides, photos: [], chip: "RESULTADO", teams: TEAMS, palette: { a: "#22c55e", b: "#38bdf8" }, target, faces });
    const voices = draft.scenes.map((sc) => fakeVoice(sc.narration));
    return buildPlan({ slides, photos: [], chip: "RESULTADO", teams: TEAMS, palette: { a: "#22c55e", b: "#38bdf8" }, target, voices, faces });
  }, [target, real, faces, slidesNow]);
  const mix = useMemo<MixOptions>(() => ({ music: { mood: "epica" }, sfx: true }), []);
  useEffect(() => { void loadAssets(planImages(plan)).then(setAssets); }, [plan]);
  const { buffer, rendering } = useReelMix(plan, mix);
  // Dev only: expose the rendered mix so it can be analysed (seams, levels).
  useEffect(() => { (window as unknown as { __reelMix?: AudioBuffer | null }).__reelMix = buffer; }, [buffer]);

  return (
    <main className="min-h-screen bg-neutral-100 p-6 font-sans">
      <h1 className="mb-1 text-lg font-bold text-neutral-900">Reel Engine · vista previa de desarrollo</h1>
      <input type="file" accept="image/*" data-file className="mb-2 block text-xs" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const { cutoutBlob } = await import("@/lib/visual-engine/cutout"); const { blob } = await cutoutBlob(f); setCut(URL.createObjectURL(blob)); }} />
      <p className="mb-6 text-sm text-neutral-500">Equipos ficticios, números de ejemplo. Sin voz (la voz IA requiere sesión de editor).</p>
      <div className="flex flex-wrap items-start gap-8">
        <ReelPlayer plan={plan} assets={assets} audio={buffer} busy={rendering ? "Mezclando audio…" : null} />
        {strip && <Strip plan={plan} assets={assets} app={app} safe={safe} />}
      </div>
    </main>
  );
}

function fakePhoto(): string {
  if (typeof document === "undefined") return "";
  const c = document.createElement("canvas");
  c.width = 1080; c.height = 1920;
  const g = c.getContext("2d")!;
  const sky = g.createLinearGradient(0, 0, 0, 1920);
  sky.addColorStop(0, "#1e3a5f"); sky.addColorStop(0.45, "#8aa4b8"); sky.addColorStop(0.5, "#2f5d2f"); sky.addColorStop(1, "#1d3b1d");
  g.fillStyle = sky; g.fillRect(0, 0, 1080, 1920);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i += 1) { g.fillStyle = `hsl(${rnd() * 360},50%,${30 + rnd() * 50}%)`; g.fillRect(rnd() * 1080, 380 + rnd() * 520, 6 + rnd() * 10, 8 + rnd() * 14); }
  for (let i = 0; i < 6; i += 1) { g.fillStyle = i % 2 ? "#e11d48" : "#f8fafc"; g.beginPath(); g.ellipse(200 + i * 140, 1200 + (i % 3) * 60, 50, 150, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#fff"; g.beginPath(); g.arc(540, 980, 40, 0, Math.PI * 2); g.fill();
  return c.toDataURL("image/jpeg", 0.85);
}

function fakeVoice(text: string) {
  const words = text.split(/\s+/).filter(Boolean).map((w, i) => ({ t: 0.1 + i * 0.34, d: 0.3, w }));
  return { buffer: null, words, duration: words.length ? words[words.length - 1].t + 0.5 : 0, spoken: text };
}

function Strip({ plan, assets, app, safe }: { plan: ReturnType<typeof buildPlan>; assets: ImageAssets; app: Platform | null; safe: boolean }) {
  const at = Number(new URLSearchParams(typeof window === "undefined" ? "" : window.location.search).get("at") ?? "2.8");
  const times = plan.scenes.map((s) => s.start + Math.min(s.duration - 0.3, at));
  return (
    <div className="grid grid-cols-4 gap-3" data-strip>
      {times.map((t, i) => <Frame key={i} plan={plan} assets={assets} t={t} app={app} safe={safe} />)}
    </div>
  );
}

function Frame({ plan, assets, t, app, safe }: { plan: ReturnType<typeof buildPlan>; assets: ImageAssets; t: number; app: Platform | null; safe: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const ctx = ref.current?.getContext("2d"); if (ctx) drawFrame(ctx, plan, assets, t); }, [plan, assets, t]);
  return (
    <figure className="text-center text-[10px] text-neutral-500">
      <div className="relative w-[230px] overflow-hidden rounded-lg">
        <canvas ref={ref} width={W} height={H} className="block w-full" />
        {app && <PlatformOverlay platform={app} />}
        {safe && <SafeZone target={plan.target} />}
      </div>
      <figcaption>{t.toFixed(1)} s</figcaption>
    </figure>
  );
}
