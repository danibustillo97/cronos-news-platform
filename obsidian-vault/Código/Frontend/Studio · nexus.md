---
tipo: módulo
capa: Frontend
ruta: frontend/src/studio/nexus
archivos: 3
lineas: 239
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - frontend
---

# Studio · nexus

> Estado real de un StudioProject + undo/redo + autosave -- NO toca studio/orchestration/useStudio.ts (el editor viejo, con su propio modelo ScriptSegment[] incompatible). Undo/redo es un historial real de snapshots de `scenes` en memoria (nunca falso -- cada entrada es un estado real que existió); el autosave hace PATCH con debounce, mismo espíritu que el autosave de Revisión (UpdateArtifact).

Capa: [[Frontend]] · 3 archivos · 239 líneas · 0 pruebas

## Depende de
- [[Studio · lab]] · 2
- [[Tipos compartidos]] · 2

## Llama a la API
- [[API · studio]] · 7
- [[API · artifacts]] · 2
- [[API · categories]] · 1

## Lo usan
- [[Admin · NexusStudio]] · 6

## Archivos
- `frontend/src/studio/nexus/useNexusStudioProject.ts` · 129
- `frontend/src/studio/nexus/api.ts` · 80
- `frontend/src/studio/nexus/useCategoryNames.ts` · 30
