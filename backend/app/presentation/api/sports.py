from __future__ import annotations

# Real, live football data -- a thin read-through proxy to ESPN's public
# scoreboard/standings JSON (site.api.espn.com), not a stored/scraped
# snapshot that goes stale (the `match_results` table this replaced on
# the homepage hadn't been refreshed since January). No API key needed;
# these are the same public endpoints ESPN's own site calls. Pure
# infrastructure-free passthrough for display -- no domain entity, no
# repository, because there's no business state of ours involved.

import asyncio
from datetime import date as Date, datetime

import httpx
from fastapi import APIRouter, HTTPException, Query, Response

from app.domain.football.match_status import belongs_to_today, bogota_today, espn_dates, legacy_bucket, normalize_status

from app.domain.football.formats import format_for, group_label

router = APIRouter(prefix="/api/sports", tags=["sports"])

_ESPN_BASE = "https://site.api.espn.com/apis/site/v2/sports/soccer"
_ESPN_STANDINGS_BASE = "https://site.api.espn.com/apis/v2/sports/soccer"

LEAGUE_NAMES: dict[str, str] = {
    "col.1": "Liga BetPlay",
    "eng.1": "Premier League",
    "esp.1": "La Liga",
    "ita.1": "Serie A",
    "ger.1": "Bundesliga",
    "uefa.champions": "Champions League",
    "uefa.europa": "Europa League",
    "fra.1": "Ligue 1",
    "conmebol.libertadores": "Libertadores",
    "conmebol.sudamericana": "Sudamericana",
}

_DEFAULT_SCOREBOARD_LEAGUES = [
    "col.1", "uefa.champions", "conmebol.libertadores", "conmebol.sudamericana", "esp.1", "eng.1",
]

# Cobertura ampliada del centro de jornada. Se mantiene separada del marcador
# compacto para no cambiar el contrato ni el volumen de los consumidores actuales.
_MATCHDAY_LEAGUES = [
    "col.1", "uefa.champions", "uefa.europa",
    "conmebol.libertadores", "conmebol.sudamericana",
    "eng.1", "esp.1", "ita.1", "ger.1", "fra.1",
]
# Orden de prioridad real pedido: copas continentales primero, ligas locales
# después. ESPN devuelve tabla vacía (children == []) para competiciones en
# fase eliminatoria sin grupos -- el frontend ya lo maneja como estado vacío.
_STANDINGS_TABS = [
    "uefa.champions", "conmebol.libertadores", "conmebol.sudamericana",
    "col.1", "eng.1", "esp.1", "ita.1", "ger.1",
]



async def _fetch_league_day(client: httpx.AsyncClient, league: str, day: str) -> list[dict]:
    try:
        res = await client.get(f"{_ESPN_BASE}/{league}/scoreboard", params={"dates": day}, timeout=8.0)
        res.raise_for_status()
        return res.json().get("events", []) or []
    except Exception:
        return []


async def _fetch_league_scoreboard(client: httpx.AsyncClient, league: str, day: Date | None = None) -> list[dict]:
    """Matches of a Colombia day (today by default, plus any still being played since the night before), with their real state.

    Before: ESPN's date-less scoreboard returned its "current round", mixing yesterday's and older games.
    """
    today = day or bogota_today()
    days = await asyncio.gather(*(_fetch_league_day(client, league, d) for d in espn_dates(today)))
    seen: set[str] = set()
    events = [e for day in days for e in day if str(e.get("id")) not in seen and not seen.add(str(e.get("id")))]

    matches = []
    for event in events:
        competition = (event.get("competitions") or [{}])[0]
        competitors = competition.get("competitors") or []
        home = next((c for c in competitors if c.get("homeAway") == "home"), None)
        away = next((c for c in competitors if c.get("homeAway") == "away"), None)
        if not home or not away:
            continue
        status_obj = event.get("status", {}) or {}
        status = status_obj.get("type", {}) or {}
        state = normalize_status(status)
        if not belongs_to_today(state, event.get("date"), today):
            continue
        matches.append({
            "id": event.get("id"),
            "league": league,
            "leagueName": LEAGUE_NAMES.get(league, league),
            "homeTeam": home.get("team", {}).get("displayName", "?"),
            "awayTeam": away.get("team", {}).get("displayName", "?"),
            "homeLogo": home.get("team", {}).get("logo"),
            "awayLogo": away.get("team", {}).get("logo"),
            "homeScore": int(home.get("score") or 0),
            "awayScore": int(away.get("score") or 0),
            "status": legacy_bucket(state),
            "statusDetail": status.get("shortDetail", ""),
            "matchState": state,
            "statusName": status.get("name", ""),
            "clock": status_obj.get("displayClock", ""),
            "date": event.get("date"),
            "venue": (competition.get("venue") or {}).get("fullName"),
        })
    return matches


@router.get("/scoreboard")
async def get_scoreboard(leagues: str = Query(",".join(_DEFAULT_SCOREBOARD_LEAGUES))) -> list[dict]:
    league_list = [l.strip() for l in leagues.split(",") if l.strip()]
    async with httpx.AsyncClient() as client:
        results = await asyncio.gather(*(_fetch_league_scoreboard(client, league) for league in league_list))

    all_matches = [m for group in results for m in group]
    order = {"live": 0, "finished": 1, "scheduled": 2}
    all_matches.sort(key=lambda m: order.get(m["status"], 3))
    return all_matches[:12]


@router.get("/day")
async def get_matchday(
    response: Response,
    date: str | None = Query(default=None, pattern=r"^\d{8}$"),
    limit: int = Query(default=100, ge=1, le=120),
) -> list[dict]:
    """Fixtures completos del día en Colombia para el Matchday Board."""
    if date:
        try:
            day = datetime.strptime(date, "%Y%m%d").date()
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="date must be a valid YYYYMMDD value") from exc
    else:
        day = bogota_today()

    response.headers["Cache-Control"] = "public, s-maxage=20, stale-while-revalidate=40"

    async with httpx.AsyncClient() as client:
        results = await asyncio.gather(
            *(_fetch_league_scoreboard(client, league, day) for league in _MATCHDAY_LEAGUES)
        )

    matches = [match for group in results for match in group]
    matches.sort(key=lambda match: (match.get("date") or "9999-12-31", match["league"], str(match.get("id") or "")))
    return matches[:limit]


@router.get("/standings")
async def get_standings(league: str = Query("col.1")) -> dict:
    if league not in _STANDINGS_TABS:
        raise HTTPException(status_code=422, detail=f"unsupported league: {league!r}")
    async with httpx.AsyncClient() as client:
        try:
            res = await client.get(f"{_ESPN_STANDINGS_BASE}/{league}/standings", timeout=8.0)
            res.raise_for_status()
            data = res.json()
        except Exception as exc:
            raise HTTPException(status_code=502, detail=f"ESPN standings unavailable: {exc}") from exc

    children = data.get("children") or []
    groups = [{"name": group_label(c.get("name") or c.get("abbreviation") or "", league),
               "table": _table_rows(c.get("standings", {}).get("entries", []))} for c in children]
    groups = [g for g in groups if g["table"]]
    fmt = format_for(league)
    return {
        "league": league, "leagueName": LEAGUE_NAMES.get(league, league),
        "table": groups[0]["table"] if groups else [],  # first group: backwards compatible
        "groups": groups,
        "format": {"kind": fmt.kind, "teams": fmt.teams, "summary": fmt.summary, "stages": list(fmt.stages)} if fmt else None,
    }


def _table_rows(entries: list[dict]) -> list[dict]:
    table = []
    for entry in entries:
        stats = {s.get("name"): s.get("displayValue") for s in entry.get("stats", [])}
        team = entry.get("team", {})
        logos = team.get("logos") or []
        # Zona de clasificación/descenso real, tal como ESPN la marca para
        # esta competición y temporada (Champions/Europa/Relegación/etc.) --
        # nunca inferida de un umbral de posición hardcodeado nuestro, que
        # cambiaría de formato entre competiciones y temporadas. Ausente
        # (None) para filas sin nota -- el frontend no dibuja nada ahí.
        note = entry.get("note") or {}
        note_color = note.get("color")
        table.append({
            "rank": stats.get("rank"),
            "team": team.get("displayName"),
            "logo": logos[0]["href"] if logos else None,
            "played": stats.get("gamesPlayed"),
            "won": stats.get("wins"),
            "drawn": stats.get("ties"),
            "lost": stats.get("losses"),
            "points": stats.get("points"),
            "goalDifference": stats.get("pointDifferential"),
            "goalsFor": stats.get("pointsFor"),
            "goalsAgainst": stats.get("pointsAgainst"),
            "noteColor": f"#{note_color.lstrip('#')}" if note_color else None,
            "noteDescription": note.get("description"),
        })
    return table


@router.get("/standings/leagues")
def list_standings_leagues() -> list[dict]:
    return [{"id": l, "name": LEAGUE_NAMES.get(l, l)} for l in _STANDINGS_TABS]
_COMPETITION_DIRECTORY = [
    {"id": "col.1", "name": "Liga BetPlay", "aliases": ["Primera A", "Liga Colombiana"]},
    {"id": "col.cup", "name": "Copa Colombia", "aliases": ["Copa BetPlay"]},
    {"id": "eng.1", "name": "Premier League", "aliases": ["English Premier League"]},
    {"id": "esp.1", "name": "LaLiga", "aliases": ["La Liga", "Spanish LALIGA"]},
    {"id": "ita.1", "name": "Serie A", "aliases": ["Italian Serie A"]},
    {"id": "ger.1", "name": "Bundesliga", "aliases": ["German Bundesliga"]},
    {"id": "fra.1", "name": "Ligue 1", "aliases": ["French Ligue 1"]},
    {"id": "uefa.champions", "name": "Champions League", "aliases": ["UEFA Champions League", "Liga de Campeones"]},
    {"id": "uefa.europa", "name": "Europa League", "aliases": ["UEFA Europa League"]},
    {"id": "uefa.conference", "name": "Conference League", "aliases": ["UEFA Conference League"]},
    {"id": "conmebol.libertadores", "name": "Copa Libertadores", "aliases": ["CONMEBOL Libertadores", "Libertadores"]},
    {"id": "conmebol.sudamericana", "name": "Copa Sudamericana", "aliases": ["CONMEBOL Sudamericana", "Sudamericana"]},
    {"id": "fifa.world", "name": "Mundial", "aliases": ["FIFA World Cup", "Copa Mundial"]},
    {"id": "fifa.worldq.conmebol", "name": "Eliminatorias sudamericanas", "aliases": ["FIFA World Cup Qualifying - CONMEBOL", "Eliminatorias CONMEBOL"]},
    {"id": "conmebol.copaamerica", "name": "Copa América", "aliases": ["Copa America"]},
    {"id": "fifa.clubworld", "name": "Mundial de Clubes", "aliases": ["FIFA Club World Cup"]},
    {"id": "friendly", "name": "Amistoso", "aliases": ["International Friendly", "Club Friendly", "Amistoso internacional", "Amistoso de clubes"]},
]


@router.get("/competitions")
def list_competitions() -> list[dict]:
    """Reference names and aliases for editorial competition-entity checks."""
    return _COMPETITION_DIRECTORY



# ── Team directory: crest + official colours ───────────────────────────────
# Feeds the article visuals (lib/visual-engine/teams.ts): every chart that
# names a club or national team wears its real crest and colours. ESPN's
# own team pages expose them; we only reshape. Cached in-process (crests
# and colours change once a season), so the portal pays one fetch per day.

_TEAM_LEAGUES = [
    # Order = priority on a name clash: Colombian clubs, then the big European
    # leagues and national teams, then the rest ("Barcelona" is the Barça,
    # not Barcelona SC; "Liverpool" is the English one).
    "col.1", "esp.1", "eng.1", "ita.1", "ger.1", "fra.1", "uefa.champions",
    "fifa.world", "fifa.worldq.conmebol", "conmebol.libertadores", "conmebol.sudamericana",
    "arg.1", "bra.1", "mex.1", "usa.1", "por.1", "ned.1",
]
_TEAMS_TTL_SECONDS = 12 * 3600
_teams_cache: dict[str, object] = {"at": 0.0, "rows": []}


def _hex(value: object) -> str | None:
    text = str(value or "").strip().lstrip("#")
    return f"#{text.lower()}" if len(text) == 6 and all(c in "0123456789abcdefABCDEF" for c in text) else None


def team_rows(payload: dict, league: str) -> list[dict]:
    """ESPN /teams payload -> compact directory rows (teams without a crest are skipped)."""
    rows = []
    for league_block in (payload.get("sports") or [{}])[0].get("leagues") or []:
        for item in league_block.get("teams") or []:
            team = item.get("team") or {}
            logos = team.get("logos") or []
            default = next((l.get("href") for l in logos if "dark" not in (l.get("rel") or [])), None)
            dark = next((l.get("href") for l in logos if "dark" in (l.get("rel") or [])), None)
            if not team.get("id") or not (default or dark):
                continue
            rows.append({
                "id": str(team["id"]),
                "name": team.get("displayName") or team.get("name") or "",
                "short": team.get("shortDisplayName") or "",
                "abbr": team.get("abbreviation") or "",
                "location": team.get("location") or "",
                "logo": default or dark,
                "logoDark": dark or default,
                "color": _hex(team.get("color")),
                "alt": _hex(team.get("alternateColor")),
                "league": league,
            })
    return rows


async def _fetch_teams(client: httpx.AsyncClient, league: str) -> list[dict]:
    try:
        res = await client.get(f"{_ESPN_BASE}/{league}/teams", timeout=8.0)
        res.raise_for_status()
        return team_rows(res.json(), league)
    except Exception:
        return []  # one league down never empties the directory


@router.get("/teams")
async def get_teams(response: Response) -> list[dict]:
    now = datetime.now().timestamp()
    rows = _teams_cache["rows"]
    if not rows or now - float(_teams_cache["at"]) > _TEAMS_TTL_SECONDS:
        async with httpx.AsyncClient() as client:
            batches = await asyncio.gather(*(_fetch_teams(client, l) for l in _TEAM_LEAGUES))
        seen: set[str] = set()
        fresh = []
        for batch in batches:
            for row in batch:
                if row["id"] not in seen:
                    seen.add(row["id"])
                    fresh.append(row)
        if fresh:
            _teams_cache.update(at=now, rows=fresh)
            rows = fresh
    response.headers["Cache-Control"] = "public, max-age=3600, stale-while-revalidate=86400"
    return list(rows)  # type: ignore[arg-type]
