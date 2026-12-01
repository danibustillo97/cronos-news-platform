---
tipo: módulo
capa: Backend
ruta: backend/app/domain/settings
archivos: 2
lineas: 22
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Dominio · settings

> SETTINGS — global, singleton site configuration. Deliberately separate from the content bounded contexts (News/Story/Composition): a site's SEO metadata isn't produced by the editorial pipeline, it's configured once and edited rarely. There is exactly one SiteSeoSettings row -- no id, no list, no per-Story variant.

Capa: [[Backend]] · 2 archivos · 22 líneas · 0 pruebas

## Lo usan
- [[Dominio · ports]] · 1
- [[API · aplicación]] · 1
- [[Infra · persistence]] · 1
- [[Caso de uso · seo_settings]] · 1

## Archivos
- `backend/app/domain/settings/entities.py` · 22
- `backend/app/domain/settings/__init__.py` · 0
