---
tipo: módulo
capa: Backend
ruta: backend/app/application/use_cases
archivos: 1
lineas: 72
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Caso de uso · artifact_providers

> Provider Control Plane -- orchestration only. Every real check (API key validity, CLI presence/auth) lives in the concrete adapters (app/infrastructure/llm/); this module just asks the resolver for the real, current state and never fabricates a status.

Capa: [[Backend]] · 1 archivos · 72 líneas · 0 pruebas

## Depende de
- [[Dominio · artifact]] · 1
- [[Dominio · ports]] · 1

## Lo usan
- [[Backend · container]] · 1
- [[API · artifact_providers]] · 1

## Archivos
- `backend/app/application/use_cases/artifact_providers.py` · 72
