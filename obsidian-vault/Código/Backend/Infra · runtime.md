---
tipo: módulo
capa: Backend
ruta: backend/app/infrastructure/runtime
archivos: 5
lineas: 209
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Infra · runtime

> Serverless job execution: Vercel + GitHub Actions + Supabase, no long-running server. On Vercel a request cannot keep running work after it answers, and there is no local Automation runtime to call. With JOB_EXECUTION=github the API only enqueues jobs in Supabase and wakes the matching GitHub Actions workflow through `workflow_dispatch`, so work starts within seconds; each workflow's cron schedule stays as the safety

Capa: [[Backend]] · 5 archivos · 209 líneas · 0 pruebas

## Depende de
- [[Dominio · ports]] · 2
- [[Infra · serverless]] · 1

## Lo usan
- [[Backend · container]] · 4

## Archivos
- `backend/app/infrastructure/runtime/github_dispatch.py` · 86
- `backend/app/infrastructure/runtime/local_runtime_adapter.py` · 59
- `backend/app/infrastructure/runtime/discovery_runner_adapter.py` · 42
- `backend/app/infrastructure/runtime/github_discovery_runner.py` · 22
- `backend/app/infrastructure/runtime/__init__.py` · 0
