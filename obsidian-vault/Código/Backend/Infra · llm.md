---
tipo: módulo
capa: Backend
ruta: backend/app/infrastructure/llm
archivos: 6
lineas: 836
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Infra · llm

> Real ArtifactProviderPort implementation backed by the Claude Code CLI installed on THIS machine -- an explicit, user-selected provider (never a silent default, see app/infrastructure/llm/provider_resolver.py), for a human who has Claude Code installed and authenticated locally and wants to use it instead of a separate Anthropic API key. Honest limitation, not hidden: this only works where the `claude` binary is inst

Capa: [[Backend]] · 6 archivos · 836 líneas · 0 pruebas

## Depende de
- [[Dominio · artifact]] · 5
- [[Dominio · ports]] · 4

## Lo usan
- [[Backend · container]] · 3

## Archivos
- `backend/app/infrastructure/llm/claude_code_adapter.py` · 234
- `backend/app/infrastructure/llm/anthropic_adapter.py` · 222
- `backend/app/infrastructure/llm/prompts.py` · 201
- `backend/app/infrastructure/llm/response_parser.py` · 104
- `backend/app/infrastructure/llm/provider_resolver.py` · 75
- `backend/app/infrastructure/llm/__init__.py` · 0
