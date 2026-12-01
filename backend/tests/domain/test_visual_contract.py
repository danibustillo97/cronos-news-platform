"""Contract: every native visual the frontend engine renders passes the backend's
publish validation. The fixture is generated from the real renderer
(frontend src/lib/visual-engine) — when a new visual kind or attribute lands,
regenerate it and this test says whether the portal would accept it."""
import json
from pathlib import Path

from app.domain.artifact.validation import _check_visual_block

FIXTURE = Path(__file__).parent / "fixtures" / "visuals_rendered.json"


def test_every_rendered_visual_is_publishable():
    rendered = json.loads(FIXTURE.read_text(encoding="utf-8"))
    assert len(rendered) >= 25
    problems = {kind: _check_visual_block(html) for kind, html in rendered.items()}
    assert {k: v for k, v in problems.items() if v} == {}


def test_visual_images_must_be_public_https():
    ok = '<figure class="nx-visual nx-ficha"><img class="nx-fc-cut" src="https://cdn.test/a.png" alt="A" loading="lazy" decoding="async"></figure>'
    assert _check_visual_block(ok) is None
    for bad in ("http://cdn.test/a.png", "javascript:alert(1)", "data:image/png;base64,AAAA", "blob:http://x/1"):
        html = ok.replace("https://cdn.test/a.png", bad)
        assert _check_visual_block(html) is not None, bad
