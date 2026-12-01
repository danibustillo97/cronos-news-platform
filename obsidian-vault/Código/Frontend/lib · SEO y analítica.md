---
tipo: módulo
capa: Frontend
ruta: frontend/src/lib
archivos: 3
lineas: 261
pruebas: 2
generado: 2026-12-01
tags:
  - código
  - frontend
---

# lib · SEO y analítica

> Serialises structured data for <script type="application/ld+json">. JSON.stringify leaves "<" as is, so a headline containing "</script><script>..." would close the tag and run as script on the public page. Replacing <, > and & (and the JS line separators U+2028/U+2029) with their JSON unicode escapes keeps the data identical for parsers and inert inside HTML.

Capa: [[Frontend]] · 3 archivos · 261 líneas · 2 pruebas

## Depende de
- [[lib · Sesión, Supabase y seguridad]] · 1

## Lo usan
- [[Página · noticia]] · 2
- [[Layout y página raíz]] · 1
- [[Admin · panel]] · 1
- [[Componentes · analytics]] · 1

## Archivos
- `frontend/src/lib/siteAnalytics.ts` · 227
- `frontend/src/lib/seoTitle.ts` · 23
- `frontend/src/lib/jsonLd.ts` · 11
