---
tipo: módulo
capa: Backend
ruta: backend/app/presentation/api
archivos: 1
lineas: 250
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# API · capsules

> Capsules for the reels feed: efemérides, "¿Sabías que?" and legends. Public: GET /api/capsules/feed?limit=12 today's efemérides first, then a fresh mix GET /api/capsules?kind=leyenda published capsules of one kind (e.g. /leyendas) GET /api/capsules/{id} Admin (mounted with require_admin): GET /api/admin/capsules POST /api/admin/capsules PATCH /api/admin/capsules/{id} DELETE /api/admin/capsules/{id} POST /api/admin/ca

Capa: [[Backend]] · 1 archivos · 250 líneas · 0 pruebas

## Depende de
- [[Backend · container]] · 1
- [[Dominio · ports]] · 1
- [[API · aplicación]] · 1

## Lo usan
- [[lib · Cápsulas y reels del portal]] · 1

## Archivos
- `backend/app/presentation/api/capsules.py` · 250
