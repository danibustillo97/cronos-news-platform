"use client";

// Real player data for a visual: search a player (ESPN, via /api/players),
// and the ficha — or the head-to-head of two players — is filled with their
// actual profile and season numbers. Same data as /jugadores/comparar.

import { useEffect, useState } from "react";
import { Loader2, Search, UserRound, X } from "lucide-react";
import { toast } from "sonner";
import { apiUrl } from "@/studio/lab/api-client";
import {
  compareFence, defaultSeasonKey, fichaFence, normalizeProfile, normalizeSearch, seasonOptions,
  type PlayerHit, type PlayerProfile,
} from "@/lib/players";

async function getProfile(id: string): Promise<PlayerProfile | null> {
  const res = await fetch(apiUrl(`/api/players/${encodeURIComponent(id)}`));
  return res.ok ? normalizeProfile(await res.json()) : null;
}

function PlayerSlot({ label, value, onPick, onClear }: {
  label: string;
  value: { profile: PlayerProfile; season: string } | null;
  onPick: (profile: PlayerProfile) => void;
  onClear: () => void;
}) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<PlayerHit[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const query = q.trim();
    if (query.length < 2) { setHits([]); return; }
    let alive = true;
    const timer = setTimeout(async () => {
      setBusy(true);
      try {
        const res = await fetch(apiUrl(`/api/players/search?q=${encodeURIComponent(query)}&limit=6`));
        const data = res.ok ? await res.json() : null;
        if (alive) setHits(normalizeSearch(data));
      } catch { if (alive) setHits([]); } finally { if (alive) setBusy(false); }
    }, 300);
    return () => { alive = false; clearTimeout(timer); };
  }, [q]);

  const choose = async (hit: PlayerHit) => {
    setBusy(true);
    try {
      const profile = await getProfile(hit.id);
      if (!profile) { toast.error("No encontré el perfil de ese jugador."); return; }
      onPick(profile);
      setQ(""); setHits([]);
    } catch { toast.error("La API de jugadores no respondió."); } finally { setBusy(false); }
  };

  if (value) {
    const { profile } = value;
    return (
      <div className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-white p-2">
        {profile.image ? <img src={profile.image} alt="" className="h-9 w-9 rounded-full bg-neutral-100 object-cover object-top" /> : <UserRound size={20} className="text-neutral-400" />}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12.5px] font-semibold text-neutral-900">{profile.name}</p>
          <p className="truncate text-[11px] text-neutral-500">{[profile.position, profile.team].filter(Boolean).join(" · ")}</p>
        </div>
        <button type="button" onClick={onClear} aria-label={`Quitar ${profile.name}`} className="rounded p-1 text-neutral-400 hover:text-neutral-900"><X size={14} /></button>
      </div>
    );
  }
  return (
    <div className="relative">
      <label className="flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 focus-within:border-yellow-400">
        <Search size={13} className="text-neutral-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={label} className="w-full bg-transparent text-[12.5px] outline-none" />
        {busy && <Loader2 size={13} className="animate-spin text-neutral-400" />}
      </label>
      {hits.length > 0 && (
        <ul className="absolute inset-x-0 top-full z-10 mt-1 max-h-64 overflow-y-auto rounded-lg border border-neutral-200 bg-white shadow-lg">
          {hits.map((h) => (
            <li key={h.id}>
              <button type="button" onClick={() => void choose(h)} className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left hover:bg-yellow-50">
                {h.image ? <img src={h.image} alt="" className="h-7 w-7 rounded-full bg-neutral-100 object-cover object-top" /> : <UserRound size={18} className="text-neutral-400" />}
                <span className="min-w-0 flex-1 truncate text-[12.5px] text-neutral-900">{h.name}</span>
                {h.team && <span className="truncate text-[11px] text-neutral-500">{h.team}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Ficha (one player) or comparativa (two players) from real data. Calls `onFence` with the ::: block. */
export default function PlayerDataPicker({ mode, onFence }: { mode: "ficha" | "comparativa"; onFence: (source: string) => void }) {
  const [a, setA] = useState<{ profile: PlayerProfile; season: string } | null>(null);
  const [b, setB] = useState<{ profile: PlayerProfile; season: string } | null>(null);

  // Rebuild the visual whenever a player or a season changes.
  useEffect(() => {
    if (mode === "ficha" && a) onFence(fichaFence(a.profile, a.season));
    if (mode === "comparativa" && a && b) onFence(compareFence(a.profile, b.profile, a.season, b.season));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, a, b]);

  const pick = (set: typeof setA) => (profile: PlayerProfile) => set({ profile, season: defaultSeasonKey(profile) });
  const seasonSelect = (slot: typeof a, set: typeof setA) => slot && slot.profile.seasons.length > 0 && (
    <select value={slot.season} onChange={(e) => set({ ...slot, season: e.target.value })} className="mt-1 w-full rounded-md border border-neutral-300 px-2 py-1 text-[11.5px] text-neutral-800">
      {seasonOptions(slot.profile).map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
    </select>
  );

  return (
    <div className="mb-4 rounded-xl border border-yellow-300 bg-yellow-50/60 p-3">
      <p className="mb-2 text-[11.5px] font-semibold text-neutral-800">
        {mode === "ficha" ? "Ficha con datos reales" : "Comparar jugadores con datos reales"}
        <span className="ml-1 font-normal text-neutral-500">· perfil y números de ESPN, con su foto en el portal</span>
      </p>
      <div className={`grid gap-2 ${mode === "comparativa" ? "sm:grid-cols-2" : ""}`}>
        <div>
          <PlayerSlot label={mode === "ficha" ? "Buscar jugador…" : "Jugador A…"} value={a} onPick={pick(setA)} onClear={() => setA(null)} />
          {seasonSelect(a, setA)}
        </div>
        {mode === "comparativa" && (
          <div>
            <PlayerSlot label="Jugador B…" value={b} onPick={pick(setB)} onClear={() => setB(null)} />
            {seasonSelect(b, setB)}
          </div>
        )}
      </div>
    </div>
  );
}
