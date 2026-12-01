"use client";

// One crest slot of the reel (local / visitante, sale de / llega a, equipo):
// shows the crest NEXUS detected and lets the editor replace it with any team
// of the official directory, or go back to the automatic one.

import { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import type { Team, TeamDirectory } from "@/lib/visual-engine/teams";
import { searchTeams } from "./crestSearch";

export default function CrestPicker({ label, team, auto, directory, onPick }: {
  label: string;
  team: Team | null;
  /** True while the slot shows the automatically detected team. */
  auto: boolean;
  directory: TeamDirectory | null;
  /** A team, null for "none", or undefined to go back to automatic. */
  onPick: (team: Team | null | undefined) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const hits = useMemo(() => searchTeams(directory, q), [directory, q]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} title="Cambiar el escudo"
        className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white py-0.5 pl-1 pr-2.5 text-xs text-neutral-800 hover:border-yellow-400">
        <span className="flex h-6 w-6 items-center justify-center overflow-hidden rounded-full bg-neutral-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {team?.logo ? <img src={team.logo} alt="" className="h-5 w-5 object-contain" /> : <span className="text-[10px] text-neutral-400">—</span>}
        </span>
        <span className="text-[10px] uppercase tracking-wide text-neutral-500">{label}</span>
        <span className="max-w-[9rem] truncate font-semibold">{team?.short || team?.name || "ninguno"}</span>
        {!auto && <span className="text-[10px] font-semibold text-amber-600">manual</span>}
      </button>
      {open && (
        <div className="absolute left-0 top-full z-30 mt-1 w-72 rounded-xl border border-neutral-200 bg-white p-2 shadow-xl">
          <label className="flex items-center gap-2 rounded-lg border border-neutral-300 px-2 py-1.5 focus-within:border-yellow-400">
            <Search size={13} className="text-neutral-400" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar equipo (ej. Junior, Racing)…" className="w-full bg-transparent text-[12.5px] outline-none" />
          </label>
          <ul className="mt-1 max-h-64 overflow-y-auto">
            {hits.map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => { onPick(t); setOpen(false); setQ(""); }}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-yellow-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {t.logo ? <img src={t.logo} alt="" className="h-6 w-6 object-contain" /> : <span className="h-6 w-6" />}
                  <span className="min-w-0 flex-1 truncate text-[12.5px] text-neutral-900">{t.name}</span>
                  <span className="truncate text-[10.5px] text-neutral-400">{t.location}</span>
                </button>
              </li>
            ))}
            {q && !hits.length && <li className="px-2 py-2 text-[11.5px] text-neutral-500">Sin resultados en el directorio.</li>}
          </ul>
          <div className="mt-1 flex gap-1 border-t border-neutral-100 pt-1">
            <button type="button" onClick={() => { onPick(undefined); setOpen(false); }} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-neutral-600 hover:bg-neutral-100">
              <RotateCcw size={11} /> Automático
            </button>
            <button type="button" onClick={() => { onPick(null); setOpen(false); }} className="rounded-md px-2 py-1 text-[11px] text-neutral-600 hover:bg-neutral-100">Sin escudo</button>
          </div>
        </div>
      )}
    </div>
  );
}
