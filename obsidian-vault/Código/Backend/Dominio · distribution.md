---
tipo: módulo
capa: Backend
ruta: backend/app/domain/distribution
archivos: 3
lineas: 271
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Dominio · distribution

> SAFE AREA — part of the DISTRIBUTION bounded context on purpose (rule: Safe Area is CORE, never a cosmetic check bolted onto export). A DistributionProfile is a deterministic, sourced description of where a platform's own UI chrome can legally sit on a canvas of a given size for a given (platform, format) pair — the compositor/QA layer validates against it, it never validates itself after the fact. Margins below are 

Capa: [[Backend]] · 3 archivos · 271 líneas · 0 pruebas

## Depende de
- [[Dominio · shared]] · 2

## Lo usan
- [[Caso de uso · platform_preview]] · 2
- [[Caso de uso · studio]] · 2
- [[Dominio · ports]] · 1
- [[API · aplicación]] · 1
- [[API · compositions]] · 1
- [[Infra · persistence]] · 1
- [[Infra · publishing]] · 1
- [[Caso de uso · get_story_workspace]] · 1
- [[Caso de uso · prepare_distribution]] · 1

## Archivos
- `backend/app/domain/distribution/safe_area.py` · 189
- `backend/app/domain/distribution/entities.py` · 82
- `backend/app/domain/distribution/__init__.py` · 0
