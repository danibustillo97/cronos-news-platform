---
tipo: módulo
capa: Backend
ruta: backend/app/application/use_cases
archivos: 1
lineas: 44
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Caso de uso · get_story_workspace

> The GET /api/stories/{id}/workspace projection — one coherent read instead of the frontend making 15 requests. No N+1: compositions are listed once and their distribution plans batched.

Capa: [[Backend]] · 1 archivos · 44 líneas · 0 pruebas

## Depende de
- [[Dominio · story]] · 1
- [[Dominio · production]] · 1
- [[Dominio · composition]] · 1
- [[Dominio · distribution]] · 1
- [[Dominio · ports]] · 1

## Lo usan
- [[Backend · container]] · 1
- [[API · aplicación]] · 1

## Archivos
- `backend/app/application/use_cases/get_story_workspace.py` · 44
