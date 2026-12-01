---
tipo: módulo
capa: Backend
ruta: backend/app/infrastructure/media
archivos: 7
lineas: 325
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Infra · media

> MediaGenerationPort that calls Cloudflare Workers AI directly (flux-1-schnell). The runtime adapter reaches automation/runtime on localhost, which does not exist on Vercel or GitHub Actions. This adapter makes the same provider call the LAB's CloudflareFluxProvider makes (same model, same JSON contract -- see automation/lab/media/providers/cloudflare_flux.py) and stores the result through SupabaseAssetStorage, so it 

Capa: [[Backend]] · 7 archivos · 325 líneas · 0 pruebas

## Depende de
- [[Dominio · asset]] · 2
- [[Dominio · ports]] · 2

## Lo usan
- [[Backend · container]] · 5

## Archivos
- `backend/app/infrastructure/media/cloudflare_media_generation_adapter.py` · 77
- `backend/app/infrastructure/media/supabase_asset_storage.py` · 74
- `backend/app/infrastructure/media/runtime_media_generation_adapter.py` · 65
- `backend/app/infrastructure/media/image_info.py` · 55
- `backend/app/infrastructure/media/article_image_storage_adapter.py` · 30
- `backend/app/infrastructure/media/ad_banner_storage_adapter.py` · 24
- `backend/app/infrastructure/media/__init__.py` · 0
