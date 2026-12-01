"""How a Spanish sports narrator reads a text aloud.

The TTS engine reads characters literally: "2026/27" becomes "dos mil
veintiséis diagonal veintisiete" and "Raphinha" becomes "Rapina". This module
rewrites the text the way a broadcaster would say it, token by token, so the
subtitles can keep the original spelling:

- numbers in sports formats: seasons (2026/27), scores (3-1), minutes (45+2'),
  money (€120 M), ordinals (1.º), percentages;
- abbreviations and press shorthand (Atl., vs., xG, VAR, PSG);
- a lexicon of names and foreign words respelled for a Spanish voice
  (Raphinha -> Rafiña, Haaland -> Jóland, Premier League -> Prémier Lig);
- transliteration rules for names no lexicon lists yet (Portuguese nh/lh/ão,
  Slavic sz/cz/ć, Nordic ø/å).

`prepare()` returns the spoken text plus, for every displayed word, the words
the voice will say; `align()` maps the engine's word timings back to the
displayed words.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass

# ── Lexicon: displayed form (case-insensitive, accents ignored) -> how to say it ──
# Multi-word keys are matched first. Respellings use Spanish orthography and
# accents to force the stress.
LEXICON: dict[str, str] = {
    # Competitions and English football words
    "premier league": "Prémier Lig", "champions league": "Chámpions Lig", "europa league": "Europa Lig",
    "conference league": "Cónferens Lig", "ligue 1": "Lig Uan", "serie a": "Serie A", "bundesliga": "Búndesliga",
    "liga betplay": "Liga Bet Pléi", "betplay": "Bet Pléi", "mls": "eme ele ese", "fa cup": "efe a cap",
    "carabao cup": "Carabao Cap", "nations league": "Néishons Lig", "club world cup": "Mundial de Clubes",
    "the best": "de Best", "golden boy": "Gólden Boi", "hat-trick": "jat trik", "hat trick": "jat trik",
    "fair play": "fer pléi", "playoffs": "pleióf", "playoff": "pleióf", "play-off": "pleióf", "play-offs": "pleióf",
    "clean sheet": "valla invicta", "var": "VAR", "xg": "goles esperados", "xa": "asistencias esperadas",
    "vs": "contra", "vs.": "contra", "fc": "efe ce", "cf": "ce efe",
    # Clubs and cities
    "psg": "pe ese yé", "paris saint-germain": "París Sen Yermén", "manchester city": "Mánchester Síti",
    "man city": "Man Síti", "manchester united": "Mánchester Iunáited", "man united": "Man Iunáited",
    "tottenham": "Tótenam", "chelsea": "Chélsi", "newcastle": "Niucásel", "aston villa": "Áston Vila",
    "brighton": "Bráiton", "west ham": "Uest Jam", "wolverhampton": "Uúlverjampton", "wolves": "Uúlvs",
    "nottingham forest": "Nótingam Fórest", "crystal palace": "Cristal Pálas", "everton": "Éverton",
    "southampton": "Sauthámpton", "ipswich": "Ípsuich", "leicester": "Léster", "bournemouth": "Bórnmut",
    "fulham": "Fúlam", "brentford": "Bréntford", "liverpool": "Líverpul", "arsenal": "Ársenal",
    "bayern": "Báiern", "leipzig": "Láipsig", "leverkusen": "Léverkusen", "dortmund": "Dórtmund",
    "juventus": "Yuventus", "athletic": "Átletic", "atl.": "Atlético", "ind.": "Independiente", "dep.": "Deportivo",
    "river plate": "River Pléit", "boca juniors": "Boca Yúniors", "argentinos juniors": "Argentinos Yúniors",
    "junior": "Yúnior", "independiente santa fe": "Independiente Santa Fe", "millos": "Millos",
    "ajax": "Áyax", "feyenoord": "Féyenord", "psv": "pe ese uve", "benfica": "Benfica", "porto": "Porto",
    "são paulo": "San Pablo", "sao paulo": "San Pablo", "grêmio": "Grémio", "flamengo": "Flaméngo",
    "fluminense": "Fluminénse", "palmeiras": "Palméiras", "corinthians": "Corintians",
    # Players and coaches (respelled for a Spanish voice)
    "raphinha": "Rafiña", "vinícius": "Viníssius", "vinicius": "Viníssius", "vini jr": "Vini Yúnior",
    "rodrygo": "Rodrigo", "militão": "Militáun", "neymar": "Néimar", "endrick": "Éndrik",
    "mbappé": "Mbapé", "mbappe": "Mbapé", "kylian": "Kílian", "tchouaméni": "Chuaméni", "camavinga": "Camavínga",
    "haaland": "Jóland", "erling": "Érling", "ødegaard": "Ódegor", "odegaard": "Ódegor", "højlund": "Jóilund",
    "bellingham": "Bélingam", "jude": "Yud", "kane": "Kéin", "saka": "Sáka", "rice": "Ráis", "foden": "Fóden",
    "palmer": "Pálmer", "rashford": "Rráshford", "salah": "Salá", "van dijk": "Van Dáik", "de bruyne": "De Bráine",
    "lewandowski": "Levandovski", "szczęsny": "Shésni", "szczesny": "Shésni", "ter stegen": "Ter Shtéguen",
    "courtois": "Curtuá", "griezmann": "Grísman", "modrić": "Módrich", "modric": "Módrich", "kroos": "Krós",
    "rüdiger": "Rúdiguer", "rudiger": "Rúdiguer", "gündoğan": "Gúndogan", "gundogan": "Gúndogan",
    "kvaratskhelia": "Kvaratsjélia", "osimhen": "Osímen", "lukaku": "Lukáku", "musiala": "Musiála",
    "wirtz": "Virtz", "kimmich": "Kímij", "neuer": "Nóier", "müller": "Míuler", "xhaka": "Yáka",
    "guardiola": "Guardiola", "klopp": "Klop", "ancelotti": "Ancelóti", "mourinho": "Mouríño",
    "james rodríguez": "Jámes Rodríguez", "james": "Jámes", "falcao": "Falcáo", "cuadrado": "Cuadrado",
    "davinson": "Dávinson", "yerry": "Yéri", "mina": "Mina", "jhon": "Yon", "jhonatan": "Yónatan",
    "jhon arias": "Yon Arias", "jhon durán": "Yon Durán", "jhon córdoba": "Yon Córdoba",
    "yaser": "Yáser", "kevin": "Kévin", "jefferson": "Yéferson", "johan": "Yójan", "jorman": "Yórman",
    "harold": "Járold", "wilmar": "Uílmar", "william": "Uíliam", "willer": "Uíler", "jackson": "Yákson",
    "brayan": "Bráyan", "jhojan": "Yójan", "yeferson": "Yéferson", "dayro": "Dáiro", "teo": "Teo",
}

_WORD = re.compile(r"\S+")
_PUNCT = re.compile(r"^([«\"'“(¿¡]*)(.*?)([»\"'”).,;:!?…]*)$")


def fold(text: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFKD", text) if not unicodedata.combining(c)).lower()


_FOLDED = {fold(k): v for k, v in LEXICON.items()}
_MAX_KEY_WORDS = max(len(k.split()) for k in _FOLDED)

# ── Numbers in sports formats (applied per token) ──────────────────────────────

_ORDINALS = {"1": "primero", "2": "segundo", "3": "tercero", "4": "cuarto", "5": "quinto", "6": "sexto",
             "7": "séptimo", "8": "octavo", "9": "noveno", "10": "décimo"}


def _full_year(first: str, second: str) -> str:
    if len(second) == 4:
        return second
    century = first[:2] if len(first) == 4 else "20"
    return f"{century}{second.zfill(2)}"


def _number_token(core: str) -> str | None:
    """Spoken form of a sports-formatted number token, or None if it isn't one."""
    # Season: 2026/27, 2026-27, 2026/2027, 26/27
    m = re.fullmatch(r"((?:19|20)?\d{2})\s*[/\-–]\s*(\d{2}|(?:19|20)\d{2})", core)
    if m and (len(m.group(1)) == 4 or len(m.group(2)) == 4 or int(m.group(2)) == (int(m.group(1)[-2:]) + 1) % 100):
        first = m.group(1) if len(m.group(1)) == 4 else f"20{m.group(1)}"
        return f"{first} {_full_year(first, m.group(2))}"
    # Score: 3-1, 2–2, 1:0 (one or two digits each side)
    m = re.fullmatch(r"(\d{1,2})\s*[-–:]\s*(\d{1,2})", core)
    if m:
        return f"{m.group(1)} a {m.group(2)}"
    # Minute: 45+2', 90', 67’
    m = re.fullmatch(r"(\d{1,3})(?:\+(\d{1,2}))?['’′]", core)
    if m:
        return f"minuto {m.group(1)}" + (f" más {m.group(2)}" if m.group(2) else "")
    # Ordinal: 1.º, 2º, 3.ª
    m = re.fullmatch(r"(\d{1,2})\.?[ºª°]", core)
    if m and m.group(1) in _ORDINALS:
        word = _ORDINALS[m.group(1)]
        return word[:-1] + "a" if core.endswith("ª") else word
    # Money: €120M, 120M€, US$5M, $3,5 M
    m = re.fullmatch(r"(US\$|\$|€)?(\d+(?:[.,]\d+)?)\s*(M|MM|mill\.?|K)?(€|\$)?", core, re.IGNORECASE)
    if m and (m.group(1) or m.group(4)) and (m.group(3) or m.group(1) or m.group(4)):
        cur = "euros" if "€" in (m.group(1) or "") + (m.group(4) or "") else "dólares"
        scale = (m.group(3) or "").upper()
        amount = m.group(2).replace(".", ",") if "," not in m.group(2) and re.fullmatch(r"\d+\.\d{1,2}", m.group(2)) else m.group(2)
        unit = " millones de" if scale.startswith("M") else " mil" if scale == "K" else ""
        return f"{amount}{unit} {cur}"
    return None


# ── Transliteration for names nobody listed yet ────────────────────────────────

_RULES: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"ph"), "f"),
    (re.compile(r"nh(?=[aeiouáéíóú])"), "ñ"),
    (re.compile(r"lh(?=[aeiouáéíóú])"), "ll"),
    (re.compile(r"ão"), "áun"), (re.compile(r"õe"), "óe"), (re.compile(r"ç"), "s"),
    (re.compile(r"sz"), "sh"), (re.compile(r"cz"), "ch"), (re.compile(r"[ćč]"), "ch"), (re.compile(r"š"), "sh"),
    (re.compile(r"ž"), "s"), (re.compile(r"ø"), "o"), (re.compile(r"å"), "o"), (re.compile(r"æ"), "e"),
    (re.compile(r"ß"), "ss"), (re.compile(r"ł"), "u"), (re.compile(r"ğ"), ""), (re.compile(r"ı"), "i"),
    (re.compile(r"w(?=[aeiou])"), "v"),
]
_FOREIGN = re.compile(r"ph|nh[aeiouáéíóú]|lh[aeiouáéíóú]|ão|õe|ç|sz|cz|[ćčšžøåæßłğı]|^w", re.IGNORECASE)


def _transliterate(word: str) -> str:
    """Only capitalised words (names) that show a foreign spelling are touched."""
    if not word[:1].isupper() or not _FOREIGN.search(word):
        return word
    lower = word.lower()
    for pattern, repl in _RULES:
        lower = pattern.sub(repl, lower)
    return lower[:1].upper() + lower[1:]


# ── Prepare & align ────────────────────────────────────────────────────────────


@dataclass
class Token:
    display: str  # as written (subtitles)
    spoken: str   # what the voice says ("" = silent)


def _clean(text: str) -> str:
    t = re.sub(r"\*\*|__|[*_`#>]", "", text)
    t = re.sub(r"https?://\S+", "", t)
    t = re.sub(r"[\U0001F000-\U0001FAFF☀-➿]", "", t)
    return re.sub(r"\s+", " ", t).strip()


def prepare(text: str, extra: dict[str, str] | None = None) -> tuple[str, list[Token]]:
    """Text -> (what the voice reads, displayed tokens with their spoken form)."""
    lexicon = dict(_FOLDED)
    for k, v in (extra or {}).items():
        if k.strip() and v.strip():
            lexicon[fold(k.strip())] = v.strip()
    max_words = max(_MAX_KEY_WORDS, *(len(k.split()) for k in lexicon)) if lexicon else 1
    words = _WORD.findall(_clean(text))
    tokens: list[Token] = []
    i = 0
    while i < len(words):
        # 1) the longest lexicon phrase starting here (punctuation kept outside)
        matched = False
        for n in range(min(max_words, len(words) - i), 0, -1):
            chunk = words[i:i + n]
            lead = _PUNCT.match(chunk[0]).group(1)  # type: ignore[union-attr]
            trail = _PUNCT.match(chunk[-1]).group(3)  # type: ignore[union-attr]
            core = " ".join(chunk)
            core = core[len(lead):len(core) - len(trail)] if trail else core[len(lead):]
            key = fold(core)
            # abbreviations own their dot: "vs." / "Atl." are keys, the dot is not punctuation
            if trail.startswith(".") and f"{key}." in lexicon:
                key, trail = f"{key}.", trail[1:]
            if key in lexicon:
                spoken = f"{lead}{lexicon[key]}{trail}"
                tokens.append(Token(chunk[0], spoken))
                tokens.extend(Token(w, "") for w in chunk[1:])
                i += n
                matched = True
                break
            # "vs." keeps its dot as part of the key
            if n == 1 and fold(chunk[0].strip("«»\"'“”()¿¡,;:!?")) in lexicon:
                tokens.append(Token(chunk[0], lexicon[fold(chunk[0].strip("«»\"'“”()¿¡,;:!?"))]))
                i += 1
                matched = True
                break
        if matched:
            continue
        word = words[i]
        m = _PUNCT.match(word)
        lead, core, trail = (m.group(1), m.group(2), m.group(3)) if m else ("", word, "")
        # 2) sports number formats; "€120 M" / "120 M€" span two words
        spoken_num = None
        if i + 1 < len(words) and re.fullmatch(r"(US\$|\$|€)?\d+(?:[.,]\d+)?", core):
            nxt = _PUNCT.match(words[i + 1])
            if nxt and re.fullmatch(r"(M|MM|mill\.?|K)(€|\$)?", nxt.group(2), re.IGNORECASE):
                spoken_num = _number_token(core + nxt.group(2))
                if spoken_num:
                    tokens.append(Token(word, f"{lead}{spoken_num}"))
                    tokens.append(Token(words[i + 1], nxt.group(3)))
                    i += 2
                    continue
        spoken_num = _number_token(core)
        if spoken_num is None and trail[:1] in ("'", "’") and _number_token(core + trail[0]):
            spoken_num, trail = _number_token(core + trail[0]), trail[1:]  # 45+2' : the quote is the minute mark
        if spoken_num is not None:
            tokens.append(Token(word, f"{lead}{spoken_num}{trail}"))
        else:
            # 3) names nobody listed: transliterate foreign spellings
            tokens.append(Token(word, f"{lead}{_transliterate(core)}{trail}"))
        i += 1
    spoken = " ".join(t.spoken for t in tokens if t.spoken.strip())
    return re.sub(r"\s+([.,;:!?])", r"\1", spoken).strip(), tokens


def _norm(word: str) -> str:
    return re.sub(r"[^\w]", "", fold(word))


def align(boundaries: list[dict], tokens: list[Token]) -> list[dict]:
    """Engine word timings ({t, d, w} over the spoken text) -> timings over the displayed words.

    The engine may merge several spoken words into one boundary ("2026 2027",
    "3 a 1"); a displayed word that the voice says as several words gets the
    span of all of them. Displayed words with no sound (the "League" of
    "Premier League") share the timing of their phrase.
    """
    # every spoken sub-word, tagged with the displayed token it belongs to
    subs: list[tuple[str, int]] = []
    for idx, tok in enumerate(tokens):
        for w in tok.spoken.split():
            n = _norm(w)
            if n:
                subs.append((n, idx))
    spans: dict[int, list[float]] = {}
    p = 0
    for b in boundaries:
        parts = [_norm(x) for x in str(b["w"]).split() if _norm(x)] or [_norm(str(b["w"]))]
        # resync: find where this boundary starts among the next spoken words
        start = p
        for look in range(p, min(len(subs), p + 6)):
            if subs[look][0] == parts[0] or subs[look][0].startswith(parts[0]) or parts[0].startswith(subs[look][0]):
                start = look
                break
        owners = sorted({subs[k][1] for k in range(start, min(len(subs), start + max(1, len(parts))))})
        p = min(len(subs), start + max(1, len(parts)))
        if not owners:
            continue
        t0, t1 = float(b["t"]), float(b["t"]) + float(b["d"])
        step = (t1 - t0) / len(owners)
        for k, owner in enumerate(owners):
            a, z = t0 + k * step, t0 + (k + 1) * step
            span = spans.setdefault(owner, [a, z])
            span[0], span[1] = min(span[0], a), max(span[1], z)
    # silent tokens (multi-word lexicon tails) inherit the previous token's span
    out: list[dict] = []
    last: list[float] | None = None
    for idx, tok in enumerate(tokens):
        span = spans.get(idx)
        if span is None:
            if last is None:
                continue
            span = [last[1], last[1]]
        out.append({"t": round(span[0], 3), "d": round(max(0.0, span[1] - span[0]), 3), "w": tok.display})
        last = span
    return out
