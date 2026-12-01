"""NEXUS FAN ID: the reader's identity, and the personal-data rights that come with it
(Ley 1581 de 2012 / Decreto 1377 de 2013).

Reader (Supabase session required):
  GET    /api/fan/me              profile + current consent ({profile: null} before onboarding)
  POST   /api/fan/me              create profile + first consent (atomic RPC)
  PATCH  /api/fan/me              display name, avatar, favourite team
  PUT    /api/fan/me/consent      change the OPTIONAL purposes (new consent row; history kept)
  GET    /api/fan/me/export       every personal datum we hold about the reader (derecho de acceso)
  DELETE /api/fan/me              delete the account and its data (derecho de supresión)

Public:
  POST   /api/fan/data-requests   habeas data request (consulta, reclamo, supresión…) with its legal due date

Admin (mounted with require_admin):
  GET    /api/admin/data-requests
  PATCH  /api/admin/data-requests/{id}

Everything is written server-side with the service role after validating the
session; the browser never touches these tables. Nothing here moves points.
"""
from __future__ import annotations

import hashlib
import os
import re
from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import Field

from app.container import Container, get_container
from app.presentation.auth import AuthenticatedUser, get_authenticated_user
from app.presentation.schemas import CamelModel

router = APIRouter(prefix="/api/fan", tags=["fan"])
admin_router = APIRouter(prefix="/api/admin/data-requests", tags=["fan-admin"])

# Bump together with frontend/src/lib/dataPolicy.ts when the policy text changes:
# readers on an older version are asked to accept the new one.
POLICY_VERSION = "2026-11-30"
REQUIRED_PURPOSES = ("cuenta", "fidelizacion")
OPTIONAL_PURPOSES = ("comunicaciones", "patrocinadores")
AVATARS = ("amarillo", "negro", "blanco", "azul", "rojo", "verde", "naranja", "morado")
RESERVED = {"admin", "administrador", "nexus", "nexusnews", "soporte", "support", "moderador", "editor", "root", "sistema"}
USERNAME = re.compile(r"^[a-z0-9_]{3,20}$")
REQUEST_KINDS = ("consulta", "reclamo", "supresion", "revocatoria", "actualizacion")
REQUEST_STATUSES = ("recibida", "en_tramite", "resuelta")
# Ley 1581: consultas within 10 business days (art. 14), reclamos within 15 (art. 15).
DUE_BUSINESS_DAYS = {"consulta": 10, "reclamo": 15, "supresion": 15, "revocatoria": 15, "actualizacion": 15}
REQUESTS_PER_EMAIL_PER_DAY = 3


class ProfileIn(CamelModel):
    username: str = Field(min_length=3, max_length=20)
    display_name: str | None = Field(default=None, max_length=40)
    avatar: str = "amarillo"
    favorite_team: str | None = Field(default=None, max_length=60)
    policy_version: str
    accept_policy: bool
    age_confirmed: bool
    communications: bool = False
    sponsors: bool = False


class ProfilePatch(CamelModel):
    display_name: str | None = Field(default=None, max_length=40)
    avatar: str | None = None
    favorite_team: str | None = Field(default=None, max_length=60)


class ConsentIn(CamelModel):
    communications: bool
    sponsors: bool


class DeleteIn(CamelModel):
    confirm: str


class DataRequestIn(CamelModel):
    email: str = Field(min_length=5, max_length=254)
    kind: str
    message: str = Field(min_length=10, max_length=2000)


class DataRequestPatch(CamelModel):
    status: str
    response: str | None = Field(default=None, max_length=4000)


def _client(container: Container):
    return container.news_repo._client


def _run(fn):
    try:
        return fn()
    except HTTPException:
        raise
    except Exception as exc:
        text = str(exc)
        if any(t in text for t in ("fan_profiles", "data_consents", "data_requests", "create_fan_profile")) and any(
            c in text for c in ("does not exist", "PGRST205", "PGRST202", "42P01", "42883")
        ):
            raise HTTPException(status_code=503, detail="FAN ID aún no está activo: falta ejecutar migrations/20261130b_fan_id.sql en Supabase.") from exc
        raise


def _salt() -> str:
    return os.getenv("POLL_SALT") or os.getenv("SUPABASE_URL") or "nexus"


def _ip_hash(request: Request) -> str | None:
    forwarded = request.headers.get("x-forwarded-for", "")
    ip = forwarded.split(",")[0].strip() or (request.client.host if request.client else "")
    return hashlib.sha256(f"{_salt()}|ip|{ip}".encode()).hexdigest() if ip else None


def add_business_days(start: date, days: int) -> date:
    """Weekdays only. Colombian holidays are not skipped, so the date is never LATER than the legal one."""
    current = start
    added = 0
    while added < days:
        current += timedelta(days=1)
        if current.weekday() < 5:
            added += 1
    return current


def clean_username(value: str) -> str:
    username = value.strip().lower()
    if not USERNAME.fullmatch(username):
        raise HTTPException(status_code=422, detail="El usuario debe tener de 3 a 20 caracteres: letras minúsculas, números o guion bajo.")
    if username in RESERVED or username.startswith("nexus"):
        raise HTTPException(status_code=422, detail="Ese nombre de usuario está reservado.")
    return username


def _optional_text(value: str | None, low: int, high: int, what: str) -> str | None:
    if value is None:
        return None
    text = re.sub(r"\s+", " ", value).strip()
    if not text:
        return None
    if not low <= len(text) <= high:
        raise HTTPException(status_code=422, detail=f"{what}: entre {low} y {high} caracteres.")
    if re.search(r"https?://|www\.", text, re.I):
        raise HTTPException(status_code=422, detail=f"{what}: no se permiten enlaces.")
    return text


def _check_avatar(avatar: str) -> str:
    if avatar not in AVATARS:
        raise HTTPException(status_code=422, detail="Avatar no válido.")
    return avatar


def _purposes(communications: bool, sponsors: bool) -> list[str]:
    return [*REQUIRED_PURPOSES, *(["comunicaciones"] if communications else []), *(["patrocinadores"] if sponsors else [])]


def _profile_out(row: dict) -> dict:
    return {
        "fanCode": row["fan_code"],
        "username": row["username"],
        "displayName": row.get("display_name"),
        "avatar": row.get("avatar") or "amarillo",
        "favoriteTeam": row.get("favorite_team"),
        "status": row.get("status") or "active",
        "memberSince": row.get("created_at"),
    }


def _consent_out(row: dict | None) -> dict | None:
    if not row:
        return None
    purposes = row.get("purposes") or []
    return {
        "policyVersion": row["policy_version"],
        "purposes": purposes,
        "communications": "comunicaciones" in purposes,
        "sponsors": "patrocinadores" in purposes,
        "acceptedAt": row.get("created_at"),
        "current": row["policy_version"] == POLICY_VERSION,
    }


def _latest_consent(client, user_id: str) -> dict | None:
    rows = client.table("data_consents").select("*").eq("user_id", user_id).order("created_at", desc=True).limit(1).execute().data
    return rows[0] if rows else None


def _profile(client, user_id: str) -> dict | None:
    rows = client.table("fan_profiles").select("*").eq("user_id", user_id).limit(1).execute().data
    return rows[0] if rows else None


@router.get("/me")
def get_me(user: AuthenticatedUser = Depends(get_authenticated_user), container: Container = Depends(get_container)):
    def go():
        client = _client(container)
        row = _profile(client, user.id)
        if not row:
            return {"profile": None, "consent": None, "email": user.email, "policyVersion": POLICY_VERSION}
        return {"profile": _profile_out(row), "consent": _consent_out(_latest_consent(client, user.id)), "email": user.email, "policyVersion": POLICY_VERSION}
    return _run(go)


@router.post("/me", status_code=201)
def create_me(body: ProfileIn, request: Request, user: AuthenticatedUser = Depends(get_authenticated_user), container: Container = Depends(get_container)):
    if not body.accept_policy:
        raise HTTPException(status_code=422, detail="Para crear tu FAN ID debes autorizar el tratamiento de tus datos.")
    if not body.age_confirmed:
        raise HTTPException(status_code=422, detail="NEXUS FAN ID es solo para mayores de 18 años.")
    if body.policy_version != POLICY_VERSION:
        raise HTTPException(status_code=409, detail="La política de datos cambió: recarga la página y léela de nuevo.")
    username = clean_username(body.username)
    display = _optional_text(body.display_name, 2, 40, "Nombre visible")
    team = _optional_text(body.favorite_team, 2, 60, "Equipo favorito")
    avatar = _check_avatar(body.avatar)

    def go():
        client = _client(container)
        result = client.rpc("create_fan_profile", {
            "p_user": user.id, "p_username": username, "p_display_name": display or "", "p_avatar": avatar,
            "p_team": team or "", "p_policy_version": POLICY_VERSION,
            "p_purposes": _purposes(body.communications, body.sponsors), "p_age_confirmed": True,
            "p_ip_hash": _ip_hash(request), "p_user_agent": (request.headers.get("user-agent") or "")[:200],
        }).execute().data
        if result == "exists":
            raise HTTPException(status_code=409, detail="Ya tienes un FAN ID.")
        if result == "username_taken":
            raise HTTPException(status_code=409, detail="Ese nombre de usuario ya está en uso.")
        row = _profile(client, user.id)
        return {"profile": _profile_out(row) if row else None, "consent": _consent_out(_latest_consent(client, user.id))}
    return _run(go)


@router.patch("/me")
def patch_me(body: ProfilePatch, user: AuthenticatedUser = Depends(get_authenticated_user), container: Container = Depends(get_container)):
    fields = body.model_fields_set
    update: dict = {}
    if "display_name" in fields:
        update["display_name"] = _optional_text(body.display_name, 2, 40, "Nombre visible")
    if "favorite_team" in fields:
        update["favorite_team"] = _optional_text(body.favorite_team, 2, 60, "Equipo favorito")
    if "avatar" in fields and body.avatar is not None:
        update["avatar"] = _check_avatar(body.avatar)
    if not update:
        raise HTTPException(status_code=422, detail="Nada que actualizar.")
    update["updated_at"] = datetime.now(timezone.utc).isoformat()

    def go():
        client = _client(container)
        rows = client.table("fan_profiles").update(update).eq("user_id", user.id).execute().data
        if not rows:
            raise HTTPException(status_code=404, detail="Aún no tienes FAN ID.")
        return {"profile": _profile_out(rows[0])}
    return _run(go)


@router.put("/me/consent")
def put_consent(body: ConsentIn, request: Request, user: AuthenticatedUser = Depends(get_authenticated_user), container: Container = Depends(get_container)):
    """A new row, never an update: the history of what the reader authorized, and when, is the legal proof."""
    def go():
        client = _client(container)
        if not _profile(client, user.id):
            raise HTTPException(status_code=404, detail="Aún no tienes FAN ID.")
        row = client.table("data_consents").insert({
            "user_id": user.id, "policy_version": POLICY_VERSION, "purposes": _purposes(body.communications, body.sponsors),
            "age_confirmed": True, "ip_hash": _ip_hash(request), "user_agent": (request.headers.get("user-agent") or "")[:200],
        }).execute().data
        return {"consent": _consent_out(row[0] if row else _latest_consent(client, user.id))}
    return _run(go)


@router.get("/me/export")
def export_me(user: AuthenticatedUser = Depends(get_authenticated_user), container: Container = Depends(get_container)):
    def go():
        client = _client(container)
        profile = _profile(client, user.id)
        consents = client.table("data_consents").select("policy_version,purposes,age_confirmed,created_at").eq("user_id", user.id).order("created_at", desc=True).execute().data
        requests = client.table("data_requests").select("kind,message,status,due_at,response,created_at,resolved_at").eq("user_id", user.id).order("created_at", desc=True).execute().data
        return {
            "generatedAt": datetime.now(timezone.utc).isoformat(),
            "responsable": "NEXUS News — ver nexusnews.info/tratamiento-de-datos",
            "account": {"id": user.id, "email": user.email},
            "profile": profile and {k: v for k, v in profile.items() if k != "user_id"},
            "consents": consents,
            "dataRequests": requests,
            "notes": "La IP nunca se guarda: solo un resumen cifrado (hash) para prevenir fraude.",
        }
    return _run(go)


@router.delete("/me")
def delete_me(body: DeleteIn, user: AuthenticatedUser = Depends(get_authenticated_user), container: Container = Depends(get_container)):
    if body.confirm != "ELIMINAR":
        raise HTTPException(status_code=422, detail="Escribe ELIMINAR para confirmar.")

    def go():
        client = _client(container)
        # Profiles and consents cascade with the auth user; habeas data requests keep only the email.
        client.auth.admin.delete_user(user.id)
        return {"deleted": True}
    return _run(go)


@router.post("/data-requests", status_code=201)
def create_data_request(body: DataRequestIn, request: Request, container: Container = Depends(get_container)):
    email = body.email.strip().lower()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise HTTPException(status_code=422, detail="Escribe un correo válido para poder responderte.")
    if body.kind not in REQUEST_KINDS:
        raise HTTPException(status_code=422, detail="Tipo de solicitud no válido.")
    message = re.sub(r"\s+", " ", body.message).strip()
    if len(message) < 10:
        raise HTTPException(status_code=422, detail="Cuéntanos tu solicitud en al menos 10 caracteres.")
    today = datetime.now(timezone.utc).date()
    due = add_business_days(today, DUE_BUSINESS_DAYS[body.kind])

    def go():
        client = _client(container)
        since = (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()
        recent = client.table("data_requests").select("id").eq("email", email).gte("created_at", since).execute().data
        if len(recent) >= REQUESTS_PER_EMAIL_PER_DAY:
            raise HTTPException(status_code=429, detail="Ya recibimos tus solicitudes de hoy. Te responderemos al correo indicado.")
        row = client.table("data_requests").insert({
            "email": email, "kind": body.kind, "message": message, "due_at": due.isoformat(),
        }).execute().data
        return {"id": (row[0] if row else {}).get("id"), "dueAt": due.isoformat()}
    return _run(go)


@admin_router.get("")
def list_data_requests(status: str | None = None, container: Container = Depends(get_container)):
    def go():
        query = _client(container).table("data_requests").select("*").order("due_at")
        if status:
            if status not in REQUEST_STATUSES:
                raise HTTPException(status_code=422, detail="Estado no válido.")
            query = query.eq("status", status)
        return {"requests": query.limit(200).execute().data}
    return _run(go)


@admin_router.patch("/{request_id}")
def patch_data_request(request_id: str, body: DataRequestPatch, container: Container = Depends(get_container)):
    if body.status not in REQUEST_STATUSES:
        raise HTTPException(status_code=422, detail="Estado no válido.")
    if body.status == "resuelta" and not (body.response or "").strip():
        raise HTTPException(status_code=422, detail="Para resolver una solicitud escribe la respuesta enviada al titular.")
    update = {"status": body.status, "response": (body.response or "").strip() or None}
    if body.status == "resuelta":
        update["resolved_at"] = datetime.now(timezone.utc).isoformat()

    def go():
        rows = _client(container).table("data_requests").update(update).eq("id", request_id).execute().data
        if not rows:
            raise HTTPException(status_code=404, detail="Solicitud no encontrada.")
        return {"request": rows[0]}
    return _run(go)
