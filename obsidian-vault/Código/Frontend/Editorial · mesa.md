---
tipo: módulo
capa: Frontend
ruta: frontend/src/components/admin/Editorial
archivos: 33
lineas: 4393
pruebas: 9
generado: 2026-12-01
tags:
  - código
  - frontend
---

# Editorial · mesa

> Revisión -- the real editorial workspace where a human finishes what Artifact produced. The queue and document remain visible together on desktop; review and SEO tools open on demand so writing has more space. On mobile the queue and editor switch screens. The queue is REVIEW_REQUIRED ∪ VALIDATED -- both genuinely need a human (REVIEW_REQUIRED because automated checks failed, VALIDATED because no human has approved i

Capa: [[Frontend]] · 33 archivos · 4.393 líneas · 9 pruebas

Parte de: [[Publicación]]

## Depende de
- [[Studio · lab]] · 12
- [[Editorial · ads]] · 1
- [[Editorial · polls]] · 1
- [[Editorial · capsules]] · 1
- [[lib · Medios e imágenes]] · 1
- [[lib · Sesión, Supabase y seguridad]] · 1
- [[Editorial · blocks]] · 1

## Llama a la API
- [[API · artifacts]] · 28
- [[API · editorial]] · 4
- [[API · settings]] · 3
- [[API · discovery]] · 3
- [[API · categories]] · 2
- [[API · artifact_providers]] · 1

## Lo usan
- [[Editorial · blocks]] · 2
- [[Página · admin]] · 1

## Archivos
- `frontend/src/components/admin/Editorial/RevisionWorkspace.tsx` · 918
- `frontend/src/components/admin/Editorial/EditorialBoard.tsx` · 584
- `frontend/src/components/admin/Editorial/RevisionInspector.tsx` · 484
- `frontend/src/components/admin/Editorial/ContentSetup.tsx` · 285
- `frontend/src/components/admin/Editorial/AutomationModeToggle.tsx` · 215
- `frontend/src/components/admin/Editorial/ArtifactDrawer.tsx` · 201
- `frontend/src/components/admin/Editorial/ProviderPickerModal.tsx` · 180
- `frontend/src/components/admin/Editorial/MediaRequirementBlock.tsx` · 161
- `frontend/src/components/admin/Editorial/ClaimResolutionSuggestion.tsx` · 110
- `frontend/src/components/admin/Editorial/autosave.ts` · 109
- `frontend/src/components/admin/Editorial/ResearchPanel.tsx` · 107
- `frontend/src/components/admin/Editorial/warningMessages.ts` · 93
- `frontend/src/components/admin/Editorial/ArtifactQueueRow.tsx` · 92
- `frontend/src/components/admin/Editorial/ClaimCard.tsx` · 92
- `frontend/src/components/admin/Editorial/SeoFixSuggestion.tsx` · 72
- `frontend/src/components/admin/Editorial/statusMeta.ts` · 71
- `frontend/src/components/admin/Editorial/pollJob.ts` · 63
- `frontend/src/components/admin/Editorial/ArchivedDrawer.tsx` · 62
- `frontend/src/components/admin/Editorial/draftBackup.ts` · 61
- `frontend/src/components/admin/Editorial/useMediaGeneration.ts` · 60
- `frontend/src/components/admin/Editorial/useSeoFixProposal.ts` · 52
- `frontend/src/components/admin/Editorial/research.ts` · 48
- `frontend/src/components/admin/Editorial/SeoFixProposalCard.tsx` · 48
- `frontend/src/components/admin/Editorial/EditorialStatus.tsx` · 46
- `frontend/src/components/admin/Editorial/newsQuery.ts` · 39
- … y 8 más
