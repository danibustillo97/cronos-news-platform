---
tipo: módulo
capa: Backend
ruta: backend/app/infrastructure/serverless
archivos: 1
lineas: 74
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Infra · serverless

> Serverless (Vercel) execution environment. On Vercel the FastAPI app runs as a serverless function: the filesystem is read-only (except /tmp, which is ephemeral) and the instance can be frozen as soon as the response is sent, so FastAPI BackgroundTasks are not a reliable place for 10-60s LLM/media work. Long-running work therefore stays QUEUED in Supabase and is executed by the GitHub Actions workers (automation/run_

Capa: [[Backend]] · 1 archivos · 74 líneas · 0 pruebas

## Lo usan
- [[Backend · container]] · 1
- [[API · aplicación]] · 1
- [[API · artifacts]] · 1
- [[Infra · config]] · 1
- [[Infra · lab]] · 1
- [[Infra · runtime]] · 1

## Archivos
- `backend/app/infrastructure/serverless/__init__.py` · 74
