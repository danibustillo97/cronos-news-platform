---
tipo: módulo
capa: Backend
ruta: backend/app/infrastructure/config
archivos: 2
lineas: 111
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Infra · config

> Local/dev ArtifactCredentialsStorePort: reads and writes backend/.env directly -- the exact same file every other secret in this codebase already lives in (SUPABASE_SERVICE_ROLE_KEY, TIKTOK_CLIENT_SECRET, ..., see app/infrastructure/persistence/supabase/client.py's own docstring). No new secret-storage mechanism invented for this feature. A real production deployment needs a different adapter (a real secret manager -

Capa: [[Backend]] · 2 archivos · 111 líneas · 0 pruebas

## Depende de
- [[Dominio · artifact]] · 1
- [[Infra · serverless]] · 1

## Lo usan
- [[Backend · container]] · 1

## Archivos
- `backend/app/infrastructure/config/env_credentials_store.py` · 111
- `backend/app/infrastructure/config/__init__.py` · 0
