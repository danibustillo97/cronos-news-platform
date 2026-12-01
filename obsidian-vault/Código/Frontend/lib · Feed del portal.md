---
tipo: módulo
capa: Frontend
ruta: frontend/src/lib
archivos: 15
lineas: 998
pruebas: 7
generado: 2026-12-01
tags:
  - código
  - frontend
---

# lib · Feed del portal

> Lógica pura del contrato de Portada (types/portal.ts): normaliza lo que llega del backend o del admin (postMessage), ordena las historias según pinned/hidden y resuelve qué muestra realmente el Escenario. Nada de esto toca el DOM -- ver lib/usePortalLayout.ts para el fetch/polling.

Capa: [[Frontend]] · 15 archivos · 998 líneas · 7 pruebas

Parte de: [[Portal]]

## Depende de
- [[Tipos compartidos]] · 7
- [[Studio · lab]] · 1
- [[lib · Partidos y marcadores]] · 1
- [[lib · Sesión, Supabase y seguridad]] · 1

## Llama a la API
- [[API · portal]] · 2
- [[API · insights]] · 1
- [[API · matches]] · 1

## Lo usan
- [[Portal · base]] · 12
- [[Portal · Reels y video]] · 6
- [[Portal · Fans]] · 4
- [[Portal · Escenario]] · 4
- [[Página · deportes]] · 4
- [[Portal · Partidos]] · 3
- [[Layout y página raíz]] · 2
- [[Componentes · news]] · 2
- [[Portal · Anuncios]] · 2
- [[Admin · commandCenter]] · 2
- [[Página · creador]] · 2
- [[lib · Cápsulas y reels del portal]] · 1
- [[lib · Utilidades]] · 1
- [[lib · Partidos y marcadores]] · 1
- [[Admin · NexusStudio]] · 1
- [[Página · archivo]] · 1
- [[Página · noticia]] · 1
- [[Página · categoria]] · 1
- [[Rutas API de Next]] · 1

## Archivos
- `frontend/src/lib/portalLayout.ts` · 151
- `frontend/src/lib/feedComposer.ts` · 128
- `frontend/src/lib/insightsFeed.ts` · 124
- `frontend/src/lib/usePortalNews.ts` · 112
- `frontend/src/lib/moments.ts` · 105
- `frontend/src/lib/usePortalLayout.ts` · 97
- `frontend/src/lib/homeData.ts` · 53
- `frontend/src/lib/modalStack.ts` · 46
- `frontend/src/lib/newsFreshness.ts` · 39
- `frontend/src/lib/byline.ts` · 38
- `frontend/src/lib/useMoments.ts` · 36
- `frontend/src/lib/useInsightsFeed.ts` · 24
- `frontend/src/lib/sheetBus.ts` · 20
- `frontend/src/lib/newsCategory.ts` · 13
- `frontend/src/lib/readTime.ts` · 12
