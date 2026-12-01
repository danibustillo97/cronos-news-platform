---
tipo: módulo
capa: Backend
ruta: backend/app/presentation/api
archivos: 1
lineas: 363
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# API · fan

> NEXUS FAN ID: the reader's identity, and the personal-data rights that come with it (Ley 1581 de 2012 / Decreto 1377 de 2013). Reader (Supabase session required): GET /api/fan/me profile + current consent ({profile: null} before onboarding) POST /api/fan/me create profile + first consent (atomic RPC) PATCH /api/fan/me display name, avatar, favourite team PUT /api/fan/me/consent change the OPTIONAL purposes (new conse

Capa: [[Backend]] · 1 archivos · 363 líneas · 0 pruebas

## Depende de
- [[API · aplicación]] · 2
- [[Backend · container]] · 1

## Lo usan
- [[Página · cuenta]] · 6
- [[Página · tratamiento-de-datos]] · 1

## Archivos
- `backend/app/presentation/api/fan.py` · 363
