---
tipo: módulo
capa: Frontend
ruta: frontend/src/components/admin
archivos: 7
lineas: 1962
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - frontend
---

# Admin · panel

> Real, persisted sponsor banners -- one creative per <AdSlot position="..."> slot on the public site (frontend/src/components/ads/AdSlot.tsx), stored in `ad_banners` via the backend (never written from the browser directly -- see backend/app/presentation/api/ads.py). Each position has a fixed pixel size (backend/app/domain/ads/entities.py POSITION_SIZES) -- this form checks an upload against it BEFORE sending, so a mi

Capa: [[Frontend]] · 7 archivos · 1.962 líneas · 0 pruebas

## Depende de
- [[Studio · lab]] · 4
- [[lib · Sesión, Supabase y seguridad]] · 1
- [[lib · SEO y analítica]] · 1
- [[Admin · commandCenter]] · 1

## Llama a la API
- [[API · ad_slots]] · 5
- [[API · artifact_providers]] · 5
- [[API · settings]] · 2
- [[API · categories]] · 1

## Lo usan
- [[Página · admin]] · 6

## Archivos
- `frontend/src/components/admin/AdminDashboard.tsx` · 590
- `frontend/src/components/admin/AdminAds.tsx` · 315
- `frontend/src/components/admin/AdminTopBar.tsx` · 239
- `frontend/src/components/admin/AdminSeoTags.tsx` · 227
- `frontend/src/components/admin/AdminProviders.tsx` · 222
- `frontend/src/components/admin/AdminAdsSimulator.tsx` · 213
- `frontend/src/components/admin/AdminSidebar.tsx` · 156
