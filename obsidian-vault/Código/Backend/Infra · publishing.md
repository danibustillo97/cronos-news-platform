---
tipo: módulo
capa: Backend
ruta: backend/app/infrastructure/publishing
archivos: 3
lineas: 96
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Infra · publishing

> Real ArtifactPublishingPort implementation: writes an APPROVED Artifact into the pre-existing `news` table the public site (nexusnews.info) reads directly via its own Supabase client -- the same table SupabaseNewsRepository (CRONOS' NEWS/ingestion context) already writes to, see that module's docstring. The upsert is keyed by `artifact_id`, making a retry of the same scheduled publication idempotent without overwriti

Capa: [[Backend]] · 3 archivos · 96 líneas · 0 pruebas

## Depende de
- [[Dominio · distribution]] · 1
- [[Dominio · artifact]] · 1
- [[Infra · persistence]] · 1

## Lo usan
- [[Backend · container]] · 2

## Archivos
- `backend/app/infrastructure/publishing/legacy_news_publisher.py` · 79
- `backend/app/infrastructure/publishing/env_availability.py` · 17
- `backend/app/infrastructure/publishing/__init__.py` · 0
