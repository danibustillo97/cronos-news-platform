from app.domain.voice.pronunciation import align, prepare


def spoken(text: str, extra=None) -> str:
    return prepare(text, extra)[0]


def test_seasons_are_read_as_two_full_years():
    assert spoken("La temporada 2026/27 arranca") == "La temporada 2026 2027 arranca"
    assert spoken("temporada 2026-27.") == "temporada 2026 2027."
    assert spoken("2025/2026") == "2025 2026"


def test_scores_minutes_ordinals_and_money():
    assert spoken("Ganó 3-1 en el 45+2'") == "Ganó 3 a 1 en el minuto 45 más 2"
    assert spoken("Es 1.º de la tabla") == "Es primero de la tabla"
    assert spoken("Costó €120 M") == "Costó 120 millones de euros"
    assert spoken("pagó 80M€ por él") == "pagó 80 millones de euros por él"


def test_names_and_foreign_words():
    assert spoken("Raphinha marcó") == "Rafiña marcó"
    assert spoken("Gol de Mbappé y Haaland") == "Gol de Mbapé y Jóland"
    assert spoken("la Premier League") == "la Prémier Lig"
    assert spoken("Barça vs. Madrid") == "Barsa contra Madrid"  # how it is said
    assert spoken("Marquinhos y Coelho") == "Marquiños y Coello"  # rules, not the lexicon


def test_editor_dictionary_wins():
    assert spoken("Kevin Mier ataja", {"Mier": "Míer"}) == "Kévin Míer ataja"


def test_lowercase_words_are_never_transliterated():
    assert spoken("una photo y un show") == "una photo y un show"


def test_align_maps_timings_back_to_the_written_words():
    _, tokens = prepare("Temporada 2026/27 de Raphinha en la Premier League")
    boundaries = [
        {"t": 0.0, "d": 0.5, "w": "Temporada"}, {"t": 0.6, "d": 1.2, "w": "2026 2027"}, {"t": 1.9, "d": 0.1, "w": "de"},
        {"t": 2.1, "d": 0.5, "w": "Rafiña"}, {"t": 2.7, "d": 0.1, "w": "en"}, {"t": 2.8, "d": 0.1, "w": "la"},
        {"t": 3.0, "d": 0.4, "w": "Prémier"}, {"t": 3.5, "d": 0.3, "w": "Lig"},
    ]
    words = align(boundaries, tokens)
    assert [w["w"] for w in words] == ["Temporada", "2026/27", "de", "Raphinha", "en", "la", "Premier", "League"]
    assert words[1]["t"] == 0.6 and words[1]["d"] == 1.2
    assert words[3]["t"] == 2.1
    assert words[6]["t"] == 3.0
