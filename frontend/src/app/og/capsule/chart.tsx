// A story chart (blocks/visuals.ts) drawn as a 9:16 reel slide, so every
// chart in the article is also a TikTok frame. Satori rules: flexbox only
// (no grid, no conic-gradient), every multi-child div has display:flex,
// donuts are SVG. Fits the content box route.tsx gives it (820 px wide).

import {
  compareRows, formTokens, numberOf, pct, scoreboard, sides, tableParts, VISUAL_LABEL, fold,
  type Visual,
} from "@/components/admin/Editorial/blocks/visuals";

const Y = "#facc15";
const B = "#38bdf8";
const MUTED = "rgba(255,255,255,0.55)";
const PANEL = "rgba(255,255,255,0.07)";
const W = 820;

function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

function Header({ v }: { v: Visual }) {
  const showTitle = v.title && fold(v.title) !== fold(VISUAL_LABEL[v.kind]);
  return (
    <div style={{ display: "flex", flexDirection: "column", marginBottom: 44 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16, color: Y, fontSize: 34, fontWeight: 900, letterSpacing: 6 }}>
        <div style={{ width: 18, height: 18, borderRadius: 18, background: Y }} />
        {VISUAL_LABEL[v.kind].toUpperCase()}
      </div>
      {showTitle && <div style={{ display: "flex", marginTop: 14, fontSize: v.title.length > 34 ? 60 : 72, fontWeight: 900, lineHeight: 1.05, letterSpacing: -2, color: "white" }}>{clip(v.title, 60)}</div>}
    </div>
  );
}

function Body({ v }: { v: Visual }) {
  switch (v.kind) {
    case "cifras":
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          {v.rows.slice(0, 4).map(([value, label], i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", padding: "30px 36px", borderRadius: 34, background: "rgba(250,204,21,0.1)", border: "2px solid rgba(250,204,21,0.3)" }}>
              <div style={{ display: "flex", fontSize: 120, fontWeight: 900, lineHeight: 1, color: Y, letterSpacing: -4 }}>{clip(value, 10)}</div>
              <div style={{ display: "flex", fontSize: 40, marginTop: 10, color: "rgba(255,255,255,0.85)", lineHeight: 1.25 }}>{clip(label, 60)}</div>
            </div>
          ))}
        </div>
      );

    case "destacado": {
      const [value, label] = v.rows[0];
      return (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: value.length > 5 ? 200 : 280, fontWeight: 900, lineHeight: 0.9, letterSpacing: -12, color: Y }}>{clip(value, 8)}</div>
          <div style={{ display: "flex", marginTop: 30, fontSize: 56, fontWeight: 700, lineHeight: 1.2, color: "white" }}>{clip(label, 90)}</div>
        </div>
      );
    }

    case "barras": {
      const rows = v.rows.slice(0, 6);
      const values = rows.map((r) => numberOf(r[1]) ?? 0);
      const max = Math.max(...values);
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 34 }}>
          {rows.map(([label, value], i) => {
            const top = values[i] === max;
            return (
              <div key={i} style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontSize: 42, fontWeight: 700, color: top ? "white" : "rgba(255,255,255,0.8)" }}>
                  <div style={{ display: "flex" }}>{`${i + 1}. ${clip(label, 24)}`}</div>
                  <div style={{ display: "flex", fontSize: 56, fontWeight: 900, color: top ? Y : "white" }}>{clip(value, 8)}</div>
                </div>
                <div style={{ display: "flex", width: W, height: 34, marginTop: 12, borderRadius: 34, background: PANEL }}>
                  <div style={{ display: "flex", width: Math.round((W * pct(values[i], max)) / 100), height: 34, borderRadius: 34, background: top ? "linear-gradient(90deg, #a16207, #facc15)" : "linear-gradient(90deg, #4b5563, #9ca3af)" }} />
                </div>
              </div>
            );
          })}
        </div>
      );
    }

    case "comparativa": {
      const [a, b] = sides(v.title);
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 40 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 50, fontWeight: 900 }}>
            <div style={{ display: "flex", color: Y }}>{clip(a, 14)}</div>
            <div style={{ display: "flex", fontSize: 28, padding: "6px 18px", borderRadius: 30, background: "white", color: "#0a0a0a" }}>VS</div>
            <div style={{ display: "flex", color: B }}>{clip(b, 14)}</div>
          </div>
          {compareRows(v).slice(0, 5).map((r, i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <div style={{ display: "flex", fontSize: 72, fontWeight: 900, color: r.winner === "a" ? Y : MUTED }}>{clip(r.a, 7)}</div>
                <div style={{ display: "flex", fontSize: 32, fontWeight: 700, letterSpacing: 2, color: "rgba(255,255,255,0.8)" }}>{clip(r.label, 22).toUpperCase()}</div>
                <div style={{ display: "flex", fontSize: 72, fontWeight: 900, color: r.winner === "b" ? B : MUTED }}>{clip(r.b, 7)}</div>
              </div>
              <div style={{ display: "flex", width: W, height: 22, marginTop: 8, gap: 6 }}>
                <div style={{ display: "flex", width: Math.round(((W - 6) * r.share) / 100), height: 22, borderRadius: 22, background: Y, opacity: r.winner === "b" ? 0.45 : 1 }} />
                <div style={{ display: "flex", width: Math.round(((W - 6) * (100 - r.share)) / 100), height: 22, borderRadius: 22, background: B, opacity: r.winner === "a" ? 0.45 : 1 }} />
              </div>
            </div>
          ))}
        </div>
      );
    }

    case "marcador": {
      const s = scoreboard(v);
      const team = (side: "home" | "away", [name, goals]: [string, string]) => (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 360 }}>
          <div style={{ display: "flex", fontSize: 44, fontWeight: 900, color: s.winner === side ? "white" : "rgba(255,255,255,0.7)", textAlign: "center" }}>{clip(name, 14).toUpperCase()}</div>
          <div style={{ display: "flex", fontSize: 260, fontWeight: 900, lineHeight: 1, letterSpacing: -10, color: s.winner === side ? Y : MUTED }}>{clip(goals, 3)}</div>
        </div>
      );
      return (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "40px 10px", borderRadius: 40, background: PANEL }}>
            {team("home", s.home)}
            <div style={{ display: "flex", fontSize: 90, fontWeight: 900, color: "rgba(255,255,255,0.35)" }}>–</div>
            {team("away", s.away)}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18, marginTop: 40 }}>
            {s.events.slice(0, 5).map(([minute, what], i) => (
              <div key={i} style={{ display: "flex", gap: 24, fontSize: 40, color: "white" }}>
                <div style={{ display: "flex", width: 110, fontWeight: 900, color: Y }}>{clip(minute, 6)}</div>
                <div style={{ display: "flex", flex: 1 }}>{clip(what, 34)}</div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case "racha":
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 50 }}>
          {v.rows.slice(0, 4).map(([teamName, results], i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div style={{ display: "flex", fontSize: 50, fontWeight: 900, color: "white" }}>{clip(teamName, 22)}</div>
              <div style={{ display: "flex", gap: 14 }}>
                {formTokens(results).slice(0, 6).map((r, k) => (
                  <div key={k} style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 112, height: 112, borderRadius: 26, fontSize: 52, fontWeight: 900,
                    background: r === "G" ? "#22c55e" : r === "E" ? "#9ca3af" : "#ef4444", color: r === "P" ? "white" : "#0a0a0a" }}>{r}</div>
                ))}
              </div>
            </div>
          ))}
        </div>
      );

    case "porcentaje": {
      const R = 92;
      const C = 2 * Math.PI * R;
      return (
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", rowGap: 40 }}>
          {v.rows.slice(0, 4).map(([label, value], i, all) => {
            const n = Math.max(0, Math.min(100, numberOf(value) ?? 0));
            return (
              <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: all.length === 3 ? 270 : 390 }}>
                <div style={{ display: "flex", position: "relative", width: 240, height: 240, alignItems: "center", justifyContent: "center" }}>
                  <svg width="240" height="240" viewBox="0 0 240 240" style={{ position: "absolute", top: 0, left: 0 }}>
                    <circle cx="120" cy="120" r={R} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="26" />
                    <circle cx="120" cy="120" r={R} fill="none" stroke={Y} strokeWidth="26" strokeLinecap="round"
                      strokeDasharray={`${(C * n) / 100} ${C}`} transform="rotate(-90 120 120)" />
                  </svg>
                  <div style={{ display: "flex", fontSize: 64, fontWeight: 900, color: "white" }}>{`${Math.round(n)}%`}</div>
                </div>
                <div style={{ display: "flex", marginTop: 16, fontSize: 36, fontWeight: 700, color: "rgba(255,255,255,0.85)", textAlign: "center", justifyContent: "center" }}>{clip(label, 28)}</div>
              </div>
            );
          })}
        </div>
      );
    }

    case "tabla": {
      const { rows } = tableParts(v);
      const shown = rows.slice(0, 7);
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {shown.map((r, i) => {
            const cells = r.length === 2 ? [String(i + 1), ...r] : r;
            const [pos, name, ...rest] = cells;
            const pts = rest[rest.length - 1] ?? "";
            return (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 24, padding: "22px 28px", borderRadius: 24, fontSize: 44,
                background: i === 0 ? "linear-gradient(90deg, rgba(250,204,21,0.3), rgba(250,204,21,0.05))" : PANEL, color: "white" }}>
                <div style={{ display: "flex", width: 60, fontWeight: 900, color: i === 0 ? Y : MUTED }}>{clip(pos, 3)}</div>
                <div style={{ display: "flex", flex: 1, fontWeight: 700 }}>{clip(name, 18)}</div>
                <div style={{ display: "flex", fontWeight: 900, fontSize: 52, color: i === 0 ? Y : "white" }}>{clip(pts, 5)}</div>
              </div>
            );
          })}
        </div>
      );
    }

    case "cronologia":
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 34, paddingLeft: 40, borderLeft: `6px solid rgba(250,204,21,0.4)` }}>
          {v.rows.slice(0, 5).map(([when, what], i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 36, fontWeight: 900, color: Y, letterSpacing: 2 }}>{clip(when, 24).toUpperCase()}</div>
              <div style={{ display: "flex", fontSize: 44, lineHeight: 1.25, color: "white", marginTop: 6 }}>{clip(what, 60)}</div>
            </div>
          ))}
        </div>
      );

    case "clave":
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 34 }}>
          {v.rows.slice(0, 5).map(([point], i) => (
            <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 26 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 64, height: 64, borderRadius: 64, background: Y, color: "#0a0a0a", fontSize: 38, fontWeight: 900, flexShrink: 0 }}>✓</div>
              <div style={{ display: "flex", flex: 1, fontSize: 48, fontWeight: 700, lineHeight: 1.22, color: "white" }}>{clip(point, 70)}</div>
            </div>
          ))}
        </div>
      );
  }
}

export function ChartSlide({ visual }: { visual: Visual }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", width: W }}>
      <Header v={visual} />
      <Body v={visual} />
      {visual.source && <div style={{ display: "flex", marginTop: 34, fontSize: 30, color: MUTED }}>{`Fuente: ${clip(visual.source, 50)}`}</div>}
    </div>
  );
}
