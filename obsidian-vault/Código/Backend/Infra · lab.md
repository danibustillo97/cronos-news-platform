---
tipo: módulo
capa: Backend
ruta: backend/app/infrastructure/lab/local
archivos: 17
lineas: 562
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Infra · lab

> Shared, low-level reader for a LAB story export directory (automation/lab/workspace/exports/<story_id>/). This is the ONLY place that knows LAB's real export is a directory of JSON files on disk — every capability adapter composes this, but the shape-detection for ITS OWN capability lives in that adapter, not here (this class only walks files and hands back parsed JSON documents + media file paths).

Capa: [[Backend]] · 17 archivos · 562 líneas · 0 pruebas

## Depende de
- [[Dominio · intelligence]] · 9
- [[Dominio · shared]] · 9
- [[Infra · persistence]] · 2
- [[Dominio · discovery]] · 1
- [[Infra · serverless]] · 1

## Lo usan
- [[Backend · container]] · 13
- [[API · assets]] · 1

## Archivos
- `backend/app/infrastructure/lab/local/export_reader.py` · 82
- `backend/app/infrastructure/lab/live/supabase_artifact_reader.py` · 51
- `backend/app/infrastructure/lab/local/local_storage_adapter.py` · 47
- `backend/app/infrastructure/lab/local/assembly_adapter.py` · 44
- `backend/app/infrastructure/lab/local/discovery_reader.py` · 41
- `backend/app/infrastructure/lab/local/story_intelligence_adapter.py` · 40
- `backend/app/infrastructure/lab/local/editorial_intelligence_adapter.py` · 38
- `backend/app/infrastructure/lab/local/media_planning_adapter.py` · 34
- `backend/app/infrastructure/lab/live/composite_reader.py` · 32
- `backend/app/infrastructure/lab/local/animation_planning_adapter.py` · 31
- `backend/app/infrastructure/lab/local/render_adapter.py` · 31
- `backend/app/infrastructure/lab/local/sequence_planning_adapter.py` · 31
- `backend/app/infrastructure/lab/local/audio_direction_adapter.py` · 30
- `backend/app/infrastructure/lab/local/narrative_direction_adapter.py` · 30
- `backend/app/infrastructure/lab/__init__.py` · 0
- `backend/app/infrastructure/lab/live/__init__.py` · 0
- `backend/app/infrastructure/lab/local/__init__.py` · 0
