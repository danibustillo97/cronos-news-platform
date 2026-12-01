// Player photos for the ficha visual: the reader sees the real headshot (ESPN,
// via /api/players/search) instead of initials. The fence stays text-only —
// the photo is looked up by name in the browser and cached for the session.

export interface PlayerFace { id?: string; name: string; image: string | null; team: string | null; credit?: string | null }

const faces = new Map<string, Promise<PlayerFace | null>>();

const fold = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** The player behind a name, only when the search's best hit really is that name. */
export function findPlayer(apiUrl: (path: string) => string, name: string): Promise<PlayerFace | null> {
  const key = fold(name);
  if (key.length < 3) return Promise.resolve(null);
  const hit = faces.get(key);
  if (hit) return hit;
  const job = (async () => {
    try {
      const res = await fetch(apiUrl(`/api/players/search?q=${encodeURIComponent(name)}&limit=3`));
      if (!res.ok) return null;
      const { players } = (await res.json()) as { players?: PlayerFace[] };
      const words = key.split(/\s+/);
      const last = words[words.length - 1];
      const best = (players ?? []).find((p) => fold(p.name) === key) ?? (players ?? []).find((p) => fold(p.name).split(/\s+/).includes(last));
      if (!best) return null;
      // Search rarely carries a photo: ask for the real one (ESPN headshot, else free-licence Wikimedia).
      const photo = await fetch(apiUrl(`/api/players/photo?name=${encodeURIComponent(best.name)}${best.id ? `&id=${encodeURIComponent(best.id)}` : ""}`))
        .then((r) => (r.ok ? r.json() : null)).catch(() => null) as { image?: string | null; credit?: string | null } | null;
      return { ...best, image: photo?.image ?? best.image, credit: photo?.credit ?? null };
    } catch { return null; }
  })();
  faces.set(key, job);
  return job;
}

/** Puts the real photo of the player on every ficha poster under `root` that has no cutout (idempotent). */
export function dressPlayers(root: ParentNode, apiUrl: (path: string) => string): void {
  root.querySelectorAll<HTMLElement>(".nx-fc[data-nx-player]").forEach((card) => {
    const stage = card.querySelector<HTMLElement>(".nx-fc-stage");
    if (!stage || stage.querySelector(".nx-fc-cut, .nx-fc-photo") || card.dataset.nxFace) return;
    card.dataset.nxFace = "pending";
    void findPlayer(apiUrl, card.dataset.nxPlayer ?? "").then((p) => {
      if (!p?.image) { card.dataset.nxFace = "none"; return; }
      if (stage.querySelector(".nx-fc-cut, .nx-fc-photo")) return;
      const img = document.createElement("img");
      img.className = "nx-fc-photo";
      img.src = p.image;
      img.alt = "";
      img.decoding = "async";
      img.onerror = () => { img.remove(); card.dataset.nxFace = "none"; };
      img.onload = () => { card.dataset.nxFace = "photo"; };
      stage.insertBefore(img, stage.querySelector(".nx-fc-plate"));
    });
  });
}
