---
tipo: módulo
capa: Backend
ruta: backend/app/presentation/api
archivos: 1
lineas: 289
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# API · sports

> Real, live football data -- a thin read-through proxy to ESPN's public scoreboard/standings JSON (site.api.espn.com), not a stored/scraped snapshot that goes stale (the `match_results` table this replaced on the homepage hadn't been refreshed since January). No API key needed; these are the same public endpoints ESPN's own site calls. Pure infrastructure-free passthrough for display -- no domain entity, no repository

Capa: [[Backend]] · 1 archivos · 289 líneas · 0 pruebas

Parte de: [[Motor visual NEXUS]]

## Depende de
- [[Dominio · football]] · 2

## Lo usan
- [[Admin · Broadcaster]] · 3
- [[Página · deportes]] · 3
- [[lib · Partidos y marcadores]] · 2
- [[Motor visual · equipos y jugadores]] · 1
- [[Portal · Partidos]] · 1
- [[Editorial · polls]] · 1

## Archivos
- `backend/app/presentation/api/sports.py` · 289
