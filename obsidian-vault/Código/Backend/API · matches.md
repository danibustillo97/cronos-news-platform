---
tipo: módulo
capa: Backend
ruta: backend/app/presentation/api
archivos: 1
lineas: 433
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# API · matches

> Live match centre + "datos inteligentes" (public, read-only). GET /api/matches/{league}/{event_id} normalized ESPN summary: score, clock, events, stats, lineups, commentary (cached 15 s) GET /api/matches/insights/player/{athlete_id} scorer insights: facts built from real gamelog + season stats (cached 10 min) Facts are computed, never invented: every sentence comes from a number ESPN returned. Gamelogs only include f

Capa: [[Backend]] · 1 archivos · 433 líneas · 0 pruebas

## Depende de
- [[API · players]] · 1

## Lo usan
- [[Admin · Broadcaster]] · 16
- [[lib · Partidos y marcadores]] · 2
- [[lib · Feed del portal]] · 1

## Archivos
- `backend/app/presentation/api/matches.py` · 433
