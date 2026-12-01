"""Genera el grafo del código de NEXUS para Obsidian.

Una nota por módulo real (frontend, backend, automatización), enlazada por
sus IMPORTS reales y por las llamadas del frontend a la API del backend, más
notas de capa, de funcionalidad y un mapa. Las notas generadas viven en
`Código/` y se reescriben en cada ejecución; las notas escritas a mano del
vault no se tocan.

Uso (desde la raíz del repo):
    python obsidian-vault/_scripts/generar_grafo.py
"""
from __future__ import annotations

import ast
import json
import re
from collections import defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
VAULT = ROOT / "obsidian-vault"
OUT = VAULT / "Código"
FE = ROOT / "frontend" / "src"
BE = ROOT / "backend" / "app"
AU = ROOT / "automation"
SKIP_DIRS = {"node_modules", "venv", "__pycache__", ".next", "dist", "build", ".pytest_cache"}

# ── Agrupación: archivo -> módulo ───────────────────────────────────────────

LIB_GROUPS = {
    "Anuncios": ["adConfig", "adSlots", "useAdSlots"],
    "Partidos y marcadores": ["matchCenter", "matchPhase", "matchStatus", "matchModalBus", "useMatchCenter", "useScoreboard",
                              "standings", "useStandings", "leagueLogos", "sportsLeagues", "footballBroadcastStorage", "streamSource", "hlsLoader"],
    "Jugadores": ["players", "usePlayers"],
    "Feed del portal": ["feedComposer", "homeData", "insightsFeed", "useInsightsFeed", "portalLayout", "usePortalLayout", "usePortalNews",
                        "newsFreshness", "newsCategory", "readTime", "byline", "moments", "useMoments", "modalStack", "sheetBus"],
    "Fans y participación": ["fanPlay", "polls", "usePolls", "picks", "usePicks", "slip", "social", "useSocial"],
    "Cápsulas y reels del portal": ["capsules", "useCapsules", "reels"],
    "SEO y analítica": ["seoTitle", "jsonLd", "siteAnalytics"],
    "Sesión, Supabase y seguridad": ["supabaseAuth", "supabaseClient", "supabaseServer", "adminSession", "oauthState", "tokenEncryption",
                                     "securityMigration", "dataPolicy"],
    "Medios e imágenes": ["media", "compressImage", "imageCompression", "imageProxyValidation", "apiProxy"],
    "Utilidades": ["textUtils", "platform", "chatgpt"],
}
LIB_OF = {stem: g for g, stems in LIB_GROUPS.items() for stem in stems}

VISUAL_GROUPS = {
    "núcleo": ["core", "index"],
    "inteligencia editorial": ["intel", "prompt", "style"],
    "equipos y jugadores": ["teams", "useTeams", "players", "cutout", "refresh"],
    "lector interactivo": ["interact"],
}
VISUAL_OF = {stem: g for g, stems in VISUAL_GROUPS.items() for stem in stems}

PORTAL_GROUPS = [
    ("Escenario", re.compile(r"^Stage")),
    ("Partidos", re.compile(r"^(Match|LiveStrip|TableModal|Crest)")),
    ("Reels y video", re.compile(r"^(Reel|BriefReel|VideoPlayer|Radio)")),
    ("Fans", re.compile(r"^(Poll|ArticlePolls|FanPlay|Parleys|Social|Moment)")),
    ("Anuncios", re.compile(r"^(FeedAd|PlacementAd|SideRails)")),
]


def stem_of(p: Path) -> str:
    name = p.name
    for suffix in (".test.tsx", ".test.ts", ".tsx", ".ts", ".py"):
        if name.endswith(suffix):
            return name[: -len(suffix)]
    return p.stem


def module_of(path: Path) -> tuple[str, str] | None:
    """(capa, nombre del módulo) o None si el archivo no entra al grafo."""
    try:
        rel = path.relative_to(FE)
        parts = rel.parts
        if parts[0] == "app":
            if len(parts) > 2 and parts[1] == "dev":
                return None  # páginas de desarrollo
            seg = parts[1] if len(parts) > 2 else "(raíz)"
            if seg == "api":
                return ("Frontend", "Rutas API de Next")
            return ("Frontend", f"Página · {seg}" if seg != "(raíz)" else "Layout y página raíz")
        if parts[0] == "components":
            area = parts[1] if len(parts) > 2 else "(sueltos)"
            if area == "admin" and len(parts) > 3:
                sub = parts[2]
                if sub == "Editorial" and len(parts) > 4:
                    return ("Frontend", f"Editorial · {parts[3]}")
                if sub == "Editorial":
                    return ("Frontend", "Editorial · mesa")
                return ("Frontend", f"Admin · {sub}")
            if area == "admin":
                return ("Frontend", "Admin · panel")
            if area == "portal":
                stem = stem_of(path)
                for label, rx in PORTAL_GROUPS:
                    if rx.search(stem):
                        return ("Frontend", f"Portal · {label}")
                return ("Frontend", "Portal · base")
            return ("Frontend", f"Componentes · {area}")
        if parts[0] == "lib":
            if parts[1] == "visual-engine":
                if len(parts) > 3 and parts[2] == "kinds":
                    return ("Frontend", "Motor visual · tipos de gráfico")
                return ("Frontend", f"Motor visual · {VISUAL_OF.get(stem_of(path), 'núcleo')}")
            return ("Frontend", f"lib · {LIB_OF.get(stem_of(path), 'Utilidades')}")
        if parts[0] == "studio":
            return ("Frontend", f"Studio · {parts[1]}" if len(parts) > 2 else "Studio")
        if parts[0] == "types":
            return ("Frontend", "Tipos compartidos")
        if parts[0] == "hooks":
            return ("Frontend", "Hooks")
        return ("Frontend", f"Frontend · {stem_of(path) if len(parts) == 1 else parts[0]}")
    except ValueError:
        pass
    try:
        rel = path.relative_to(BE)
        parts = rel.parts
        if path.name == "__init__.py" and len(parts) <= 2:
            return None
        if parts[0] == "domain":
            return ("Backend", f"Dominio · {parts[1] if len(parts) > 2 else stem_of(path)}")
        if parts[0] == "application":
            return ("Backend", f"Caso de uso · {stem_of(path)}") if path.name != "__init__.py" else None
        if parts[0] == "infrastructure":
            return ("Backend", f"Infra · {parts[1] if len(parts) > 2 else stem_of(path)}")
        if parts[0] == "presentation":
            if len(parts) > 2 and parts[1] == "api":
                return ("Backend", f"API · {stem_of(path)}") if path.name != "__init__.py" else None
            return ("Backend", "API · aplicación")
        return ("Backend", f"Backend · {stem_of(path) if len(parts) == 1 else parts[0]}")
    except ValueError:
        pass
    try:
        rel = path.relative_to(AU)
        parts = rel.parts
        if parts[0] in {"tests", "docs"} or "tests" in parts:
            return None
        if parts[0] == "src" and len(parts) > 2:
            return ("Automatización", f"Scraper · {parts[1]}")
        if parts[0] == "runtime":
            sub = parts[2] if len(parts) > 3 and parts[1] == "app" else "runtime"
            return ("Automatización", f"Runtime local · {sub}")
        if parts[0] in {"lab", "narrator"}:
            return ("Automatización", f"Automatización · {parts[0]}")
        return ("Automatización", "Jobs programados")
    except ValueError:
        return None


# ── Lectura del código ──────────────────────────────────────────────────────

def source_files() -> list[Path]:
    out: list[Path] = []
    for base, exts in ((FE, (".ts", ".tsx")), (BE, (".py",)), (AU, (".py",))):
        for p in base.rglob("*"):
            if p.suffix in exts and p.is_file() and not (set(p.parts) & SKIP_DIRS):
                out.append(p)
    return out


TS_IMPORT = re.compile(r"""(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)""")
API_CALL = re.compile(r"""['"`](/api/[a-z0-9\-_/]+)""")


def resolve_ts(spec: str, src: Path) -> Path | None:
    if spec.startswith("@/"):
        base = FE / spec[2:]
    elif spec.startswith("."):
        base = (src.parent / spec).resolve()
    else:
        return None
    for cand in (base, *(base.with_name(base.name + e) for e in (".ts", ".tsx")), base / "index.ts", base / "index.tsx"):
        if cand.is_file():
            return cand
    return None


def resolve_py(module: str, src: Path) -> Path | None:
    if module.startswith("app."):
        base = BE.parent / Path(*module.split("."))
    elif src.is_relative_to(AU):
        base = (AU / Path(*module.split("."))) if not module.startswith("src") else AU / Path(*module.split("."))
    else:
        return None
    for cand in (base.with_suffix(".py"), base / "__init__.py"):
        if cand.is_file():
            return cand
    return None


def header_comment(p: Path) -> str:
    """El comentario de cabecera del archivo: su propia descripción."""
    try:
        text = p.read_text(encoding="utf-8", errors="ignore")
    except OSError:
        return ""
    if p.suffix == ".py":
        try:
            doc = ast.get_docstring(ast.parse(text)) or ""
        except SyntaxError:
            doc = ""
        if not doc:
            lines = []
            for line in text.splitlines():
                s = line.strip()
                if s.startswith("#"):
                    lines.append(s.lstrip("# "))
                elif s and lines:
                    break
                elif s and not s.startswith(("from", "import")):
                    break
            doc = " ".join(lines)
        return " ".join(doc.split())[:420]
    lines: list[str] = []
    in_block = False
    for line in text.splitlines():
        s = line.strip()
        if not lines and s in ('"use client";', "'use client'", "\"use client\"", "'use server'"):
            continue
        if s.startswith("//"):
            lines.append(s.lstrip("/ ").strip())
        elif s.startswith("/*"):
            in_block = True
            lines.append(s.strip("/* ").strip())
        elif in_block:
            if "*/" in s:
                in_block = False
            lines.append(s.strip("*/ ").strip())
        elif not s and not lines:
            continue
        else:
            break
    return " ".join(" ".join(lines).split())[:420]


def router_prefixes() -> dict[str, str]:
    """'/api/players' -> 'API · players' (prefijo del APIRouter de cada archivo)."""
    out: dict[str, str] = {}
    api_dir = BE / "presentation" / "api"
    for p in api_dir.glob("*.py"):
        m = re.search(r'APIRouter\([^)]*prefix\s*=\s*"([^"]+)"', p.read_text(encoding="utf-8", errors="ignore"))
        if m:
            out[m.group(1)] = f"API · {p.stem}"
    return out


# ── Notas curadas (funcionalidades y descripciones que el código no dice solo) ──

FEATURES = {
    "Motor visual NEXUS": ("Gráficos nativos, animados e interactivos dentro de las noticias (:::marcador, :::ficha, :::itinerario…), con escudos oficiales y Lectura NEXUS.",
                           ["Motor visual · núcleo", "Motor visual · tipos de gráfico", "Motor visual · inteligencia editorial", "Motor visual · equipos y jugadores",
                            "Motor visual · lector interactivo", "Editorial · blocks", "Componentes · news", "API · sports", "Dominio · artifact"]),
    "Reel Engine": ("Reels verticales dibujados en canvas: guion → escenas → voz IA → mezcla → MP4, seguros para TikTok, Instagram, Facebook, Shorts y X.",
                    ["Editorial · reels", "Editorial · capsules", "Editorial · blocks", "Motor visual · núcleo", "API · voice", "Dominio · voice", "API · players"]),
    "Voz IA del narrador": ("Narración neuronal gratuita (edge-tts) frase por frase, con pausas por puntuación, entonación por frase y diccionario de pronunciación.",
                            ["API · voice", "Dominio · voice", "Editorial · reels"]),
    "Fichas y duelos de jugadores": ("Póster del jugador con foto recortada (sin fondo) o foto real verificada, colores del club y cifras; duelos de dos fichas.",
                                     ["Motor visual · tipos de gráfico", "Motor visual · equipos y jugadores", "Editorial · blocks", "API · players", "lib · Jugadores"]),
    "Prompt editorial de IA": ("El brief a ChatGPT: tipo de noticia, estructura de la pieza, datos a investigar, gráficos por tipo, SEO, portada y guion del reel.",
                               ["Editorial · blocks", "Motor visual · inteligencia editorial", "Motor visual · núcleo"]),
    "Descubrimiento de noticias": ("Scraper de fuentes (GitHub Actions) y botón «Buscar» del runtime local que alimentan el radar de Editorial.",
                                   ["Jobs programados", "Scraper · scraper", "Scraper · sources_config", "Runtime local · runtime", "API · discovery", "Dominio · discovery"]),
    "Portal": ("La portada pública: escenario, feed de 24 h, partidos en vivo, reels, encuestas y anuncios.",
               ["Portal · Escenario", "Portal · base", "Portal · Partidos", "Portal · Reels y video", "Portal · Fans", "lib · Feed del portal", "API · portal"]),
    "Publicación": ("Validación del artículo (bloqueos y avisos), categoría automática y publicación inmediata o programada.",
                    ["Editorial · mesa", "Editorial · blocks", "Dominio · artifact", "Dominio · publication", "API · editorial", "Jobs programados"]),
}

LAYER_COLOR = {"Frontend": 0x38BDF8, "Backend": 0x22C55E, "Automatización": 0xF97316}


def slug(name: str) -> str:
    return re.sub(r'[\\/:*?"<>|#^\[\]]', "-", name).strip()


def main() -> None:
    files = source_files()
    mod_files: dict[str, list[Path]] = defaultdict(list)
    layer: dict[str, str] = {}
    for f in files:
        m = module_of(f)
        if not m:
            continue
        layer[m[1]] = m[0]
        mod_files[m[1]].append(f)

    deps: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    api_calls: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    prefixes = router_prefixes()
    for mod, fs in mod_files.items():
        for f in fs:
            if ".test." in f.name or f.name.startswith("test_"):
                continue
            text = f.read_text(encoding="utf-8", errors="ignore")
            targets: list[Path] = []
            if f.suffix in (".ts", ".tsx"):
                for a, b in TS_IMPORT.findall(text):
                    t = resolve_ts(a or b, f)
                    if t:
                        targets.append(t)
                for call in API_CALL.findall(text):
                    best = max((p for p in prefixes if call.startswith(p)), key=len, default=None)
                    if best:
                        api_calls[mod][prefixes[best]] += 1
            else:
                try:
                    tree = ast.parse(text)
                except SyntaxError:
                    continue
                for node in ast.walk(tree):
                    if isinstance(node, ast.ImportFrom) and node.module and node.level == 0:
                        t = resolve_py(node.module, f)
                        if t:
                            targets.append(t)
                    elif isinstance(node, ast.Import):
                        for alias in node.names:
                            t = resolve_py(alias.name, f)
                            if t:
                                targets.append(t)
            for t in targets:
                tm = module_of(t)
                if tm and tm[1] != mod:
                    deps[mod][tm[1]] += 1

    used_by: dict[str, dict[str, int]] = defaultdict(dict)
    for a, ds in deps.items():
        for b, n in ds.items():
            used_by[b][a] = n
    for a, calls in api_calls.items():
        for b, n in calls.items():
            used_by[b][a] = used_by[b].get(a, 0) + n

    def lines(p: Path) -> int:
        try:
            return sum(1 for _ in p.open(encoding="utf-8", errors="ignore"))
        except OSError:
            return 0

    today = date.today().isoformat()
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.rglob("*.md"):
        old.unlink()
    feature_of: dict[str, list[str]] = defaultdict(list)
    for feat, (_, mods) in FEATURES.items():
        for m in mods:
            feature_of[m].append(feat)

    for mod, fs in sorted(mod_files.items()):
        lay = layer[mod]
        code = [f for f in fs if ".test." not in f.name and not f.name.startswith("test_")]
        tests = [f for f in fs if f not in code]
        sized = sorted(((lines(f), f) for f in code), key=lambda x: -x[0])
        total = sum(n for n, _ in sized)
        main_file = sized[0][1] if sized else None
        desc = next((h for _, f in sized[:4] if (h := header_comment(f))), "")
        rel_dir = Path(*Path(main_file.relative_to(ROOT)).parts[:-1]).as_posix() if main_file else ""
        body = [
            "---",
            "tipo: módulo",
            f"capa: {lay}",
            f"ruta: {rel_dir}",
            f"archivos: {len(code)}",
            f"lineas: {total}",
            f"pruebas: {len(tests)}",
            f"generado: {today}",
            "tags:",
            "  - código",
            f"  - {lay.lower()}",
            "---",
            "",
            f"# {mod}",
            "",
            f"> {desc}" if desc else f"> Módulo de la capa [[{lay}]].",
            "",
            f"Capa: [[{lay}]] · {len(code)} archivos · {total:,} líneas · {len(tests)} pruebas".replace(",", "."),
        ]
        if feature_of.get(mod):
            body += ["", "Parte de: " + " · ".join(f"[[{f}]]" for f in feature_of[mod])]
        if deps.get(mod):
            body += ["", "## Depende de", *[f"- [[{slug(m)}]] · {n}" for m, n in sorted(deps[mod].items(), key=lambda x: -x[1])]]
        if api_calls.get(mod):
            body += ["", "## Llama a la API", *[f"- [[{slug(m)}]] · {n}" for m, n in sorted(api_calls[mod].items(), key=lambda x: -x[1])]]
        if used_by.get(mod):
            body += ["", "## Lo usan", *[f"- [[{slug(m)}]] · {n}" for m, n in sorted(used_by[mod].items(), key=lambda x: -x[1])]]
        body += ["", "## Archivos", *[f"- `{f.relative_to(ROOT).as_posix()}` · {n}" for n, f in sized[:25]]]
        if len(sized) > 25:
            body.append(f"- … y {len(sized) - 25} más")
        folder = OUT / lay
        folder.mkdir(parents=True, exist_ok=True)
        (folder / f"{slug(mod)}.md").write_text("\n".join(body) + "\n", encoding="utf-8")

    # Capas
    for lay in ("Frontend", "Backend", "Automatización"):
        mods = sorted(m for m in mod_files if layer[m] == lay)
        groups: dict[str, list[str]] = defaultdict(list)
        for m in mods:
            groups[m.split(" · ")[0] if " · " in m else m].append(m)
        body = ["---", "tipo: capa", f"generado: {today}", "tags:", "  - código", "  - capa", "---", "", f"# {lay}", "",
                f"{len(mods)} módulos. Vuelve al [[Mapa del código]].", ""]
        for g, ms in sorted(groups.items()):
            body += [f"## {g}", *[f"- [[{slug(m)}]]" for m in ms], ""]
        (OUT / f"{lay}.md").write_text("\n".join(body), encoding="utf-8")

    # Funcionalidades
    feat_dir = OUT / "Funcionalidades"
    feat_dir.mkdir(exist_ok=True)
    for feat, (desc, mods) in FEATURES.items():
        present = [m for m in mods if m in mod_files]
        body = ["---", "tipo: funcionalidad", f"generado: {today}", "tags:", "  - funcionalidad", "---", "", f"# {feat}", "", f"> {desc}", "",
                "## Módulos", *[f"- [[{slug(m)}]] ({layer[m]})" for m in present], "", "Vuelve al [[Mapa del código]]."]
        (feat_dir / f"{slug(feat)}.md").write_text("\n".join(body) + "\n", encoding="utf-8")

    # Mapa
    edges = sum(len(d) for d in deps.values()) + sum(len(d) for d in api_calls.values())
    hubs = sorted(mod_files, key=lambda m: -(len(used_by.get(m, {})) + len(deps.get(m, {}))))[:12]
    body = ["---", "tipo: mapa", f"generado: {today}", "tags:", "  - código", "  - mapa", "aliases:", "  - Grafo del código", "---", "",
            "# Mapa del código", "",
            f"Generado desde el código el {today}: **{len(mod_files)} módulos** y **{edges} conexiones** (imports reales y llamadas del frontend a la API).",
            "Regenéralo con `python obsidian-vault/_scripts/generar_grafo.py`.", "",
            "## Capas", "- [[Frontend]] — Next.js: portal, editorial, motor visual, motor de reels",
            "- [[Backend]] — FastAPI en capas: dominio → casos de uso → infraestructura → API",
            "- [[Automatización]] — scraper, jobs programados y runtime local", "",
            "## Funcionalidades", *[f"- [[{slug(f)}]] — {d}" for f, (d, _) in FEATURES.items()], "",
            "## Los módulos más conectados", *[f"- [[{slug(m)}]] · {len(used_by.get(m, {}))} lo usan, depende de {len(deps.get(m, {}))}" for m in hubs], "",
            "## Contexto", "- [[Home]] · [[Stack Técnico]] · [[Estructura del Proyecto]] · [[Supabase]] · [[Roadmap]]"]
    (OUT / "Mapa del código.md").write_text("\n".join(body) + "\n", encoding="utf-8")

    # Colores del grafo por capa (sin tocar el resto de la configuración del usuario).
    gpath = VAULT / ".obsidian" / "graph.json"
    graph = json.loads(gpath.read_text(encoding="utf-8")) if gpath.exists() else {}
    graph["colorGroups"] = [
        {"query": 'path:"Código/Funcionalidades"', "color": {"a": 1, "rgb": 0xFACC15}},
        {"query": "tag:#mapa OR tag:#capa", "color": {"a": 1, "rgb": 0xFFFFFF}},
        *[{"query": f'path:"Código/{lay}"', "color": {"a": 1, "rgb": c}} for lay, c in LAYER_COLOR.items()],
        {"query": "-path:Código", "color": {"a": 1, "rgb": 0xA855F7}},
    ]
    graph.update({"showArrow": True, "hideUnresolved": True, "showOrphans": False, "linkDistance": 180, "repelStrength": 14, "nodeSizeMultiplier": 1.3})
    gpath.write_text(json.dumps(graph, indent=2), encoding="utf-8")
    print(f"{len(mod_files)} módulos, {edges} conexiones, {len(FEATURES)} funcionalidades -> {OUT}")


if __name__ == "__main__":
    main()
