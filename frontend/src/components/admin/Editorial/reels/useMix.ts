"use client";

// Renders the reel's audio (music + voice + effects) offline into one buffer,
// 0.4 s after the last change. Stale renders are dropped.

import { useEffect, useState } from "react";
import { renderMix, type MixOptions } from "./media";
import type { ReelPlan } from "./plan";

export function useReelMix(plan: ReelPlan, opts: MixOptions, enabled = true): { buffer: AudioBuffer | null; rendering: boolean } {
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null);
  const [rendering, setRendering] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const silent = !opts.music && !plan.scenes.some((s) => s.voice?.buffer);
    if (silent && opts.sfx === false) { setBuffer(null); setRendering(false); return; }
    let alive = true;
    setRendering(true);
    const timer = setTimeout(() => {
      renderMix(plan, opts)
        .then((b) => { if (alive) setBuffer(b); })
        .catch((err) => { console.error("[reel] no se pudo mezclar el audio", err); if (alive) setBuffer(null); })
        .finally(() => { if (alive) setRendering(false); });
    }, 400);
    return () => { alive = false; clearTimeout(timer); };
  }, [plan, opts, enabled]);
  return { buffer, rendering };
}
