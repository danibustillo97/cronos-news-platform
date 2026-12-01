---
tipo: módulo
capa: Automatización
ruta: automation
archivos: 10
lineas: 1684
pruebas: 2
generado: 2026-12-01
tags:
  - código
  - automatización
---

# Jobs programados

> CRONOS editorial scraper -- RSS/Atom -> discovery_items (Supabase). Runs in GitHub Actions (scraper.yml every 30 min, discovery-processing.yml on demand from the panel's "Buscar" button). Both use `ingest()` below, so there is exactly one ingestion implementation. Per run, for every configured source: 1. Download the feed (RSS 2.0 or Atom), follow redirects. 2. Normalize each link (drop utm_*/fbclid/... and #fragment

Capa: [[Automatización]] · 10 archivos · 1.684 líneas · 2 pruebas

Parte de: [[Descubrimiento de noticias]] · [[Publicación]]

## Depende de
- [[Backend · container]] · 7
- [[Dominio · discovery]] · 4
- [[Caso de uso · editorial_board]] · 1
- [[Caso de uso · artifact]] · 1
- [[Caso de uso · media_generation]] · 1
- [[Dominio · shared]] · 1
- [[Dominio · content]] · 1

## Archivos
- `automation/scraper.py` · 536
- `automation/script.py` · 320
- `automation/main.py` · 296
- `automation/verify_pipeline.py` · 236
- `automation/migrate_legacy_news.py` · 94
- `automation/run_discovery_jobs.py` · 86
- `automation/run_artifact_jobs.py` · 39
- `automation/run_editorial_autopilot.py` · 28
- `automation/run_media_generation_jobs.py` · 28
- `automation/run_scheduled_publications.py` · 21
