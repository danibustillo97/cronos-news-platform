// Personal-data policy (Ley 1581 de 2012 / Decreto 1377 de 2013, compilado en
// el Decreto 1074 de 2015): one source for the policy page, the privacy notice
// shown where data is collected (/cuenta) and the consent the backend records.
//
// POLICY_VERSION must match backend/app/presentation/api/fan.py POLICY_VERSION:
// bump both when the policy changes, and readers are asked to accept again.

export const POLICY_VERSION = "2026-11-30";
export const POLICY_EFFECTIVE = "30 de noviembre de 2026";

/** Responsable del tratamiento (Decreto 1377 art. 13.1). Contact data as already published on /privacy. */
export const DATA_CONTROLLER = {
  name: "Danilo Bustillo",
  brand: "NEXUS News (nexusnews.info)",
  city: "Puerto Colombia, Atlántico, Colombia",
  address: "Cra 13 # 10-25, Puerto Colombia, Atlántico, Colombia",
  email: "danibustillo97@gmail.com",
  phone: "+57 300 647 6527",
};

export type PurposeId = "cuenta" | "fidelizacion" | "comunicaciones" | "patrocinadores";

export const PURPOSES: Record<PurposeId, { title: string; text: string; required: boolean }> = {
  cuenta: {
    title: "Tu cuenta y tu FAN ID",
    text: "Crear, autenticar y administrar tu cuenta y tu identidad NEXUS FAN ID (usuario, nombre visible, avatar y equipo favorito).",
    required: true,
  },
  fidelizacion: {
    title: "Participación y fidelización",
    text: "Registrar tu participación (trivias, encuestas, debates, predicciones gratuitas, misiones), insignias, puntos NXP y canjes, y prevenir fraude y abuso.",
    required: true,
  },
  comunicaciones: {
    title: "Comunicaciones (opcional)",
    text: "Enviarte por correo novedades de NEXUS, resultados de tus retos y avisos de nuevas experiencias. Puedes retirarla cuando quieras.",
    required: false,
  },
  patrocinadores: {
    title: "Beneficios de aliados (opcional)",
    text: "Mostrarte beneficios de marcas aliadas. Solo si canjeas un beneficio de un aliado le entregaremos los datos estrictamente necesarios para entregártelo, y te lo avisaremos antes.",
    required: false,
  },
};

export const HABEAS_KINDS = {
  consulta: "Consulta: saber qué datos tienen míos y cómo los usan",
  actualizacion: "Actualizar o rectificar mis datos",
  revocatoria: "Revocar la autorización",
  supresion: "Suprimir mis datos",
  reclamo: "Reclamo por un incumplimiento",
} as const;
export type HabeasKind = keyof typeof HABEAS_KINDS;
