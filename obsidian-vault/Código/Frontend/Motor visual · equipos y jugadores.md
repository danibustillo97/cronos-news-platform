---
tipo: módulo
capa: Frontend
ruta: frontend/src/lib/visual-engine
archivos: 5
lineas: 698
pruebas: 3
generado: 2026-12-01
tags:
  - código
  - frontend
---

# Motor visual · equipos y jugadores

> Real crests and official colours for the article visuals. The directory comes from the backend (/api/sports/teams, ESPN data: 360+ clubs and national teams). Nothing here is invented: a team we can't recognise keeps the article's palette and no crest. - findTeams(text): teams named in a headline, in order (side A, side B). - matchTeam(name): the team behind a visual's side name ("Millonarios"). - teamTone(team): a pa

Capa: [[Frontend]] · 5 archivos · 698 líneas · 3 pruebas

Parte de: [[Motor visual NEXUS]] · [[Fichas y duelos de jugadores]]

## Depende de
- [[Motor visual · núcleo]] · 2
- [[Studio · lab]] · 1

## Llama a la API
- [[API · players]] · 2
- [[API · sports]] · 1

## Lo usan
- [[Editorial · blocks]] · 5
- [[Editorial · reels]] · 3
- [[Componentes · news]] · 2
- [[Editorial · cover]] · 1

## Archivos
- `frontend/src/lib/visual-engine/teams.ts` · 318
- `frontend/src/lib/visual-engine/cutout.ts` · 263
- `frontend/src/lib/visual-engine/players.ts` · 55
- `frontend/src/lib/visual-engine/useTeams.ts` · 41
- `frontend/src/lib/visual-engine/refresh.ts` · 21
