---
tipo: módulo
capa: Frontend
ruta: frontend/src/components/admin/Editorial/blocks
archivos: 20
lineas: 5754
pruebas: 11
generado: 2026-12-01
tags:
  - código
  - frontend
---

# Editorial · blocks

> Block editor that IS the portal page. Same markup and classes as components/news/ArticleContent.tsx (header grid, 3:2 cover, body grid with share rail + sidebar, `.article-content` typography, drop cap), so what you type is exactly what readers will see. Content is still saved as the HTML the portal renders (blockModel.serialize).

Capa: [[Frontend]] · 20 archivos · 5.754 líneas · 11 pruebas

Parte de: [[Motor visual NEXUS]] · [[Reel Engine]] · [[Fichas y duelos de jugadores]] · [[Prompt editorial de IA]] · [[Publicación]]

## Depende de
- [[Motor visual · núcleo]] · 8
- [[Motor visual · inteligencia editorial]] · 8
- [[Motor visual · equipos y jugadores]] · 5
- [[Studio · lab]] · 3
- [[lib · Utilidades]] · 3
- [[Editorial · mesa]] · 2
- [[Editorial · capsules]] · 2
- [[lib · Jugadores]] · 1
- [[Editorial · reels]] · 1
- [[Editorial · cover]] · 1
- [[Motor visual · lector interactivo]] · 1

## Llama a la API
- [[API · editorial]] · 3
- [[API · players]] · 2
- [[API · settings]] · 1

## Lo usan
- [[Editorial · reels]] · 9
- [[Página · og]] · 2
- [[Editorial · mesa]] · 1

## Archivos
- `frontend/src/components/admin/Editorial/blocks/PortalBlockEditor.tsx` · 1812
- `frontend/src/components/admin/Editorial/blocks/markdown.ts` · 508
- `frontend/src/components/admin/Editorial/blocks/imagePrompt.ts` · 474
- `frontend/src/components/admin/Editorial/blocks/VisualStudio.tsx` · 370
- `frontend/src/components/admin/Editorial/blocks/seoFixes.ts` · 340
- `frontend/src/components/admin/Editorial/blocks/reelStory.ts` · 319
- `frontend/src/components/admin/Editorial/blocks/seo.ts` · 310
- `frontend/src/components/admin/Editorial/blocks/SeoPanel.tsx` · 271
- `frontend/src/components/admin/Editorial/blocks/blockModel.ts` · 229
- `frontend/src/components/admin/Editorial/blocks/editing.tsx` · 170
- `frontend/src/components/admin/Editorial/blocks/mobile.tsx` · 152
- `frontend/src/components/admin/Editorial/blocks/PlayerDataPicker.tsx` · 132
- `frontend/src/components/admin/Editorial/blocks/rewrite.ts` · 131
- `frontend/src/components/admin/Editorial/blocks/VisualAdvisor.tsx` · 129
- `frontend/src/components/admin/Editorial/blocks/reelPrompt.ts` · 113
- `frontend/src/components/admin/Editorial/blocks/reel.ts` · 91
- `frontend/src/components/admin/Editorial/blocks/PlayerPhotoPicker.tsx` · 71
- `frontend/src/components/admin/Editorial/blocks/FichaPhotoButton.tsx` · 62
- `frontend/src/components/admin/Editorial/blocks/categorySuggest.ts` · 46
- `frontend/src/components/admin/Editorial/blocks/visuals.ts` · 24
