---
tipo: módulo
capa: Backend
ruta: backend/app/domain/timeline
archivos: 4
lineas: 243
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Dominio · timeline

> TIMELINE — the declarative Sequence->Track->Shot model CRONOS renders and previews from, deliberately separate from COMPOSITION (P4) even though today's only real builder (builder.py) derives one from the other. The split matters because Quick Reel (P8) and Story Reel (P9) will construct a Sequence directly — without ever having a produced Composition.content.shots to derive from — so Timeline can't be a method on Co

Capa: [[Backend]] · 4 archivos · 243 líneas · 0 pruebas

## Depende de
- [[Dominio · composition]] · 1

## Lo usan
- [[Caso de uso · platform_preview]] · 2
- [[Caso de uso · quick_reel]] · 2

## Archivos
- `backend/app/domain/timeline/entities.py` · 134
- `backend/app/domain/timeline/story_reel.py` · 71
- `backend/app/domain/timeline/builder.py` · 38
- `backend/app/domain/timeline/__init__.py` · 0
