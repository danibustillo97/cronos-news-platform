---
tipo: módulo
capa: Backend
ruta: backend/app/application/use_cases
archivos: 1
lineas: 985
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Caso de uso · artifact

> Artifact use cases -- orchestration only. The actual editorial reasoning happens inside the real LLM call (ArtifactGenerationPort); validation is a pure domain function (app.domain.artifact.validation). This module wires them together and owns the state transitions, same separation ProduceStory/discovery.py already established.

Capa: [[Backend]] · 1 archivos · 985 líneas · 0 pruebas

## Depende de
- [[Dominio · shared]] · 2
- [[Dominio · artifact]] · 2
- [[Dominio · discovery]] · 2
- [[Dominio · ports]] · 1
- [[Dominio · story]] · 1

## Lo usan
- [[Caso de uso · editorial_automation]] · 2
- [[Backend · container]] · 1
- [[API · artifacts]] · 1
- [[API · discovery]] · 1
- [[API · editorial]] · 1
- [[Caso de uso · editorial_board]] · 1
- [[Jobs programados]] · 1

## Archivos
- `backend/app/application/use_cases/artifact.py` · 985
