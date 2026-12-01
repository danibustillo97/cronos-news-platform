from app.presentation.api.voice import speakable, VOICES, DEFAULT_VOICE


def test_speakable_reads_scores_and_drops_markup():
    assert speakable("**Millonarios** 2-1 Nacional 🔥 #FPC https://x.co") == "Millonarios 2 a 1 Nacional FPC"
    assert speakable("Temporada 2026/27 de Raphinha") == "Temporada 2026 2027 de Rafiña"


def test_default_voice_is_colombian():
    assert DEFAULT_VOICE in VOICES and DEFAULT_VOICE.split("-")[1] in {"CO", "VE", "PA", "DO", "PR"}  # Colombian or Caribbean


def test_phrases_breathe_at_punctuation_without_breaking_numbers():
    from app.presentation.api.voice import phrases
    out = phrases("Junior ganó 2-1, con 1,5 goles por partido. ¿Llega a la final? Barcelona vs. Madrid, otra vez.")
    assert [p for p, _ in out] == ["Junior ganó 2-1,", "con 1,5 goles por partido.", "¿Llega a la final?", "Barcelona vs. Madrid,", "otra vez."]
    assert [w for _, w in out] == [0.24, 0.52, 0.55, 0.24, 0.0]


def test_prosody_lifts_questions_and_lands_sentences():
    from app.presentation.api.voice import prosody
    assert prosody("¿Llega a la final?", 1, 3, -4, 0)[1] > 0
    assert prosody("otra vez.", 2, 3, -4, 0)[0] < -4


def test_wiki_photo_takes_the_best_ranked_page_with_a_free_image():
    from app.presentation.api.players import parse_wiki_photo
    payload = {"query": {"pages": {
        "2": {"index": 2, "title": "Otro", "thumbnail": {"source": "https://upload.wikimedia.org/b.jpg"}},
        "1": {"index": 1, "title": "Luis Díaz (futbolista)", "thumbnail": {"source": "https://upload.wikimedia.org/a.jpg"}},
    }}}
    assert parse_wiki_photo(payload)["image"].endswith("a.jpg")
    assert parse_wiki_photo({"query": {"pages": {"1": {"index": 1, "title": "Sin foto"}}}}) is None


def test_player_photo_only_from_a_page_about_that_player():
    from app.presentation.api.players import parse_wiki_photo, same_person
    assert same_person("Duván Vergara", "Duván Vergara")
    assert same_person("Luis Díaz", "Luis Díaz (footballer, born 1997)")
    assert not same_person("Juan Pérez Gómez", "Gabriel Gómez (footballer, born 1984)")
    assert not same_person("Duván Vergara", "Duván Zapata")
    payload = {"query": {"pages": {"1": {"index": 1, "title": "Gabriel Gómez (footballer, born 1984)", "thumbnail": {"source": "https://x/g.jpg"}}}}}
    assert parse_wiki_photo(payload, "Juan Pérez Gómez") is None
