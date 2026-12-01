// NEXUS Visual Engine — public entry. Importing it registers every kind.
export * from "./core";
import "./kinds/classic";
import "./kinds/evolucion";
import "./kinds/flujo";
import "./kinds/campo";
import "./kinds/distribucion";
import "./kinds/alineacion";
import "./kinds/radar";
import "./kinds/ficha";
import "./kinds/historial";
import "./kinds/progreso";
import "./kinds/calendario";
import "./kinds/trivia";
import "./kinds/estadistica";
import "./kinds/itinerario";
import "./kinds/estadio";
export { lineup, formation, type LineupLine, type LineupPlayer } from "./kinds/alineacion";
export { radar, type RadarData } from "./kinds/radar";
export { fichaParts, withFichaPhoto } from "./kinds/ficha";
export { h2h, type H2HMatch } from "./kinds/historial";
export { progress } from "./kinds/progreso";
export { fixtures, type Fixture } from "./kinds/calendario";
export { quiz } from "./kinds/trivia";
export { compareRows, duelProfile, perGameRows, withDuelPhoto, formTokens, scoreboard, tableParts, PROFILE_ROW, type CompareRow, type DuelSide, type FormResult, type Scoreboard } from "./kinds/classic";
export { evolution, xAt, yAt, type Evolution } from "./kinds/evolucion";
export { flow, flowFinal, minuteOf, eventType, type FlowEvent, type FlowEventType } from "./kinds/flujo";
export { pitchEvents, pitchType, zones, type PitchEvent, type PitchType } from "./kinds/campo";
export { shares } from "./kinds/distribucion";
export { xgRace, percentileRows, tierOf, probabilities, scatter, type XgRace, type XgShot, type Tier, type Probabilities, type Outcome, type Scatter, type ScatterPoint } from "./kinds/estadistica";
export { itinerary, parseWhen, clock12, type ItineraryEvent } from "./kinds/itinerario";
export { stadium, type StadiumFacts } from "./kinds/estadio";
export { validateVisual, validateVisuals, isBlockingVisualIssue, type VisualIssue } from "./validate";
export { articleStyle, paragraphsOfHtml, SKIN_LABEL, type ArticleStyle, type Skin } from "./style";

export { validateTeamEntities, validateCompetitionEntities, playerNamesInVisual, exactEntityName, type EntityIssue, type CompetitionRef } from "./entities";

export { TeamDirectory, loadTeams, type Team, type TeamTone } from "./teams";
