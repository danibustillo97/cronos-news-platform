---
tipo: módulo
capa: Backend
ruta: backend/app/presentation
archivos: 5
lineas: 1312
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# API · aplicación

> Pydantic response/request DTOs. Domain entities never cross the HTTP boundary directly — every response is built through one of these.

Capa: [[Backend]] · 5 archivos · 1.312 líneas · 0 pruebas

## Depende de
- [[Infra · persistence]] · 3
- [[Dominio · studio]] · 2
- [[Dominio · shared]] · 1
- [[Dominio · ports]] · 1
- [[Infra · serverless]] · 1
- [[API · stories]] · 1
- [[Dominio · news]] · 1
- [[Dominio · story]] · 1
- [[Dominio · production]] · 1
- [[Dominio · composition]] · 1
- [[Dominio · distribution]] · 1
- [[Dominio · category]] · 1
- [[Dominio · settings]] · 1
- [[Dominio · discovery]] · 1
- [[Dominio · artifact]] · 1
- [[Dominio · asset]] · 1
- [[Dominio · publication]] · 1
- [[Dominio · ads]] · 1
- [[Caso de uso · studio]] · 1
- [[Caso de uso · get_discovery_today]] · 1
- [[Caso de uso · get_story_workspace]] · 1

## Lo usan
- [[API · ads]] · 3
- [[API · settings]] · 3
- [[API · artifacts]] · 2
- [[API · artifact_providers]] · 2
- [[API · categories]] · 2
- [[API · compositions]] · 2
- [[API · discovery]] · 2
- [[API · editorial]] · 2
- [[API · fan]] · 2
- [[API · portal]] · 2
- [[API · published_content]] · 2
- [[API · stories]] · 2
- [[API · studio]] · 2
- [[API · ad_slots]] · 1
- [[API · capsules]] · 1
- [[API · polls]] · 1
- [[API · radio]] · 1
- [[API · research]] · 1
- [[API · social]] · 1

## Archivos
- `backend/app/presentation/schemas.py` · 671
- `backend/app/presentation/mappers.py` · 319
- `backend/app/presentation/main.py` · 133
- `backend/app/presentation/error_handlers.py` · 100
- `backend/app/presentation/auth.py` · 89
