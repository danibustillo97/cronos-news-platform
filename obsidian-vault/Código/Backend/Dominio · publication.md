---
tipo: módulo
capa: Backend
ruta: backend/app/domain/publication
archivos: 2
lineas: 46
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Dominio · publication

> PUBLICATION -- the real, stable boundary between Editorial and anything downstream of a published article (Studio, eventually; nothing today). This is the ONLY thing a downstream consumer is meant to depend on -- never Story, never Artifact, never Discovery. Not a new domain invented for its own sake: app/domain/news/entities.py already documents this split explicitly -- `News.legacy_web_status` "belongs to the PUBLI

Capa: [[Backend]] · 2 archivos · 46 líneas · 0 pruebas

Parte de: [[Publicación]]

## Depende de
- [[Dominio · shared]] · 1

## Lo usan
- [[Dominio · ports]] · 1
- [[API · aplicación]] · 1
- [[Infra · persistence]] · 1
- [[Caso de uso · published_content]] · 1

## Archivos
- `backend/app/domain/publication/entities.py` · 46
- `backend/app/domain/publication/__init__.py` · 0
