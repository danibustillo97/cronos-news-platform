---
tipo: módulo
capa: Backend
ruta: backend/app/application/use_cases
archivos: 1
lineas: 334
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Caso de uso · discovery

> Discovery use cases -- orchestration only. All real editorial/ classification logic lives in app.domain.discovery (classification.py, scoring.py, entities.py); this module wires ports together, same separation ProduceStory already established for the narrative pipeline.

Capa: [[Backend]] · 1 archivos · 334 líneas · 0 pruebas

## Depende de
- [[Dominio · discovery]] · 3
- [[Dominio · shared]] · 2
- [[Dominio · story]] · 1
- [[Dominio · ports]] · 1

## Lo usan
- [[Backend · container]] · 1
- [[API · discovery]] · 1
- [[Caso de uso · editorial_automation]] · 1
- [[Caso de uso · editorial_board]] · 1

## Archivos
- `backend/app/application/use_cases/discovery.py` · 334
