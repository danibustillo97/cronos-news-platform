"use client";

// Reel Engine v2 — the live preview: the exact frames and audio the export
// will have, playable, scrubbable and jumpable scene by scene, inside a phone
// frame with an optional TikTok-interface overlay to check the safe zones.

import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, ScanLine, Volume2, VolumeX } from "lucide-react";
import PlatformOverlay, { SafeZone } from "./PlatformOverlay";
import { PLATFORM_ORDER, PLATFORMS, type Platform } from "./platforms";
import { drawFrame, H, W, type Assets } from "./draw";
import { playMix } from "./media";
import type { ReelPlan } from "./plan";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
/** The preview draws at half resolution: same picture, a quarter of the pixels to fill. */
const SCALE = 0.5;

export default function ReelPlayer({ plan, assets, audio: mixBuffer, busy, onScene, captions }: {
  plan: ReelPlan;
  /** The post text per app, shown in the app mock over the preview. */
  captions?: Partial<Record<Platform, string>>;
  assets: Assets;
  /** The reel's pre-rendered audio (music + voice + effects), or null while it renders / when silent. */
  audio: AudioBuffer | null;
  /** Shown over the video while voices/images/audio load. */
  busy?: string | null;
  onScene?: (index: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [muted, setMuted] = useState(false);
  // Which app's interface is drawn over the video (null = clean video), and the safe-area guide.
  const [view, setView] = useState<Platform | null>(plan.target === "todas" ? "tiktok" : plan.target);
  const [showSafe, setShowSafe] = useState(false);
  useEffect(() => { if (plan.target !== "todas") setView(plan.target); }, [plan.target]);
  const posRef = useRef(0);
  const ctxRef = useRef<{ ctx: AudioContext; out: GainNode } | null>(null);
  const run = useRef<{ when: number; from: number; stop: () => void; startedAt: number } | null>(null);
  const raf = useRef(0);
  const sceneRef = useRef(-1);
  const shownRef = useRef(0);

  const paint = useCallback((t: number) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx) { ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0); drawFrame(ctx, plan, assets, t); }
    const idx = plan.scenes.findIndex((s) => t < s.start + s.duration);
    const i = idx < 0 ? plan.scenes.length - 1 : idx;
    if (i !== sceneRef.current) { sceneRef.current = i; onScene?.(i); }
  }, [plan, assets, onScene]);

  const audioCtx = () => {
    if (!ctxRef.current) {
      const ctx = new AudioContext({ latencyHint: "playback" });
      const out = ctx.createGain();
      out.connect(ctx.destination);
      ctxRef.current = { ctx, out };
    }
    return ctxRef.current;
  };

  const halt = useCallback(() => {
    cancelAnimationFrame(raf.current);
    run.current?.stop();
    run.current = null;
  }, []);

  const pause = useCallback(() => { halt(); setPlaying(false); setPos(posRef.current); }, [halt]);

  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const play = useCallback(async (from = posRef.current >= plan.total - 0.05 ? 0 : posRef.current) => {
    halt();
    const { ctx, out } = audioCtx();
    await ctx.resume();
    out.gain.value = mutedRef.current ? 0 : 1;
    const when = ctx.currentTime + 0.05;
    // One pre-mixed buffer: nothing to synthesise while playing, so nothing stutters.
    const stop = mixBuffer ? playMix(ctx, out, mixBuffer, from, when) : () => {};
    run.current = { when, from, stop, startedAt: performance.now() };
    setPlaying(true);
    const tick = () => {
      const r = run.current;
      if (!r) return;
      // Audio clock when there is audio; wall clock for a silent reel.
      const t = r.from + Math.max(0, mixBuffer ? ctx.currentTime - r.when : (performance.now() - r.startedAt) / 1000);
      posRef.current = Math.min(t, plan.total);
      paint(posRef.current);
      // The time label re-renders React ~8×/s, not every frame.
      if (Math.abs(posRef.current - shownRef.current) > 0.12) { shownRef.current = posRef.current; setPos(posRef.current); }
      if (t >= plan.total) { halt(); setPlaying(false); setPos(plan.total); return; }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }, [halt, mixBuffer, paint, plan]);

  const seek = (t: number, resume = playing) => {
    const clamped = Math.max(0, Math.min(plan.total, t));
    posRef.current = clamped;
    setPos(clamped);
    if (resume) void play(clamped); else { halt(); paint(clamped); }
  };

  // New plan or audio: stop and show the current frame.
  useEffect(() => {
    halt();
    setPlaying(false);
    if (posRef.current > plan.total) posRef.current = 0;
    setPos(posRef.current);
    // At 0 the hook hasn't animated in yet: show it fully built as the poster.
    paint(posRef.current > 0 ? posRef.current : Math.max(0, Math.min(2.2, (plan.scenes[0]?.duration ?? 1) - 0.1)));
  }, [plan, assets, mixBuffer, halt, paint]);

  useEffect(() => () => { halt(); void ctxRef.current?.ctx.close(); ctxRef.current = null; }, [halt]);

  useEffect(() => {
    const c = ctxRef.current;
    if (c) c.out.gain.setTargetAtTime(muted ? 0 : 1, c.ctx.currentTime, 0.02);
  }, [muted]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === " " || e.key === "k") { e.preventDefault(); if (playing) pause(); else void play(); }
    if (e.key === "ArrowRight") seek(pos + 2);
    if (e.key === "ArrowLeft") seek(pos - 2);
  };

  return (
    <div className="flex flex-col items-center gap-3" onKeyDown={onKey}>
      <div className="relative aspect-[9/16] w-[min(100%,300px)] overflow-hidden rounded-[28px] border-[6px] border-neutral-900 bg-black shadow-2xl">
        <canvas ref={canvasRef} width={W * SCALE} height={H * SCALE} className="h-full w-full" onClick={() => (playing ? pause() : void play())} aria-label="Vista previa del reel" />
        {view && <PlatformOverlay platform={view} caption={captions?.[view] ?? ""} />}
        {showSafe && <SafeZone target={plan.target} />}
        {!playing && !busy && (
          <button type="button" onClick={() => void play()} aria-label="Reproducir" className="absolute inset-0 m-auto flex h-16 w-16 items-center justify-center rounded-full bg-white/90 text-neutral-900 shadow-lg transition hover:scale-105">
            {pos >= plan.total - 0.05 ? <RotateCcw size={26} /> : <Play size={28} className="ml-1" />}
          </button>
        )}
        {busy && <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 rounded-xl bg-black/75 px-3 py-2 text-center text-xs font-medium text-white">{busy}</div>}
      </div>

      <div className="w-[min(100%,300px)] space-y-2">
        {/* timeline: one segment per scene, click to jump */}
        <div className="relative flex h-7 items-center gap-[3px]">
          {plan.scenes.map((s, i) => {
            const fill = Math.max(0, Math.min(1, (pos - s.start) / s.duration));
            return (
              <button key={i} type="button" title={`Escena ${i + 1}: ${s.type === "chart" ? "gráfico" : s.text.slice(0, 40)}`}
                onClick={(e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); seek(s.start + ((e.clientX - r.left) / r.width) * s.duration); }}
                className="relative h-2.5 overflow-hidden rounded-full bg-neutral-200 hover:h-3.5" style={{ flexGrow: s.duration }}>
                <span className={`absolute inset-y-0 left-0 ${s.type === "chart" ? "bg-yellow-400" : "bg-neutral-900"}`} style={{ width: `${fill * 100}%` }} />
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-between text-xs text-neutral-600">
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => (playing ? pause() : void play())} className="rounded-md p-1.5 hover:bg-neutral-100" aria-label={playing ? "Pausar" : "Reproducir"}>{playing ? <Pause size={16} /> : <Play size={16} />}</button>
            <button type="button" onClick={() => setMuted((m) => !m)} className="rounded-md p-1.5 hover:bg-neutral-100" aria-label={muted ? "Activar sonido" : "Silenciar"}>{muted ? <VolumeX size={16} /> : <Volume2 size={16} />}</button>
            <button type="button" onClick={() => setShowSafe((v) => !v)} aria-pressed={showSafe} className={`rounded-md p-1.5 ${showSafe ? "bg-red-500 text-white" : "hover:bg-neutral-100"}`} title="Mostrar la zona segura (en rojo, lo que tapa la app)"><ScanLine size={16} /></button>
          </div>
          <span className="tabular-nums">{fmt(pos)} / {fmt(plan.total)}</span>
        </div>
        {/* see it as the audience will, app by app */}
        <div className="flex flex-wrap justify-center gap-1" role="group" aria-label="Ver con la interfaz de">
          {[null, ...PLATFORM_ORDER].map((p) => (
            <button key={p ?? "none"} type="button" onClick={() => setView(p)} aria-pressed={view === p}
              className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${view === p ? "bg-neutral-900 text-white" : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"}`}>
              {p ? PLATFORMS[p].short : "Sin app"}
            </button>
          ))}
        </div>
        <p className="text-center text-[11px] text-neutral-400">Espacio: reproducir · ← → saltar · clic en la barra para ir a una escena</p>
      </div>
    </div>
  );
}
