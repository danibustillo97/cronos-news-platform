---
tipo: módulo
capa: Backend
ruta: backend/app/domain/news
archivos: 2
lineas: 86
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Dominio · news

> NEWS bounded context — information discovered/ingested from external sources. Ingestion is NOT editorial status: a News item stays here, unopinionated, until a human explicitly turns it into a Story (rule: INGESTED != DRAFT, INGESTED != PUBLISHED).

Capa: [[Backend]] · 2 archivos · 86 líneas · 0 pruebas

## Depende de
- [[Dominio · shared]] · 1

## Lo usan
- [[Dominio · ports]] · 1
- [[API · aplicación]] · 1
- [[Infra · persistence]] · 1
- [[Caso de uso · get_discovery_today]] · 1

## Archivos
- `backend/app/domain/news/entities.py` · 86
- `backend/app/domain/news/__init__.py` · 0
