// Development gallery of the NEXUS Visual Engine, rendered by the REAL
// reader (ArticleClient -> ArticleContent) so layout, CSS and the
// interactive layer are checked exactly as readers get them.
// Fictional teams and players, illustrative numbers. Never served in
// production (404) and never indexed.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ArticleClient from "@/app/noticia/[slug]/ArticleClient";
import { parseVisual, renderVisual } from "@/lib/visual-engine";
import type { NewsView } from "@/types/news";

export const metadata: Metadata = { title: "Galería del motor visual (desarrollo)", robots: { index: false, follow: false } };

function v(kind: string, title: string, rows: string[]): string {
  const visual = parseVisual(kind, title, rows);
  if (!visual) throw new Error(`Visual de ejemplo inválido: ${kind}`);
  return renderVisual(visual);
}

const p = (text: string) => `<p>${text}</p>`;

const CONTENT = [
  p("DATOS DE EJEMPLO — galería de desarrollo del motor visual. Atlético Norte venció 3-1 a Deportivo Sur con dos goles de Julián Ramírez, que firmó su mejor noche de la temporada."),
  v("clave", "Lo que debes saber", ["Atlético Norte ganó 3-1 y es líder", "Ramírez marcó dos goles y dio una asistencia", "Deportivo Sur jugó con diez desde el minuto 58"]),
  v("destacado", "", ["14 | goles de Ramírez en la liga, su récord personal", "Fuente: datos de ejemplo"]),
  "<h2>La final</h2>",
  v("itinerario", "Final del torneo", ["Ida | 2026-12-03 19:30 | Estadio del Norte, Ciudad Norte | Canal de ejemplo", "Vuelta | 2026-12-07 15:30 | Estadio del Sur, Ciudad Sur | Canal de ejemplo", "Fuente: datos de ejemplo"]),
  v("estadio", "Estadio del Norte", ["Ciudad | Ciudad Norte", "Capacidad | 16.000", "Asistencia | 15.200", "Altitud | 2 m", "Césped | Natural", "Inauguración | 1980", "Fuente: datos de ejemplo"]),
  "<h2>Cómo se movió el partido</h2>",
  p("El partido cambió tras la expulsión: Deportivo Sur había empatado antes del descanso."),
  v("flujo", "Atlético Norte vs Deportivo Sur", [
    "12' | Atlético Norte | Gol de Julián Ramírez", "33' | Deportivo Sur | Amarilla a Pedro Gil", "45+2' | Deportivo Sur | Gol de Andrés Mora",
    "58' | Deportivo Sur | Roja a Pedro Gil", "64' | Atlético Norte | VAR anula gol de Luis Pardo", "71' | Atlético Norte | Gol de penal de Julián Ramírez",
    "88' | Atlético Norte | Gol de Luis Pardo", "Fuente: datos de ejemplo",
  ]),
  v("marcador", "Atlético Norte vs Deportivo Sur", ["Atlético Norte | 3", "Deportivo Sur | 1", "12' | Gol de Ramírez", "45+2' | Gol de Mora", "71' | Gol de Ramírez (penal)", "88' | Gol de Pardo", "Oficial: Liga de ejemplo"]),
  "<h2>La temporada de Ramírez</h2>",
  p("Ramírez lleva cuatro temporadas subiendo su cifra goleadora; la comparación con el otro goleador de la liga cambia si se mira por partido."),
  v("evolucion", "Goles por temporada", ["Temporada | Ramírez | Ortega", "2021-22 | 6 | 11", "2022-23 | 9 | 13", "2023-24 | 11 |", "2024-25 | 12 | 10", "2025-26 | 14 | 12", "Fuente: datos de ejemplo"]),
  v("comparativa", "Ramírez vs Ortega", ["Partidos | 18 | 12", "Goles | 14 | 12", "Asistencias | 6 | 3", "Tarjetas | 2 | 5", "Fuente: datos de ejemplo"]),
  v("distribucion", "Cómo marcó sus 14 goles", ["Pie derecho | 8", "Pie izquierdo | 3", "Cabeza | 2", "Penal | 1", "Fuente: datos de ejemplo"]),
  p("Casi todos sus remates nacen dentro del área, con un sesgo claro hacia el perfil derecho."),
  v("campo", "Remates de Ramírez ante Deportivo Sur", [
    "91 | 52 | Gol, 12' | gol", "89 | 50 | Gol de penal, 71' | gol", "80 | 34 | Remate atajado, 20' | atajado", "76 | 66 | Remate desviado, 39' | remate",
    "84 | 61 | Cabezazo desviado, 55' | remate", "70 | 45 | Remate bloqueado, 80' | atajado", "Fuente: proveedor de ejemplo",
  ]),
  "<h2>La tabla</h2>",
  v("tabla", "Clasificación", ["Pos | Equipo | PJ | Pts", "1 | Atlético Norte | 18 | 40", "2 | Unión Central | 18 | 38", "3 | Deportivo Sur | 18 | 33", "4 | Real Oriente | 18 | 30", "Fuente: datos de ejemplo"]),
  v("barras", "Goleadores de la liga", ["Julián Ramírez | 14", "Mateo Ortega | 12", "Andrés Mora | 9", "Luis Pardo | 7", "Fuente: datos de ejemplo"]),
  v("racha", "Últimos 5 partidos", ["Atlético Norte | G G E G G", "Deportivo Sur | P G E P P", "Fuente: datos de ejemplo"]),
  v("porcentaje", "El partido en porcentaje", ["Posesión | 61", "Precisión de pase | 87", "Cálculo: con datos de ejemplo"]),
  v("cronologia", "El camino de Ramírez", ["2019 | Debuta en la segunda división", "2021 | Llega a Atlético Norte", "12 de marzo de 2024 | Primer triplete en la liga", "2026 | Récord personal de goles", "Fuente: datos de ejemplo"]),
  v("cifras", "Su noche en cifras", ["2 | goles", "1 | asistencia", "5 | remates", "Fuente: datos de ejemplo"]),
  "<h2>Los nuevos visuales</h2>",
  v("alineacion", "Atlético Norte", ["Portero | 1 Castro", "Defensas | 2 Gil, 4 Mora, 5 Díaz (C), 3 Pérez", "Medios | 8 Rojas, 6 León, 10 Pardo", "Delanteros | 7 Vega, 9 Ramírez, 11 Soto", "Oficial: Atlético Norte"]),
  v("radar", "Ramírez vs Ortega", ["Goles | 88 | 74", "Asistencias | 61 | 80", "Regates | 70 | 52", "Duelos ganados | 45 | 66", "Pases clave | 77 | 71", "Remates | 83 | 69", "Fuente: proveedor de ejemplo"]),
  v("ficha", "Julián Ramírez", ["Posición | Delantero centro", "Club | Atlético Norte", "País | Colombia", "Edad | 24 años", "Goles | 14", "Partidos | 18", "Valor | €12 M", "Fuente: datos de ejemplo"]),
  v("progreso", "Ramírez, camino al récord de la liga", ["Lleva | 14", "Récord de la liga | 20", "Su mejor temporada | 12", "Fuente: datos de ejemplo"]),
  v("historial", "Atlético Norte vs Unión Central", ["12 ago 2026 | 2-1 | Liga", "3 mar 2026 | 0-0 | Liga", "9 nov 2025 | 1-3 | Copa", "20 abr 2025 | 2-2 | Liga", "14 sep 2024 | 3-0 | Liga", "Fuente: datos de ejemplo"]),
  v("calendario", "Lo que viene para Atlético Norte", ["Domingo 6 dic | Unión Central | Local | 18:00", "Miércoles 9 dic | Real Oriente | Visitante | 20:30", "Domingo 13 dic | Deportivo Sur | Local |", "Fuente: datos de ejemplo"]),
  v("trivia", "¿Cuántos goles necesita Ramírez para igualar el récord de la liga?", ["4", "6 | sí", "8", "Por qué | Lleva 14 y el récord está en 20.", "Fuente: datos de ejemplo"]),
  "<h2>Estadística avanzada</h2>",
  p("El 3-1 se explica mejor con las ocasiones: Atlético Norte generó mucho más peligro."),
  v("xg", "Atlético Norte vs Deportivo Sur", [
    "4' | Deportivo Sur | 0,05 | Mora", "12' | Atlético Norte | 0,34 | Ramírez · Gol", "19' | Atlético Norte | 0,08 | Pardo", "27' | Deportivo Sur | 0,11 | Gil",
    "33' | Atlético Norte | 0,21 | Vega", "45+2' | Deportivo Sur | 0,41 | Mora · Gol", "52' | Atlético Norte | 0,06 | Rojas", "61' | Atlético Norte | 0,18 | Ramírez",
    "64' | Atlético Norte | 0,29 | Pardo", "71' | Atlético Norte | 0,76 | Ramírez · Penal, gol", "79' | Deportivo Sur | 0,07 | Díaz", "84' | Atlético Norte | 0,12 | Soto",
    "88' | Atlético Norte | 0,38 | Pardo · Gol", "Fuente: proveedor de ejemplo",
  ]),
  v("percentiles", "Ramírez vs delanteros de la liga", [
    "Goles sin penal | 93 | 0,62", "Goles esperados (xG) | 88 | 0,55", "Remates a puerta | 81 | 1,4", "Asistencias esperadas | 64 | 0,14",
    "Regates completados | 52 | 1,1", "Pases progresivos | 41 | 2,3", "Duelos aéreos ganados | 27 | 1,2", "Presiones en campo rival | 72 | 6,8",
    "Fuente: proveedor de ejemplo (por 90 minutos)",
  ]),
  v("dispersion", "Goles vs xG de los delanteros de la liga", [
    "Jugador | xG | Goles", "Julián Ramírez | 10,4 | 14", "Mateo Ortega | 11,8 | 12", "Andrés Mora | 7,2 | 9", "Luis Pardo | 8,9 | 7",
    "Iván Castro | 6,1 | 8", "Pedro Gil | 5,4 | 4", "Hugo León | 9,6 | 8", "Sergio Vega | 4,2 | 5", "Fuente: proveedor de ejemplo",
  ]),
  "<h2>Lo que viene</h2>",
  v("probabilidad", "Atlético Norte vs Unión Central", ["Atlético Norte | 48%", "Empate | 27%", "Unión Central | 25%", "Fuente: modelo de ejemplo"]),
  v("probabilidad", "Atlético Norte vs Unión Central (cuotas)", ["Atlético Norte | 2,05", "Empate | 3,40", "Unión Central | 3,90", "Cálculo: cuotas de ejemplo"]),
  p("El próximo partido de Atlético Norte será el domingo ante Unión Central, segundo de la tabla."),
].join("");

export default function VisualGalleryPage() {
  if (process.env.NODE_ENV === "production") notFound();
  const news: NewsView = {
    id: "00000000-0000-0000-0000-000000000000",
    title: "Galería del motor visual: Atlético Norte 3-1 Deportivo Sur (datos de ejemplo)",
    excerpt: "Página de desarrollo que muestra cada visual nativo de NEXUS dentro del lector real.",
    content: CONTENT,
    image_url: "",
    published_at: "2026-11-30T12:00:00Z",
    category: "Desarrollo",
    author: "NEXUS",
    tags: ["motor visual"],
    slug: "dev-visuales",
  };
  return <ArticleClient news={news} />;
}
