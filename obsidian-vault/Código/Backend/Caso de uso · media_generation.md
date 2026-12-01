---
tipo: módulo
capa: Backend
ruta: backend/app/application/use_cases
archivos: 1
lineas: 251
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Caso de uso · media_generation

> PHASE 7 -- fulfills an Artifact's declared MediaRequirement with a real generated image. Same two-step shape as TriggerArtifact/RunArtifactJob: trigger creates a QUEUED job and returns immediately, the real (network) work runs out-of-request via BackgroundTasks.

Capa: [[Backend]] · 1 archivos · 251 líneas · 0 pruebas

## Depende de
- [[Dominio · shared]] · 2
- [[Dominio · artifact]] · 1
- [[Dominio · asset]] · 1
- [[Dominio · ports]] · 1

## Lo usan
- [[Backend · container]] · 1
- [[API · artifacts]] · 1
- [[Jobs programados]] · 1

## Archivos
- `backend/app/application/use_cases/media_generation.py` · 251
