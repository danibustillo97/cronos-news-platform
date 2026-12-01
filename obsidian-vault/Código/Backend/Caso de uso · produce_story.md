---
tipo: módulo
capa: Backend
ruta: backend/app/application/use_cases
archivos: 1
lineas: 243
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Caso de uso · produce_story

> ProduceStory — the central orchestrator: Story -> [capability ports, each called and persisted separately] -> Composition. This is the concrete answer to "LAB capabilities redistributed as ports, not one JSON dump." Dependency direction: this module imports ONLY app.domain.* — never a concrete infrastructure adapter. Adapters are injected by the composition root (app/container.py).

Capa: [[Backend]] · 1 archivos · 243 líneas · 0 pruebas

## Depende de
- [[Dominio · shared]] · 2
- [[Dominio · story]] · 1
- [[Dominio · production]] · 1
- [[Dominio · composition]] · 1
- [[Dominio · ports]] · 1

## Lo usan
- [[Backend · container]] · 1
- [[API · stories]] · 1

## Archivos
- `backend/app/application/use_cases/produce_story.py` · 243
