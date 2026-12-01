---
tipo: módulo
capa: Backend
ruta: backend/app/domain
archivos: 1
lineas: 454
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Dominio · ports

> PORTS — the only contract boundary between Application/Domain and Infrastructure. Everything here is a `Protocol` (structural typing): domain and application code import ONLY this module, never a concrete adapter. Domain purity rule enforced by tests/infrastructure/test_dependency_direction.py: nothing under app/domain may import fastapi, supabase, httpx, requests, or any app.infrastructure module.

Capa: [[Backend]] · 1 archivos · 454 líneas · 0 pruebas

## Depende de
- [[Dominio · news]] · 1
- [[Dominio · story]] · 1
- [[Dominio · production]] · 1
- [[Dominio · composition]] · 1
- [[Dominio · distribution]] · 1
- [[Dominio · asset]] · 1
- [[Dominio · category]] · 1
- [[Dominio · settings]] · 1
- [[Dominio · automation]] · 1
- [[Dominio · intelligence]] · 1
- [[Dominio · discovery]] · 1
- [[Dominio · artifact]] · 1
- [[Dominio · publication]] · 1
- [[Dominio · ads]] · 1
- [[Dominio · studio]] · 1

## Lo usan
- [[Infra · llm]] · 4
- [[Infra · media]] · 2
- [[Infra · runtime]] · 2
- [[API · aplicación]] · 1
- [[API · artifacts]] · 1
- [[API · capsules]] · 1
- [[API · polls]] · 1
- [[Caso de uso · ads]] · 1
- [[Caso de uso · artifact]] · 1
- [[Caso de uso · artifact_providers]] · 1
- [[Caso de uso · discovery]] · 1
- [[Caso de uso · editorial_automation]] · 1
- [[Caso de uso · editorial_board]] · 1
- [[Caso de uso · get_discovery_today]] · 1
- [[Caso de uso · get_story_workspace]] · 1
- [[Caso de uso · list_active_productions]] · 1
- [[Caso de uso · list_categories]] · 1
- [[Caso de uso · media_generation]] · 1
- [[Caso de uso · platform_preview]] · 1
- [[Caso de uso · prepare_distribution]] · 1
- [[Caso de uso · produce_story]] · 1
- [[Caso de uso · published_content]] · 1
- [[Caso de uso · quick_reel]] · 1
- [[Caso de uso · review_composition]] · 1
- [[Caso de uso · seo_settings]] · 1
- [[Caso de uso · studio]] · 1

## Archivos
- `backend/app/domain/ports.py` · 454
