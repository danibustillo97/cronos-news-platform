---
tipo: módulo
capa: Backend
ruta: backend/app/application/use_cases
archivos: 1
lineas: 62
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Caso de uso · get_discovery_today

> GET /api/discovery/today — explainable, non-arbitrary scoring over real News rows. No clustering yet (needs real cross-source similarity this system doesn't compute): reported honestly as an empty list, not faked. NOTE: this is NOT the real Discovery bounded context (see app/domain/discovery/) -- that's the actual "search -> discover -> evaluate -> select" pipeline over Automation's real ingestion, with jobs, persist

Capa: [[Backend]] · 1 archivos · 62 líneas · 0 pruebas

## Depende de
- [[Dominio · news]] · 1
- [[Dominio · ports]] · 1

## Lo usan
- [[Backend · container]] · 1
- [[API · aplicación]] · 1

## Archivos
- `backend/app/application/use_cases/get_discovery_today.py` · 62
