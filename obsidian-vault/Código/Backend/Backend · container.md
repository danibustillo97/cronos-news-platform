---
tipo: módulo
capa: Backend
ruta: backend/app
archivos: 1
lineas: 295
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Backend · container

> Composition root — the ONLY place concrete infrastructure classes are instantiated and wired into application use cases. Presentation imports from here, never from app.infrastructure directly.

Capa: [[Backend]] · 1 archivos · 295 líneas · 0 pruebas

## Depende de
- [[Infra · persistence]] · 18
- [[Infra · lab]] · 13
- [[Infra · media]] · 5
- [[Infra · runtime]] · 4
- [[Infra · llm]] · 3
- [[Infra · publishing]] · 2
- [[Infra · serverless]] · 1
- [[Caso de uso · content_profile]] · 1
- [[Caso de uso · editorial_board]] · 1
- [[Caso de uso · editorial_automation]] · 1
- [[Infra · config]] · 1
- [[Caso de uso · produce_story]] · 1
- [[Caso de uso · get_story_workspace]] · 1
- [[Caso de uso · review_composition]] · 1
- [[Caso de uso · prepare_distribution]] · 1
- [[Caso de uso · get_discovery_today]] · 1
- [[Caso de uso · list_categories]] · 1
- [[Caso de uso · list_active_productions]] · 1
- [[Caso de uso · seo_settings]] · 1
- [[Caso de uso · discovery]] · 1
- [[Caso de uso · artifact]] · 1
- [[Caso de uso · artifact_providers]] · 1
- [[Caso de uso · media_generation]] · 1
- [[Caso de uso · published_content]] · 1
- [[Caso de uso · ads]] · 1
- [[Caso de uso · studio]] · 1
- [[Infra · web]] · 1

## Lo usan
- [[Jobs programados]] · 7
- [[API · ads]] · 1
- [[API · ad_slots]] · 1
- [[API · artifacts]] · 1
- [[API · artifact_providers]] · 1
- [[API · capsules]] · 1
- [[API · categories]] · 1
- [[API · compositions]] · 1
- [[API · discovery]] · 1
- [[API · editorial]] · 1
- [[API · fan]] · 1
- [[API · insights]] · 1
- [[API · polls]] · 1
- [[API · portal]] · 1
- [[API · published_content]] · 1
- [[API · radio]] · 1
- [[API · runtime]] · 1
- [[API · settings]] · 1
- [[API · social]] · 1
- [[API · stories]] · 1
- [[API · studio]] · 1

## Archivos
- `backend/app/container.py` · 295
