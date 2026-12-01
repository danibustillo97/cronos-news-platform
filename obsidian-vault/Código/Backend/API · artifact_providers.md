---
tipo: módulo
capa: Backend
ruta: backend/app/presentation/api
archivos: 1
lineas: 71
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# API · artifact_providers

> Provider Control Plane -- read/write real provider state. Every value returned here comes from a live check_status() call or a real stored setting; nothing is cached across requests, nothing is guessed. Secrets never appear in any response: only has_stored_key (a bool).

Capa: [[Backend]] · 1 archivos · 71 líneas · 0 pruebas

## Depende de
- [[API · aplicación]] · 2
- [[Backend · container]] · 1
- [[Caso de uso · artifact_providers]] · 1
- [[Dominio · artifact]] · 1

## Lo usan
- [[Admin · panel]] · 5
- [[Editorial · mesa]] · 1

## Archivos
- `backend/app/presentation/api/artifact_providers.py` · 71
