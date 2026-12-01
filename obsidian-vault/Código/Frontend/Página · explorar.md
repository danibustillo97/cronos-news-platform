---
tipo: módulo
capa: Frontend
ruta: frontend/src/app/explorar
archivos: 2
lineas: 108
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - frontend
---

# Página · explorar

> "Explorar" -- sección 11 del brief: evita que el navbar tenga que crecer para dar cabida a 100 categorías. Lee el árbol real de taxonomía (backend/app/presentation/api/categories.py -- category_groups/ categories/topics en Supabase, "the source of truth" según su propio docstring), no una lista hardcodeada. Cada chip de categoría/tema enlaza a /categoria/[slug], que ya filtra contra la columna real `news.category` co

Capa: [[Frontend]] · 2 archivos · 108 líneas · 0 pruebas

## Depende de
- [[Portal · base]] · 1
- [[Componentes · layout]] · 1
- [[Studio · lab]] · 1
- [[Frontend · context]] · 1
- [[lib · Partidos y marcadores]] · 1

## Llama a la API
- [[API · categories]] · 1

## Archivos
- `frontend/src/app/explorar/page.tsx` · 97
- `frontend/src/app/explorar/layout.tsx` · 11
