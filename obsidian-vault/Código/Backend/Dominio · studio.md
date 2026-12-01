---
tipo: módulo
capa: Backend
ruta: backend/app/domain/studio
archivos: 3
lineas: 351
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Dominio · studio

> Template system as DATA (section 19) -- never a hardcoded component per plantilla. A Template owns one or more TemplateVersion snapshots; a StudioProject always records which version it was built with (`template_id` + the version baked into `Template.latest_version` at the moment `CreateStudioProject` runs is copied nowhere -- the frontend resolves `template_id` against whatever `GET /api/studio/templates` currently 

Capa: [[Backend]] · 3 archivos · 351 líneas · 0 pruebas

## Depende de
- [[Dominio · shared]] · 1

## Lo usan
- [[API · aplicación]] · 2
- [[API · studio]] · 2
- [[Caso de uso · studio]] · 2
- [[Dominio · ports]] · 1
- [[Infra · persistence]] · 1

## Archivos
- `backend/app/domain/studio/templates.py` · 184
- `backend/app/domain/studio/entities.py` · 167
- `backend/app/domain/studio/__init__.py` · 0
