---
tipo: módulo
capa: Backend
ruta: backend/app/domain/composition
archivos: 2
lineas: 101
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Dominio · composition

> COMPOSITION bounded context — a concrete, producible piece of content. A Story can own many Compositions (one Reel, one Article, one Carousel...); each is built from the typed Intelligence value objects by the ProduceStory use case, never by dumping raw LAB artifacts into a generic property.

Capa: [[Backend]] · 2 archivos · 101 líneas · 0 pruebas

## Depende de
- [[Dominio · shared]] · 2

## Lo usan
- [[Dominio · ports]] · 1
- [[API · aplicación]] · 1
- [[Infra · persistence]] · 1
- [[Dominio · timeline]] · 1
- [[Caso de uso · get_story_workspace]] · 1
- [[Caso de uso · produce_story]] · 1
- [[Caso de uso · quick_reel]] · 1
- [[Caso de uso · review_composition]] · 1

## Archivos
- `backend/app/domain/composition/entities.py` · 101
- `backend/app/domain/composition/__init__.py` · 0
