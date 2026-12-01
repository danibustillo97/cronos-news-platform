from __future__ import annotations

# AI narration for reels: neural Spanish voices (Microsoft Edge's online
# text-to-speech, via the `edge-tts` package — free, no API key, nothing runs
# locally). Returns the MP3 plus the timing of every word, so the reel shows
# karaoke subtitles in sync with the voice.
#
# Admin-only (registered with require_admin in main.py): it spends a third
# party's capacity, so the public can't call it. Results are cached in
# memory: re-previewing the same reel costs nothing.

import asyncio
import base64
import hashlib
import re
from collections import OrderedDict

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.domain.voice.pronunciation import align, prepare

router = APIRouter(prefix="/api/reels", tags=["reels"])

# Voices offered in the studio (id -> label). Colombian first: it's the audience.
VOICES: dict[str, str] = {
    # Caribbean accents first: the closest to a Barranquilla sports journalist.
    "es-VE-SebastianNeural": "Sebastián · Caribe (Venezuela)",
    "es-PA-RobertoNeural": "Roberto · Caribe (Panamá)",
    "es-DO-EmilioNeural": "Emilio · Caribe (Rep. Dominicana)",
    "es-PR-VictorNeural": "Víctor · Caribe (Puerto Rico)",
    "es-CO-GonzaloNeural": "Gonzalo · Colombia",
    "es-CO-SalomeNeural": "Salomé · Colombia",
    "es-MX-JorgeNeural": "Jorge · México",
    "es-MX-DaliaNeural": "Dalia · México",
    "es-AR-TomasNeural": "Tomás · Argentina",
    "es-US-AlonsoNeural": "Alonso · Latino",
    "es-US-PalomaNeural": "Paloma · Latino",
    "es-ES-AlvaroNeural": "Álvaro · España",
    "es-ES-XimenaNeural": "Ximena · España",
}
DEFAULT_VOICE = "es-VE-SebastianNeural"  # Caribbean: the closest to a Barranquilla journalist
MAX_CHARS = 700
_CACHE_SIZE = 200
_cache: OrderedDict[str, dict] = OrderedDict()


class VoiceRequest(BaseModel):
    text: str = Field(min_length=1, max_length=MAX_CHARS)
    voice: str = DEFAULT_VOICE
    # A sports journalist on camera: clear and unhurried; the energy comes from the phrasing, not speed.
    rate: int = Field(default=-4, ge=-30, le=40)    # percent
    pitch: int = Field(default=0, ge=-20, le=20)    # Hz
    # The editor's own pronunciations ({"Mier": "Míer"}), on top of the built-in lexicon.
    lexicon: dict[str, str] = Field(default_factory=dict, max_length=300)


def speakable(text: str, lexicon: dict[str, str] | None = None) -> str:
    """What the voice reads (see app.domain.voice.pronunciation)."""
    return prepare(text, lexicon)[0]


def _sign(value: int, unit: str) -> str:
    return f"{'+' if value >= 0 else ''}{value}{unit}"


# ── Delivery: how a broadcaster reads a script ────────────────────────────
#
# The engine reads a whole paragraph in one breath and barely stops at a
# comma. A journalist breathes: a beat at each comma, a real stop at each
# period, a lift on questions, punch on exclamations, and lands the end of
# each sentence a touch slower. So the text is read phrase by phrase, each
# phrase with its own prosody, and the studio joins them with these silences.

PAUSES = {",": 0.24, ";": 0.34, ":": 0.34, "—": 0.3, ".": 0.52, "…": 0.6, "?": 0.55, "!": 0.5}
_ABBREV = re.compile(r"\b(vs|atl|dep|ind|sr|sra|dr|st|fc|cd|cf|no|núm|pág)\.$", re.IGNORECASE)
_BREAK = re.compile(r"(?<=[.,;:!?…])\s+|\s+—\s+")


def phrases(text: str) -> list[tuple[str, float]]:
    """Text -> [(phrase, pause after it in seconds)]. Decimals ("1,5"), scores and abbreviations ("vs.") never split."""
    parts = [p.strip() for p in _BREAK.split(text.strip()) if p and p.strip()]
    out: list[list] = []
    for part in parts:
        # glue onto the previous phrase when that one ended in an abbreviation, or is a lone word
        if out and (_ABBREV.search(out[-1][0]) or len(out[-1][0].split()) < 2):
            out[-1][0] = f"{out[-1][0]} {part}"
        else:
            out.append([part, 0.0])
    result: list[tuple[str, float]] = []
    for i, (phrase, _) in enumerate(out):
        last = phrase.rstrip()[-1:]
        pause = PAUSES.get(last, 0.18) if i < len(out) - 1 else 0.0
        result.append((phrase, pause))
    return result


def prosody(phrase: str, index: int, count: int, rate: int, pitch: int) -> tuple[int, int]:
    """Rate/pitch of one phrase: hook lifted, questions rise, exclamations punch, sentence ends land."""
    end = phrase.rstrip()[-1:]
    r, p = rate, pitch
    if index == 0:
        r += 4                       # the opening line comes in with energy
        p += 3
    if end == "?":
        p += 6                       # a real question lifts
        r -= 2
    elif end == "!":
        r += 7
        p += 6
    elif end in ".…" or index == count - 1:
        r -= 5                       # land the sentence: slower, lower
        p -= 2
    elif end in ",;:":
        r += 2                       # keep momentum inside the sentence
        p += 1
    if any(ch.isdigit() for ch in phrase):
        r -= 2                       # numbers are the news: say them clearly
    return max(-30, min(40, r)), max(-20, min(20, p))


@router.get("/voices")
def list_voices() -> list[dict]:
    return [{"id": k, "label": v} for k, v in VOICES.items()]


async def _speak(edge_tts, text: str, voice: str, rate: int, pitch: int) -> tuple[bytes, list[dict]]:
    communicate = edge_tts.Communicate(text, voice, rate=_sign(rate, "%"), pitch=_sign(pitch, "Hz"), boundary="WordBoundary")
    audio = bytearray()
    words: list[dict] = []
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            audio += chunk["data"]
        elif chunk["type"] == "WordBoundary":
            # offsets come in 100-ns ticks
            words.append({"t": round(chunk["offset"] / 1e7, 3), "d": round(chunk["duration"] / 1e7, 3), "w": chunk["text"]})
    return bytes(audio), words


@router.post("/voice")
async def synthesize(req: VoiceRequest) -> dict:
    """The narration as phrases: [{audio, words, duration, pause}] — the studio joins them with the pauses."""
    if req.voice not in VOICES:
        raise HTTPException(status_code=422, detail=f"Voz no disponible: {req.voice}")
    lexicon = {k[:60]: v[:80] for k, v in req.lexicon.items()}
    spoken_all, _ = prepare(req.text, lexicon)
    if not spoken_all:
        raise HTTPException(status_code=422, detail="No hay texto para narrar")
    key = hashlib.sha256(f"v2|{req.voice}|{req.rate}|{req.pitch}|{req.text}|{sorted(lexicon.items())}".encode()).hexdigest()
    if key in _cache:
        _cache.move_to_end(key)
        return _cache[key]

    try:
        import edge_tts  # imported here: the rest of the API never needs it
    except ImportError as exc:  # pragma: no cover - deployment problem, not a request problem
        raise HTTPException(status_code=503, detail="Falta el paquete edge-tts en el backend") from exc

    plan = []
    for phrase, pause in phrases(req.text):
        text, tokens = prepare(phrase, lexicon)
        if text:
            plan.append((text, tokens, pause))
    if not plan:
        raise HTTPException(status_code=422, detail="No hay texto para narrar")

    gate = asyncio.Semaphore(4)

    async def one(i: int, text: str) -> tuple[bytes, list[dict]]:
        r, p = prosody(text, i, len(plan), req.rate, req.pitch)
        async with gate:
            return await _speak(edge_tts, text, req.voice, r, p)

    try:
        spoken = await asyncio.gather(*(one(i, text) for i, (text, _, _) in enumerate(plan)))
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"El servicio de voz no respondió: {exc}") from exc

    segments = []
    for (text, tokens, pause), (audio, words) in zip(plan, spoken):
        if not audio:
            raise HTTPException(status_code=502, detail="El servicio de voz devolvió audio vacío")
        end = (words[-1]["t"] + words[-1]["d"]) if words else 0.0
        # Timings over the written words (subtitles keep "Raphinha", the voice said "Rafiña").
        shown = align(words, tokens) or words
        segments.append({"audio": base64.b64encode(audio).decode(), "words": shown, "duration": round(end, 3), "pause": pause})
    result = {"mime": "audio/mpeg", "segments": segments, "text": spoken_all}
    _cache[key] = result
    if len(_cache) > _CACHE_SIZE:
        _cache.popitem(last=False)
    return result
