---
tipo: módulo
capa: Backend
ruta: backend/app/presentation/api
archivos: 1
lineas: 440
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# API · insights

> Insight engine: the portal's "datos inteligentes" that publish themselves. GET /api/insights/feed -> { insights: [...], updatedAt } (cached 10 min) For the most relevant matches of today/tomorrow (any followed league, not only the Champions) it builds: - preview ("Antesala"): form of both teams, goals for/against, table position and what a win/draw means under that competition's format, head-to-head when ESPN has it,

Capa: [[Backend]] · 1 archivos · 440 líneas · 0 pruebas

## Depende de
- [[Backend · container]] · 1
- [[Dominio · football]] · 1
- [[API · picks]] · 1

## Lo usan
- [[Admin · Broadcaster]] · 2
- [[lib · Feed del portal]] · 1

## Archivos
- `backend/app/presentation/api/insights.py` · 440
