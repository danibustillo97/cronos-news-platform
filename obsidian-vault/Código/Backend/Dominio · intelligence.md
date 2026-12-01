---
tipo: módulo
capa: Backend
ruta: backend/app/domain/intelligence
archivos: 2
lineas: 149
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Dominio · intelligence

> INTELLIGENCE bounded context — the conceptual capabilities LAB provides, modeled as their own typed value objects (never a single JSON blob). Each one is produced by its own capability port and persisted as its own `story_intelligence` row (kind + payload), so the domain always knows which capability produced what, distinctly.

Capa: [[Backend]] · 2 archivos · 149 líneas · 0 pruebas

## Lo usan
- [[Infra · lab]] · 9
- [[Dominio · ports]] · 1
- [[Infra · persistence]] · 1

## Archivos
- `backend/app/domain/intelligence/entities.py` · 149
- `backend/app/domain/intelligence/__init__.py` · 0
