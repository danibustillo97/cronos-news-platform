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

# API · players

> Football player search, profile and per-season stats (public, read-only). GET /api/players/search?q=texto -> {players: [{id, name, team, image}]} GET /api/players/{id} -> profile + seasons[{season, competition, team, teamLogo, stats}] Thin read-through proxy to ESPN's public athlete JSON (same source as /api/sports), normalised to a small stable contract so the portal can build search, profiles and side-by-side compa

Capa: [[Backend]] · 1 archivos · 289 líneas · 0 pruebas

Parte de: [[Reel Engine]] · [[Fichas y duelos de jugadores]]

## Lo usan
- [[lib · Jugadores]] · 2
- [[Motor visual · equipos y jugadores]] · 2
- [[Editorial · blocks]] · 2
- [[API · matches]] · 1

## Archivos
- `backend/app/presentation/api/players.py` · 289
