---
tipo: módulo
capa: Backend
ruta: backend/app/domain/asset
archivos: 2
lineas: 95
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Dominio · asset

> ASSET bounded context — a generated/sourced media file with provenance. Files live in storage (today: LAB's local export dir; tomorrow: Supabase Storage) — the domain only ever holds a reference, never a raw path exposed to the frontend.

Capa: [[Backend]] · 2 archivos · 95 líneas · 0 pruebas

## Depende de
- [[Dominio · shared]] · 2

## Lo usan
- [[Infra · media]] · 2
- [[Dominio · ports]] · 1
- [[API · aplicación]] · 1
- [[Infra · persistence]] · 1
- [[Caso de uso · media_generation]] · 1

## Archivos
- `backend/app/domain/asset/entities.py` · 95
- `backend/app/domain/asset/__init__.py` · 0
