// FAN ID identity helpers (no JSX: shared by the card, the account page and tests).

export const AVATAR_COLORS: Record<string, { bg: string; fg: string; label: string }> = {
  amarillo: { bg: "#facc15", fg: "#0a0a0a", label: "Amarillo NEXUS" },
  negro: { bg: "#171717", fg: "#facc15", label: "Negro" },
  blanco: { bg: "#f5f5f5", fg: "#0a0a0a", label: "Blanco" },
  azul: { bg: "#1d4ed8", fg: "#ffffff", label: "Azul" },
  rojo: { bg: "#dc2626", fg: "#ffffff", label: "Rojo" },
  verde: { bg: "#15803d", fg: "#ffffff", label: "Verde" },
  naranja: { bg: "#ea580c", fg: "#ffffff", label: "Naranja" },
  morado: { bg: "#6d28d9", fg: "#ffffff", label: "Morado" },
};

export interface FanProfile {
  fanCode: string;
  username: string;
  displayName: string | null;
  avatar: string;
  favoriteTeam: string | null;
  status: string;
  memberSince: string | null;
}

export function initials(profile: Pick<FanProfile, "displayName" | "username">): string {
  const source = (profile.displayName || profile.username).replace(/[_\d]+/g, " ").trim();
  const words = source.split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "N").slice(0, 2);
  return letters.toUpperCase();
}
