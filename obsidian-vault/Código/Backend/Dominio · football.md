---
tipo: módulo
capa: Backend
ruta: backend/app/domain/football
archivos: 3
lineas: 182
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Dominio · football

> Real match states and the Colombia day (mirror of the frontend Live Match Engine). - ESPN status (``status.type``) → canonical state: SCHEDULED, LIVE, HT, BREAK, FINISHED, POSTPONED, CANCELLED, UNKNOWN. A match is live only when the provider says so; a score alone never means anything. - Days are Colombia days (America/Bogota is UTC-5 all year, no DST), never the server's zone nor UTC. - ``legacy_bucket`` keeps the h

Capa: [[Backend]] · 3 archivos · 182 líneas · 0 pruebas

## Lo usan
- [[API · sports]] · 2
- [[API · insights]] · 1

## Archivos
- `backend/app/domain/football/match_status.py` · 95
- `backend/app/domain/football/formats.py` · 86
- `backend/app/domain/football/__init__.py` · 1
