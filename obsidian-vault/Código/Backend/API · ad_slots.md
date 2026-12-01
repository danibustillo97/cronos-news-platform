---
tipo: módulo
capa: Backend
ruta: backend/app/presentation/api
archivos: 1
lineas: 247
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# API · ad_slots

> Ad slots and campaigns. Public: GET /api/ads/slots every slot with its device sizes and the creative to show now POST /api/ads/campaigns/{id}/event {type: "impression"|"click"} (best-effort counters) Admin (require_admin): GET /api/admin/ads/slots slots + enabled + all campaigns PUT /api/admin/ads/slots/{placement} {enabled} GET /api/admin/ads/spec-sheet rows for the advertiser spec sheet POST /api/admin/ads/upload-u

Capa: [[Backend]] · 1 archivos · 247 líneas · 0 pruebas

## Depende de
- [[Backend · container]] · 1
- [[Dominio · ads]] · 1
- [[API · aplicación]] · 1

## Lo usan
- [[Admin · panel]] · 5
- [[lib · Anuncios]] · 1
- [[Componentes · ads]] · 1
- [[Portal · Anuncios]] · 1

## Archivos
- `backend/app/presentation/api/ad_slots.py` · 247
