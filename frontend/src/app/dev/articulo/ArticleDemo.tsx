"use client";

import ArticleContent from "@/components/news/ArticleContent";
import { parseVisual, renderVisual, visualSource } from "@/lib/visual-engine";

const fichaV = parseVisual("ficha", "Duván Vergara", ["Posición | Extremo", "Club | Racing Club", "Dorsal | 10", "Edad | 28 años", "Nacionalidad | Colombia", "Contrato hasta | diciembre de 2028", "Partidos | 31", "Titularidades | 24", "Goles | 9", "Asistencias | 7", "Valor de mercado | US$ 15 M", "Cláusula de salida | € 12,5 M", "Minutos jugados | 2.418", "Fuente: ESPN"])!;
// As stored by articles saved before the poster design.
const ficha = `<figure class="nx-visual nx-ficha" data-nx-visual="${encodeURIComponent(visualSource(fichaV))}"><div class="nx-fc"><div class="nx-fc-head"><span class="nx-fc-avatar">DV</span><div class="nx-fc-id"><span class="nx-fc-name">Duván Vergara</span></div></div></div></figure>`;
const fichaNew = renderVisual(parseVisual("ficha", "Duván Vergara", ["Posición | Extremo", "Club | Racing Club", "Dorsal | 10", "Edad | 28 años", "Nacionalidad | Colombia", "Contrato hasta | diciembre de 2028", "Partidos | 31", "Titularidades | 24", "Goles | 9", "Asistencias | 7", "Fuente: ESPN"])!);
const duel = renderVisual(parseVisual("comparativa", "Duván Vergara vs Luis Díaz", ["Club | Racing Club | Bayern Múnich", "Posición | Extremo | Extremo", "Goles | 9 | 12", "Asistencias | 7 | 8", "Fuente: ESPN"])!);

export default function ArticleDemo() {
  return (
    <ArticleContent
      news={{
        id: "dev", slug: "dev-vergara", title: "Junior de Barranquilla: Char Junior habló sobre Duván Vergara", excerpt: "El dirigente se refirió al extremo.",
        image_url: "", published_at: "2026-12-01T12:00:00Z", category: "Fútbol", tags: ["Junior de Barranquilla", "Racing Club"],
        content: `<article><p>Junior de Barranquilla volvió a poner el nombre de Duván Vergara en el centro de la conversación.</p>${ficha}<p>Char Junior reconoció que no tenía información directa.</p>${duel}<p>Vergara sigue en Racing.</p></article>`,
      }}
      onRelatedClick={() => {}}
    />
  );
}
