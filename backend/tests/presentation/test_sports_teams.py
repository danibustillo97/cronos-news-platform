from app.presentation.api.sports import team_rows


def test_team_rows_keeps_crest_and_official_colours():
    payload = {"sports": [{"leagues": [{"teams": [
        {"team": {"id": "2919", "displayName": "Millonarios", "shortDisplayName": "Millonarios", "abbreviation": "MIL",
                  "location": "Millonarios", "color": "0033A0", "alternateColor": "ffffff",
                  "logos": [{"href": "https://a.espncdn.com/i/teamlogos/soccer/500/2919.png", "rel": ["full", "default"]},
                            {"href": "https://a.espncdn.com/i/teamlogos/soccer/500-dark/2919.png", "rel": ["full", "dark"]}]}},
        {"team": {"id": "1", "displayName": "Sin escudo", "logos": []}},
        {"team": {"id": "2", "displayName": "Color raro", "color": "zz", "logos": [{"href": "https://x/2.png", "rel": ["full", "default"]}]}},
    ]}]}]}
    rows = team_rows(payload, "col.1")
    assert [r["id"] for r in rows] == ["2919", "2"]
    assert rows[0]["color"] == "#0033a0" and rows[0]["alt"] == "#ffffff"
    assert rows[0]["logoDark"].endswith("500-dark/2919.png")
    assert rows[1]["color"] is None and rows[1]["logoDark"] == "https://x/2.png"
