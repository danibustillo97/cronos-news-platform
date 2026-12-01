---
tipo: módulo
capa: Backend
ruta: backend/app/infrastructure/persistence/supabase
archivos: 21
lineas: 1784
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Infra · persistence

> Persists to `cronos_stories` (NOT `stories`) — a real, pre-existing `stories` table already belongs to an unrelated legacy "video stories" feature (VideoStories.tsx / AdminStoriesManager.tsx), confirmed by direct inspection of the live Supabase project. Reusing that name would have silently corrupted a real, in-use table.

Capa: [[Backend]] · 21 archivos · 1.784 líneas · 0 pruebas

## Depende de
- [[Dominio · shared]] · 11
- [[Dominio · ads]] · 1
- [[Dominio · artifact]] · 1
- [[Dominio · asset]] · 1
- [[Dominio · category]] · 1
- [[Dominio · composition]] · 1
- [[Dominio · content]] · 1
- [[Dominio · discovery]] · 1
- [[Dominio · distribution]] · 1
- [[Dominio · automation]] · 1
- [[Dominio · intelligence]] · 1
- [[Dominio · news]] · 1
- [[Dominio · portal]] · 1
- [[Dominio · production]] · 1
- [[Dominio · publication]] · 1
- [[Dominio · settings]] · 1
- [[Dominio · story]] · 1
- [[Dominio · studio]] · 1

## Lo usan
- [[Backend · container]] · 18
- [[API · aplicación]] · 3
- [[Infra · lab]] · 2
- [[Infra · publishing]] · 1

## Archivos
- `backend/app/infrastructure/persistence/supabase/artifact_repository.py` · 309
- `backend/app/infrastructure/persistence/supabase/discovery_repository.py` · 192
- `backend/app/infrastructure/persistence/supabase/asset_repository.py` · 108
- `backend/app/infrastructure/persistence/supabase/story_repository.py` · 104
- `backend/app/infrastructure/persistence/supabase/studio_repository.py` · 103
- `backend/app/infrastructure/persistence/supabase/intelligence_repository.py` · 98
- `backend/app/infrastructure/persistence/supabase/news_repository.py` · 96
- `backend/app/infrastructure/persistence/supabase/production_repository.py` · 95
- `backend/app/infrastructure/persistence/supabase/composition_repository.py` · 83
- `backend/app/infrastructure/persistence/supabase/ad_banner_repository.py` · 78
- `backend/app/infrastructure/persistence/supabase/content_profile_repository.py` · 74
- `backend/app/infrastructure/persistence/supabase/published_content_repository.py` · 74
- `backend/app/infrastructure/persistence/supabase/portal_layout_repository.py` · 72
- `backend/app/infrastructure/persistence/supabase/editorial_automation_repository.py` · 64
- `backend/app/infrastructure/persistence/supabase/client.py` · 52
- `backend/app/infrastructure/persistence/supabase/guard.py` · 48
- `backend/app/infrastructure/persistence/supabase/site_settings_repository.py` · 47
- `backend/app/infrastructure/persistence/supabase/distribution_repository.py` · 46
- `backend/app/infrastructure/persistence/supabase/category_repository.py` · 41
- `backend/app/infrastructure/persistence/__init__.py` · 0
- `backend/app/infrastructure/persistence/supabase/__init__.py` · 0
