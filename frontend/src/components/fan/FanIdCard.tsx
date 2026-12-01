// NEXUS FAN ID: the reader's sports identity as a premium card.
// Black, solid brand yellow, strong type — an editorial membership card, not a
// gamer badge. Shows only what exists today (identity, team, membership);
// level, NXP and badges join when NEXUS Rewards is live.

import { AVATAR_COLORS, initials, type FanProfile } from "./fanIdentity";

export { AVATAR_COLORS, initials, type FanProfile };

export function FanAvatar({ profile, size = 64 }: { profile: Pick<FanProfile, "displayName" | "username" | "avatar">; size?: number }) {
  const color = AVATAR_COLORS[profile.avatar] ?? AVATAR_COLORS.amarillo;
  return (
    <span aria-hidden className="inline-flex flex-none items-center justify-center rounded-full font-black tracking-tight ring-2 ring-white/10"
      style={{ width: size, height: size, background: color.bg, color: color.fg, fontSize: size * 0.38 }}>
      {initials(profile)}
    </span>
  );
}

export default function FanIdCard({ profile }: { profile: FanProfile }) {
  const since = profile.memberSince ? new Date(profile.memberSince).toLocaleDateString("es-CO", { month: "long", year: "numeric" }) : null;
  return (
    <div className="relative aspect-[1.586/1] w-full max-w-md overflow-hidden rounded-2xl bg-neutral-950 p-5 text-white shadow-2xl ring-1 ring-white/10 sm:p-6">
      <div className="absolute inset-y-0 right-0 w-1.5 bg-yellow-400" />
      <div className="flex items-start justify-between">
        <p className="text-sm font-black tracking-tight"><span className="text-yellow-400">⚡</span> NEXUS <span className="font-semibold text-neutral-400">FAN ID</span></p>
        {profile.status !== "active" && <span className="rounded bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase">Suspendido</span>}
      </div>
      <div className="mt-5 flex items-center gap-4">
        <FanAvatar profile={profile} size={64} />
        <div className="min-w-0">
          <p className="truncate text-xl font-black leading-tight">{profile.displayName || profile.username}</p>
          <p className="truncate text-sm text-neutral-400">@{profile.username}</p>
        </div>
      </div>
      <div className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-3 sm:inset-x-6 sm:bottom-6">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-500">Equipo</p>
          <p className="truncate text-sm font-bold">{profile.favoriteTeam || "—"}</p>
          {since && <p className="mt-1 text-[11px] text-neutral-500">Miembro desde {since}</p>}
        </div>
        <div className="text-right">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-500">Código</p>
          <p className="font-mono text-lg font-black tracking-widest text-yellow-400">{profile.fanCode}</p>
        </div>
      </div>
    </div>
  );
}
