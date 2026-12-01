---
tipo: módulo
capa: Backend
ruta: backend/app/presentation/api
archivos: 1
lineas: 300
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# API · polls

> Polls and debates. Public: GET /api/polls?placement=home&newsId=... open/closed polls to show GET /api/polls/{id} POST /api/polls/{id}/vote {optionId, voterId} -> poll with results; 409 {detail, poll} if already voted Admin (router `admin_router`, mounted with require_admin): GET /api/admin/polls POST /api/admin/polls PATCH /api/admin/polls/{id} DELETE /api/admin/polls/{id} Voters are anonymous: the browser keeps a r

Capa: [[Backend]] · 1 archivos · 300 líneas · 0 pruebas

## Depende de
- [[Backend · container]] · 1
- [[Dominio · ports]] · 1
- [[API · aplicación]] · 1

## Lo usan
- [[Admin · Broadcaster]] · 7
- [[lib · Fans y participación]] · 2
- [[Portal · Fans]] · 1
- [[Portal · base]] · 1

## Archivos
- `backend/app/presentation/api/polls.py` · 300
