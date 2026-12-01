"use client";

// /cuenta — reader account + NEXUS FAN ID.
//
// 1. Sign in without passwords: magic link to the email (Supabase Auth OTP) or Google.
// 2. First time: privacy notice + PRIOR, EXPRESS, INFORMED authorization
//    (Ley 1581 art. 9): required purposes and 18+ must be ticked, optional
//    purposes are separate unticked boxes. The backend records the proof.
// 3. Then: the FAN ID card, profile edit, optional-consent toggles, data
//    export (derecho de acceso) and account deletion (derecho de supresión).
//
// Everything goes through /api/fan/* with the session token; the browser never
// reads or writes the tables directly.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { Session } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "@/lib/supabaseClient";
import { apiFetch } from "@/studio/lab/api-client";
import { DATA_CONTROLLER, POLICY_VERSION, PURPOSES } from "@/lib/dataPolicy";
import FanIdCard, { AVATAR_COLORS, FanAvatar, type FanProfile } from "@/components/fan/FanIdCard";

interface Consent { policyVersion: string; purposes: string[]; communications: boolean; sponsors: boolean; acceptedAt: string | null; current: boolean }
interface Me { profile: FanProfile | null; consent: Consent | null; email: string | null; policyVersion: string }

const input = "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-[15px] text-neutral-900 outline-none focus:border-neutral-900";
const primary = "rounded-full bg-neutral-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-neutral-700 disabled:opacity-50";

async function readError(response: Response, fallback: string): Promise<string> {
  const body = await response.json().catch(() => null);
  return typeof body?.detail === "string" ? body.detail : fallback;
}

export default function CuentaClient() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [me, setMe] = useState<Me | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "unavailable" | "error">("idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!isSupabaseConfigured) { setSession(null); return; }
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const load = useCallback(async () => {
    setState("loading");
    try {
      const response = await apiFetch("/api/fan/me");
      if (response.status === 503) { setState("unavailable"); setMessage(await readError(response, "")); return; }
      if (!response.ok) throw new Error(await readError(response, "No pudimos cargar tu cuenta."));
      setMe(await response.json());
      setState("idle");
    } catch (err) {
      setState("error");
      setMessage(err instanceof Error ? err.message : "Error inesperado");
    }
  }, []);

  useEffect(() => { if (session) void load(); else setMe(null); }, [session, load]);

  if (session === undefined) return <Shell><p className="text-neutral-500">Cargando…</p></Shell>;
  if (!session) return <Shell><SignIn /></Shell>;
  if (state === "unavailable") {
    return <Shell><Notice title="NEXUS FAN ID se está activando">Estamos terminando de activar las cuentas de lectores. Vuelve pronto. <SignOut /></Notice></Shell>;
  }
  if (state === "error") return <Shell><Notice title="Algo salió mal">{message} <button className="underline" onClick={() => void load()}>Reintentar</button></Notice></Shell>;
  if (!me) return <Shell><p className="text-neutral-500">Cargando tu FAN ID…</p></Shell>;
  if (!me.profile) return <Shell><Onboarding email={me.email} onCreated={setMe} /></Shell>;
  return <Shell wide><Dashboard me={me} onChange={setMe} onReload={load} /></Shell>;
}

function Shell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={`mx-auto px-4 py-10 ${wide ? "max-w-5xl" : "max-w-lg"}`}>
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-yellow-500">NEXUS FAN ID</p>
      {children}
    </div>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-4 rounded-2xl border border-neutral-200 p-6">
      <h1 className="text-2xl font-black text-neutral-900">{title}</h1>
      <p className="mt-2 text-neutral-600">{children}</p>
    </div>
  );
}

function SignOut() {
  return <button type="button" className="underline" onClick={() => void supabase.auth.signOut()}>Cerrar sesión</button>;
}

// ── 1. Sign in ─────────────────────────────────────────────────────────────

function SignIn() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const redirectTo = typeof window !== "undefined" ? `${window.location.origin}/cuenta` : undefined;

  const sendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error: err } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirectTo, shouldCreateUser: true } });
    setBusy(false);
    if (err) setError(/signups not allowed|disabled/i.test(err.message) ? "El registro de lectores todavía no está habilitado." : "No pudimos enviar el enlace. Revisa el correo e inténtalo de nuevo.");
    else setSent(true);
  };
  const google = async () => {
    setError("");
    const { error: err } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
    if (err) setError(/not enabled|unsupported provider/i.test(err.message) ? "El acceso con Google aún no está activado. Usa tu correo." : "No pudimos abrir Google. Inténtalo de nuevo.");
  };

  return (
    <div className="mt-2">
      <h1 className="text-3xl font-black leading-tight text-neutral-900">Tu identidad deportiva en NEXUS</h1>
      <p className="mt-2 text-neutral-600">Participa en trivias, encuestas, debates y predicciones, y construye tu historial. Sin contraseñas.</p>
      {sent ? (
        <div className="mt-6 rounded-2xl bg-neutral-50 p-5">
          <p className="font-bold text-neutral-900">Revisa tu correo</p>
          <p className="mt-1 text-sm text-neutral-600">Te enviamos un enlace a <strong>{email}</strong>. Ábrelo en este mismo navegador para entrar.</p>
          <button type="button" className="mt-3 text-sm underline" onClick={() => setSent(false)}>Usar otro correo</button>
        </div>
      ) : (
        <form onSubmit={sendLink} className="mt-6 space-y-3">
          <label className="block text-sm font-medium text-neutral-800">
            Correo electrónico
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={`mt-1 ${input}`} />
          </label>
          <button type="submit" disabled={busy} className={`${primary} w-full`}>{busy ? "Enviando…" : "Enviarme el enlace de acceso"}</button>
          <div className="flex items-center gap-3 text-xs text-neutral-400"><span className="h-px flex-1 bg-neutral-200" />o<span className="h-px flex-1 bg-neutral-200" /></div>
          <button type="button" onClick={() => void google()} className="w-full rounded-full border border-neutral-300 px-5 py-2.5 text-sm font-bold text-neutral-900 hover:bg-neutral-50">Continuar con Google</button>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        </form>
      )}
      <p className="mt-6 text-xs leading-relaxed text-neutral-500">
        Al iniciar sesión, {DATA_CONTROLLER.brand} trata tu correo para autenticarte. Antes de crear tu FAN ID te pediremos tu autorización.
        Consulta la <Link href="/tratamiento-de-datos" className="underline">Política de Tratamiento de Datos</Link>.
      </p>
    </div>
  );
}

// ── 2. Onboarding + authorization ─────────────────────────────────────────

function AvatarPicker({ value, onChange, preview }: { value: string; onChange: (v: string) => void; preview: { displayName: string | null; username: string } }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Color de tu avatar">
      {Object.entries(AVATAR_COLORS).map(([id, c]) => (
        <button key={id} type="button" role="radio" aria-checked={value === id} title={c.label} onClick={() => onChange(id)}
          className={`rounded-full p-0.5 ${value === id ? "ring-2 ring-yellow-400 ring-offset-2" : ""}`}>
          <FanAvatar profile={{ ...preview, avatar: id }} size={40} />
        </button>
      ))}
    </div>
  );
}

function Onboarding({ email, onCreated }: { email: string | null; onCreated: (me: Me) => void }) {
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [team, setTeam] = useState("");
  const [avatar, setAvatar] = useState("amarillo");
  const [accept, setAccept] = useState(false);
  const [adult, setAdult] = useState(false);
  const [communications, setCommunications] = useState(false);
  const [sponsors, setSponsors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await apiFetch("/api/fan/me", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, displayName: displayName || null, avatar, favoriteTeam: team || null, policyVersion: POLICY_VERSION, acceptPolicy: accept, ageConfirmed: adult, communications, sponsors }),
      });
      if (!response.ok) throw new Error(await readError(response, "No pudimos crear tu FAN ID."));
      const created = await response.json();
      onCreated({ profile: created.profile, consent: created.consent, email, policyVersion: POLICY_VERSION });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-2 space-y-5">
      <div>
        <h1 className="text-3xl font-black leading-tight text-neutral-900">Crea tu FAN ID</h1>
        <p className="mt-1 text-sm text-neutral-500">Sesión iniciada como {email}. <SignOut /></p>
      </div>
      <label className="block text-sm font-medium text-neutral-800">
        Nombre de usuario
        <div className="mt-1 flex items-center rounded-lg border border-neutral-300 focus-within:border-neutral-900">
          <span className="pl-3 text-neutral-400">@</span>
          <input required minLength={3} maxLength={20} pattern="[a-zA-Z0-9_]{3,20}" value={username}
            onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ""))}
            className="w-full rounded-lg bg-white px-1.5 py-2 text-[15px] text-neutral-900 outline-none" />
        </div>
        <span className="mt-1 block text-xs font-normal text-neutral-500">3 a 20 caracteres: letras, números y guion bajo. Será público.</span>
      </label>
      <label className="block text-sm font-medium text-neutral-800">
        Nombre visible <span className="font-normal text-neutral-400">(opcional)</span>
        <input maxLength={40} value={displayName} onChange={(e) => setDisplayName(e.target.value)} className={`mt-1 ${input}`} />
      </label>
      <label className="block text-sm font-medium text-neutral-800">
        Equipo favorito <span className="font-normal text-neutral-400">(opcional)</span>
        <input maxLength={60} value={team} onChange={(e) => setTeam(e.target.value)} placeholder="Ej.: Junior" className={`mt-1 ${input}`} />
      </label>
      <div className="text-sm font-medium text-neutral-800">
        Avatar
        <div className="mt-2"><AvatarPicker value={avatar} onChange={setAvatar} preview={{ displayName: displayName || null, username: username || "nexus" }} /></div>
      </div>

      {/* Aviso de privacidad (Decreto 1377 art. 14–15) + autorización */}
      <div className="space-y-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-sm">
        <p className="font-bold text-neutral-900">Aviso de privacidad</p>
        <p className="text-neutral-600">
          {DATA_CONTROLLER.name} ({DATA_CONTROLLER.brand}, {DATA_CONTROLLER.city}; {DATA_CONTROLLER.email}) tratará tus datos para las finalidades que autorices abajo.
          Tienes derecho a conocer, actualizar, rectificar y suprimir tus datos, revocar tu autorización y presentar quejas ante la SIC. Tus datos pueden almacenarse con proveedores fuera de Colombia.
          Lee la <Link href="/tratamiento-de-datos" target="_blank" className="underline">Política de Tratamiento de Datos</Link> completa.
        </p>
        <label className="flex gap-2.5">
          <input type="checkbox" required checked={accept} onChange={(e) => setAccept(e.target.checked)} className="mt-1" />
          <span className="text-neutral-800">
            <strong>Autorizo de forma previa, expresa e informada</strong> el tratamiento de mis datos para: {PURPOSES.cuenta.title.toLowerCase()} y {PURPOSES.fidelizacion.title.toLowerCase()}, conforme a la Política de Tratamiento de Datos (versión {POLICY_VERSION}). <span className="text-neutral-500">Obligatoria.</span>
          </span>
        </label>
        <label className="flex gap-2.5">
          <input type="checkbox" required checked={adult} onChange={(e) => setAdult(e.target.checked)} className="mt-1" />
          <span className="text-neutral-800">Declaro que soy <strong>mayor de 18 años</strong>. <span className="text-neutral-500">Obligatoria.</span></span>
        </label>
        <label className="flex gap-2.5">
          <input type="checkbox" checked={communications} onChange={(e) => setCommunications(e.target.checked)} className="mt-1" />
          <span className="text-neutral-800">{PURPOSES.comunicaciones.text} <span className="text-neutral-500">Opcional.</span></span>
        </label>
        <label className="flex gap-2.5">
          <input type="checkbox" checked={sponsors} onChange={(e) => setSponsors(e.target.checked)} className="mt-1" />
          <span className="text-neutral-800">{PURPOSES.patrocinadores.text} <span className="text-neutral-500">Opcional.</span></span>
        </label>
      </div>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={busy || !accept || !adult} className={`${primary} w-full`}>{busy ? "Creando…" : "Crear mi FAN ID"}</button>
    </form>
  );
}

// ── 3. FAN ID + privacy controls ───────────────────────────────────────────

function Dashboard({ me, onChange, onReload }: { me: Me; onChange: (me: Me) => void; onReload: () => Promise<void> }) {
  const profile = me.profile!;
  const consent = me.consent;
  const [displayName, setDisplayName] = useState(profile.displayName ?? "");
  const [team, setTeam] = useState(profile.favoriteTeam ?? "");
  const [avatar, setAvatar] = useState(profile.avatar);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState("");

  const call = async (path: string, init: RequestInit, done: string) => {
    setBusy(true);
    setNote(null);
    try {
      const response = await apiFetch(path, { ...init, headers: { "Content-Type": "application/json" } });
      if (!response.ok) throw new Error(await readError(response, "No se pudo guardar."));
      const body = await response.json();
      setNote({ ok: true, text: done });
      return body;
    } catch (err) {
      setNote({ ok: false, text: err instanceof Error ? err.message : "Error inesperado" });
      return null;
    } finally {
      setBusy(false);
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = await call("/api/fan/me", { method: "PATCH", body: JSON.stringify({ displayName: displayName || null, favoriteTeam: team || null, avatar }) }, "Perfil actualizado.");
    if (body?.profile) onChange({ ...me, profile: body.profile });
  };
  const setConsent = async (communications: boolean, sponsors: boolean) => {
    const body = await call("/api/fan/me/consent", { method: "PUT", body: JSON.stringify({ communications, sponsors }) }, "Autorizaciones actualizadas.");
    if (body?.consent) onChange({ ...me, consent: body.consent });
  };
  const exportData = async () => {
    const response = await apiFetch("/api/fan/me/export");
    if (!response.ok) { setNote({ ok: false, text: await readError(response, "No se pudo exportar.") }); return; }
    const blob = new Blob([JSON.stringify(await response.json(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: `nexus-mis-datos-${profile.username}.json` });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  const deleteAccount = async () => {
    const body = await call("/api/fan/me", { method: "DELETE", body: JSON.stringify({ confirm }) }, "Tu cuenta y tus datos fueron eliminados.");
    if (body?.deleted) await supabase.auth.signOut();
  };

  return (
    <div className="mt-2 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        <h1 className="text-3xl font-black leading-tight text-neutral-900">Hola, {profile.displayName || `@${profile.username}`}</h1>
        <FanIdCard profile={profile} />
        <p className="text-sm text-neutral-500">Pronto: nivel de miembro, puntos NXP, insignias e historial de participación en tu FAN ID.</p>
        {consent && !consent.current && (
          <div className="rounded-xl border border-yellow-300 bg-yellow-50 p-4 text-sm">
            <p className="font-bold text-neutral-900">Actualizamos la Política de Tratamiento de Datos</p>
            <p className="mt-1 text-neutral-700">Léela y confirma tu autorización para seguir usando tu FAN ID.</p>
            <button type="button" disabled={busy} onClick={() => void setConsent(consent.communications, consent.sponsors)} className={`${primary} mt-3`}>Leí y autorizo la versión {POLICY_VERSION}</button>
          </div>
        )}
        {note && <p role="status" className={`text-sm ${note.ok ? "text-emerald-700" : "text-red-600"}`}>{note.text}</p>}
      </div>

      <div className="space-y-6">
        <form onSubmit={saveProfile} className="space-y-3 rounded-2xl border border-neutral-200 p-5">
          <p className="font-bold text-neutral-900">Tu perfil</p>
          <label className="block text-sm font-medium text-neutral-800">Nombre visible<input maxLength={40} value={displayName} onChange={(e) => setDisplayName(e.target.value)} className={`mt-1 ${input}`} /></label>
          <label className="block text-sm font-medium text-neutral-800">Equipo favorito<input maxLength={60} value={team} onChange={(e) => setTeam(e.target.value)} className={`mt-1 ${input}`} /></label>
          <div className="text-sm font-medium text-neutral-800">Avatar<div className="mt-2"><AvatarPicker value={avatar} onChange={setAvatar} preview={{ displayName: displayName || null, username: profile.username }} /></div></div>
          <button type="submit" disabled={busy} className={primary}>Guardar</button>
        </form>

        <div className="space-y-3 rounded-2xl border border-neutral-200 p-5 text-sm">
          <p className="font-bold text-neutral-900">Tus datos y autorizaciones</p>
          <p className="text-neutral-600">Necesarias para tu cuenta: {PURPOSES.cuenta.title.toLowerCase()} y {PURPOSES.fidelizacion.title.toLowerCase()}.{consent?.acceptedAt ? ` Última autorización: ${new Date(consent.acceptedAt).toLocaleString("es-CO")}.` : ""}</p>
          <label className="flex gap-2.5">
            <input type="checkbox" disabled={busy} checked={!!consent?.communications} onChange={(e) => void setConsent(e.target.checked, !!consent?.sponsors)} className="mt-1" />
            <span>{PURPOSES.comunicaciones.title}</span>
          </label>
          <label className="flex gap-2.5">
            <input type="checkbox" disabled={busy} checked={!!consent?.sponsors} onChange={(e) => void setConsent(!!consent?.communications, e.target.checked)} className="mt-1" />
            <span>{PURPOSES.patrocinadores.title}</span>
          </label>
          <div className="flex flex-wrap gap-3 pt-1">
            <button type="button" onClick={() => void exportData()} className="underline">Descargar mis datos</button>
            <Link href="/tratamiento-de-datos#s6" className="underline">Consultas y reclamos</Link>
            <button type="button" onClick={() => void supabase.auth.signOut()} className="underline">Cerrar sesión</button>
            <button type="button" onClick={() => void onReload()} className="text-neutral-400 underline">Actualizar</button>
          </div>
        </div>

        <div className="space-y-2 rounded-2xl border border-red-200 p-5 text-sm">
          <p className="font-bold text-red-700">Eliminar mi cuenta</p>
          <p className="text-neutral-600">Borra tu FAN ID, tu perfil y tus autorizaciones de forma definitiva. Escribe ELIMINAR para confirmar.</p>
          <div className="flex gap-2">
            <input value={confirm} onChange={(e) => setConfirm(e.target.value)} className={input} aria-label="Confirmación" />
            <button type="button" disabled={busy || confirm !== "ELIMINAR"} onClick={() => void deleteAccount()}
              className="rounded-full bg-red-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-40">Eliminar</button>
          </div>
        </div>
      </div>
    </div>
  );
}
