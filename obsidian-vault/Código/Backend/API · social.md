---
tipo: módulo
capa: Backend
ruta: backend/app/presentation/api
archivos: 1
lineas: 200
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# API · social

> Reactions and comments for feed items (news, capsules, polls, picks). Public: GET /api/social/{type}/{id}?voterId=… counts, my reaction, latest visible comments POST /api/social/{type}/{id}/react {voterId, reaction|null} POST /api/social/{type}/{id}/comments {voterId, author, body} Admin (mounted with require_admin): GET /api/admin/comments?status=pending PATCH /api/admin/comments/{id} {status} DELETE /api/admin/comm

Capa: [[Backend]] · 1 archivos · 200 líneas · 0 pruebas

## Depende de
- [[Backend · container]] · 1
- [[API · aplicación]] · 1

## Lo usan
- [[lib · Fans y participación]] · 1

## Archivos
- `backend/app/presentation/api/social.py` · 200
