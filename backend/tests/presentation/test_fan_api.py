import re
from datetime import date

import pytest
from fastapi.testclient import TestClient

from app.container import get_container
from app.presentation.api.fan import POLICY_VERSION, add_business_days
from app.presentation.auth import AuthenticatedUser, get_authenticated_user
from app.presentation.main import app


class Result:
    def __init__(self, data): self.data = data


class Query:
    def __init__(self, db, table):
        self.db, self.table, self.op, self.payload, self.filters, self._limit = db, table, "select", None, [], None

    def select(self, *_a, **_k): return self
    def order(self, *_a, **_k): return self
    def limit(self, n): self._limit = n; return self
    def insert(self, payload): self.op, self.payload = "insert", payload; return self
    def update(self, payload): self.op, self.payload = "update", payload; return self
    def eq(self, k, v): self.filters.append(lambda r: r.get(k) == v); return self
    def gte(self, k, v): self.filters.append(lambda r: str(r.get(k)) >= v); return self

    def execute(self):
        if self.db.missing:
            raise Exception(f'{{"code":"42P01","message":"relation public.{self.table} does not exist"}}')
        rows = self.db.tables[self.table]
        match = [r for r in rows if all(f(r) for f in self.filters)]
        if self.op == "insert":
            self.db.seq += 1
            row = {"id": f"id{self.db.seq}", "created_at": f"2026-11-30T10:00:{self.db.seq:02d}+00:00", **self.payload}
            rows.append(row)
            return Result([row])
        if self.op == "update":
            for r in match: r.update(self.payload)
            return Result(match)
        match = sorted(match, key=lambda r: r.get("created_at", ""), reverse=True)
        return Result(match[: self._limit] if self._limit else match)


class Rpc:
    """Mirrors public.create_fan_profile (one transaction: profile + consent)."""
    def __init__(self, db, params): self.db, self.p = db, params

    def execute(self):
        if self.db.missing:
            raise Exception('{"code":"PGRST202","message":"Could not find the function public.create_fan_profile"}')
        p, profiles = self.p, self.db.tables["fan_profiles"]
        if any(r["user_id"] == p["p_user"] for r in profiles):
            return Result("exists")
        if any(r["username"] == p["p_username"] for r in profiles):
            return Result("username_taken")
        self.db.seq += 1
        code = f"NX-{self.db.seq:06d}"
        profiles.append({"user_id": p["p_user"], "fan_code": code, "username": p["p_username"], "display_name": p["p_display_name"] or None,
                         "avatar": p["p_avatar"], "favorite_team": p["p_team"] or None, "status": "active", "created_at": "2026-11-30T10:00:00+00:00"})
        self.db.tables["data_consents"].append({"id": f"c{self.db.seq}", "user_id": p["p_user"], "policy_version": p["p_policy_version"],
                                                 "purposes": p["p_purposes"], "age_confirmed": p["p_age_confirmed"], "ip_hash": p["p_ip_hash"],
                                                 "created_at": f"2026-11-30T09:00:{self.db.seq:02d}+00:00"})
        return Result(code)


class AdminAuth:
    def __init__(self, db): self.db = db
    def delete_user(self, user_id):
        self.db.deleted.append(user_id)
        # auth.users cascade
        for t in ("fan_profiles", "data_consents"):
            self.db.tables[t] = [r for r in self.db.tables[t] if r.get("user_id") != user_id]


class Auth:
    def __init__(self, db): self.admin = AdminAuth(db)


class FakeClient:
    def __init__(self):
        self.tables = {"fan_profiles": [], "data_consents": [], "data_requests": []}
        self.seq = 0
        self.missing = False
        self.deleted = []
        self.auth = Auth(self)

    def table(self, name): return Query(self, name)
    def rpc(self, _name, params): return Rpc(self, params)


class Repo:
    def __init__(self, client): self._client = client


class FakeContainer:
    def __init__(self, client): self.news_repo = Repo(client)


READER = AuthenticatedUser(id="u-1", email="hincha@example.com", role=None)


@pytest.fixture()
def db():
    client = FakeClient()
    app.dependency_overrides[get_container] = lambda: FakeContainer(client)
    app.dependency_overrides[get_authenticated_user] = lambda: READER
    yield client
    app.dependency_overrides.clear()


def signup(**over):
    body = {"username": "Hincha_Azul", "displayName": "Hincha Azul", "avatar": "azul", "favoriteTeam": "Millonarios",
            "policyVersion": POLICY_VERSION, "acceptPolicy": True, "ageConfirmed": True, "communications": False, "sponsors": True}
    return {**body, **over}


def test_requires_a_reader_session():
    app.dependency_overrides.clear()
    assert TestClient(app).get("/api/fan/me").status_code == 401


def test_before_onboarding_there_is_no_profile(db):
    body = TestClient(app).get("/api/fan/me").json()
    assert body == {"profile": None, "consent": None, "email": "hincha@example.com", "policyVersion": POLICY_VERSION}


def test_creating_a_fan_id_needs_authorization_age_and_the_current_policy(db):
    c = TestClient(app)
    assert c.post("/api/fan/me", json=signup(acceptPolicy=False)).status_code == 422
    assert "18" in c.post("/api/fan/me", json=signup(ageConfirmed=False)).json()["detail"]
    assert c.post("/api/fan/me", json=signup(policyVersion="2020-01-01")).status_code == 409
    assert c.post("/api/fan/me", json=signup(username="admin")).status_code == 422
    assert c.post("/api/fan/me", json=signup(username="nexus_oficial")).status_code == 422
    assert c.post("/api/fan/me", json=signup(username="a b")).status_code == 422
    assert c.post("/api/fan/me", json=signup(avatar="dorado")).status_code == 422
    assert c.post("/api/fan/me", json=signup(favoriteTeam="mira https://spam.example")).status_code == 422
    assert db.tables["fan_profiles"] == [] and db.tables["data_consents"] == []


def test_profile_and_consent_are_created_together(db):
    c = TestClient(app)
    r = c.post("/api/fan/me", json=signup())
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["profile"]["username"] == "hincha_azul"  # normalised
    assert body["profile"]["favoriteTeam"] == "Millonarios"
    assert re.fullmatch(r"NX-\w{6}", body["profile"]["fanCode"])
    assert body["consent"]["purposes"] == ["cuenta", "fidelizacion", "patrocinadores"]
    assert body["consent"]["sponsors"] is True and body["consent"]["communications"] is False
    assert body["consent"]["current"] is True
    consent = db.tables["data_consents"][0]
    assert consent["age_confirmed"] is True and len(consent["ip_hash"]) == 64  # never the raw IP
    assert c.post("/api/fan/me", json=signup()).status_code == 409


def test_username_must_be_unique(db):
    TestClient(app).post("/api/fan/me", json=signup())
    other = AuthenticatedUser(id="u-2", email="otro@example.com", role=None)
    app.dependency_overrides[get_authenticated_user] = lambda: other
    r = TestClient(app).post("/api/fan/me", json=signup())
    assert r.status_code == 409 and "usuario" in r.json()["detail"]


def test_profile_edit_only_touches_allowed_fields(db):
    c = TestClient(app)
    assert c.patch("/api/fan/me", json={"avatar": "rojo"}).status_code == 404  # no profile yet
    c.post("/api/fan/me", json=signup())
    r = c.patch("/api/fan/me", json={"avatar": "rojo", "favoriteTeam": "", "username": "otro"})
    assert r.status_code == 200
    assert r.json()["profile"]["avatar"] == "rojo"
    assert r.json()["profile"]["favoriteTeam"] is None
    assert r.json()["profile"]["username"] == "hincha_azul"  # username is not editable here


def test_changing_optional_purposes_appends_proof_instead_of_overwriting(db):
    c = TestClient(app)
    c.post("/api/fan/me", json=signup())
    r = c.put("/api/fan/me/consent", json={"communications": True, "sponsors": False})
    assert r.json()["consent"]["purposes"] == ["cuenta", "fidelizacion", "comunicaciones"]
    assert len(db.tables["data_consents"]) == 2  # history kept
    assert c.get("/api/fan/me").json()["consent"]["communications"] is True


def test_export_gives_every_datum_without_internal_ids(db):
    c = TestClient(app)
    c.post("/api/fan/me", json=signup())
    body = c.get("/api/fan/me/export").json()
    assert body["account"] == {"id": "u-1", "email": "hincha@example.com"}
    assert "user_id" not in body["profile"]
    assert body["consents"][0]["purposes"] == ["cuenta", "fidelizacion", "patrocinadores"]


def test_account_deletion_needs_explicit_confirmation_and_cascades(db):
    c = TestClient(app)
    c.post("/api/fan/me", json=signup())
    assert c.request("DELETE", "/api/fan/me", json={"confirm": "si"}).status_code == 422
    assert db.deleted == []
    assert c.request("DELETE", "/api/fan/me", json={"confirm": "ELIMINAR"}).json() == {"deleted": True}
    assert db.deleted == ["u-1"] and db.tables["fan_profiles"] == [] and db.tables["data_consents"] == []


def test_habeas_data_requests_get_their_legal_due_date_and_are_rate_limited(db):
    app.dependency_overrides.pop(get_authenticated_user)  # public form
    c = TestClient(app)
    r = c.post("/api/fan/data-requests", json={"email": " Titular@Example.com ", "kind": "consulta", "message": "Quiero saber qué datos tienen míos."})
    assert r.status_code == 201
    stored = db.tables["data_requests"][0]
    assert stored["email"] == "titular@example.com"
    assert r.json()["dueAt"] == stored["due_at"]
    assert c.post("/api/fan/data-requests", json={"email": "x@y.co", "kind": "otro", "message": "Mensaje suficiente."}).status_code == 422
    for _ in range(2):
        c.post("/api/fan/data-requests", json={"email": "titular@example.com", "kind": "reclamo", "message": "Reclamo de prueba largo."})
    assert c.post("/api/fan/data-requests", json={"email": "titular@example.com", "kind": "reclamo", "message": "Uno más de la cuenta."}).status_code == 429


def test_business_days_never_exceed_the_legal_term():
    assert add_business_days(date(2026, 11, 30), 10) == date(2026, 12, 14)  # Monday + 10 weekdays
    assert add_business_days(date(2026, 12, 4), 1) == date(2026, 12, 7)    # Friday -> Monday
    assert add_business_days(date(2026, 11, 30), 15) == date(2026, 12, 21)


def test_admin_resolves_requests_only_with_a_written_answer(db):
    db.tables["data_requests"].append({"id": "r1", "email": "a@b.co", "kind": "consulta", "status": "recibida", "created_at": "2026-11-30"})
    from app.presentation.auth import require_admin  # noqa: F401  (router mounted with it in main.py)
    c = TestClient(app)
    admin = AuthenticatedUser(id="admin", email="admin@example.com", role="admin")
    app.dependency_overrides[get_authenticated_user] = lambda: admin
    assert c.patch("/api/admin/data-requests/r1", json={"status": "resuelta"}).status_code == 422
    r = c.patch("/api/admin/data-requests/r1", json={"status": "resuelta", "response": "Te enviamos tus datos por correo."})
    assert r.status_code == 200 and r.json()["request"]["resolved_at"]
    assert c.get("/api/admin/data-requests").json()["requests"][0]["status"] == "resuelta"


def test_admin_routes_reject_readers(db):
    assert TestClient(app).get("/api/admin/data-requests").status_code == 403


def test_missing_migration_is_reported_clearly(db):
    db.missing = True
    r = TestClient(app).get("/api/fan/me")
    assert r.status_code == 503 and "20261130b_fan_id.sql" in r.json()["detail"]
