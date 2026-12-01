---
tipo: módulo
capa: Backend
ruta: backend/app/presentation/api
archivos: 1
lineas: 174
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# API · radio

> Radio station music library (admin only). GET /api/radio/tracks library POST /api/radio/tracks/upload-url signed URL so the browser uploads the file straight to Storage POST /api/radio/tracks register an uploaded file (metadata) PATCH /api/radio/tracks/{id} edit metadata / enable-disable DELETE /api/radio/tracks/{id} remove (row + file) POST /api/radio/tracks/{id}/played rotation stats for the auto DJ Files live in t

Capa: [[Backend]] · 1 archivos · 174 líneas · 0 pruebas

## Depende de
- [[Backend · container]] · 1
- [[API · aplicación]] · 1

## Lo usan
- [[Admin · Broadcaster]] · 6

## Archivos
- `backend/app/presentation/api/radio.py` · 174
