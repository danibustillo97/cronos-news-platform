"use client";

// Reel Studio: write the script, hear it narrated by an AI voice, pick the
// music, and watch the exact reel play before exporting it. Everything is
// drawn live by the Reel Engine (plan → draw → mix), so the preview is the
// video, frame for frame.

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowDown, ArrowUp, BarChart3, Captions, Clapperboard, ClipboardPaste, Clock, Copy, Download, ImageIcon, Loader2, Mic, Music2,
  Plus, RotateCcw, Trash2, Upload, X,
} from "lucide-react";
import { uploadImage } from "../blocks/editing";
import type { ParsedReel, ReelSlide } from "../blocks/markdown";
import { REEL_MAX_SLIDES, type Sponsor } from "../blocks/reel";
import {
  BEAT_LABEL, buildStoryReel, chartLabel, classifyStory, moodForStory, platformCaptions, STORY_LABEL,
  type Beat, type PlatformCaptions, type StoryInput, type StoryType,
} from "../blocks/reelStory";
import { downloadBlob, slugify } from "../capsules/reelVideo";
import { decodeTrack, INTENSITIES, MOODS, type Intensity, type MusicMood, type ReelAudio } from "../capsules/reelMusic";
import { sideTones, type Team } from "@/lib/visual-engine/teams";
import { useTeamDirectory } from "@/lib/visual-engine/useTeams";
import CrestPicker from "./CrestPicker";
import { buildPlan, planSrt, playersIn, BRAND, type ReelMode, type ReelStory, type ReelTeam, type VoiceClip } from "./plan";
import { readStory, type StoryContext } from "@/lib/visual-engine/intel";
import { plainText } from "../blocks/blockModel";
import { findPlayer } from "@/lib/visual-engine/players";
import { fichaParts, visualFromSource, validateVisual, isBlockingVisualIssue, validateTeamEntities, validateCompetitionEntities, playerNamesInVisual, exactEntityName, duelProfile, type CompetitionRef } from "@/lib/visual-engine";
import { apiUrl } from "@/studio/lab/api-client";
import { drawFrame, H, hasNativeChart, planImages, W } from "./draw";
import { DEFAULT_VOICE, FALLBACK_VOICES, ImageAssets, listVoices, loadAssets, narrate, type MixOptions, type VoiceOption } from "./media";
import { exportFormat, recordReel } from "./record";
import { PLATFORM_ORDER, PLATFORMS, publishChecks, type Platform, type Target } from "./platforms";
import ReelPlayer from "./ReelPlayer";
import { buildReelBackgroundsPrompt, type ImageModel } from "../blocks/imagePrompt";
import { buildReelPrompt } from "../blocks/reelPrompt";
import { parseReelScript } from "../blocks/markdown";
import { useReelMix } from "./useMix";

const SPONSOR_KEY = "nexus.reel.sponsor";
const VOICE_KEY = "nexus.reel.voice";
const LEXICON_KEY = "nexus.reel.lexicon";

function loadSponsor(): Sponsor {
  try {
    const saved = JSON.parse(localStorage.getItem(SPONSOR_KEY) || "null");
    if (saved && typeof saved.name === "string") return { name: saved.name, logo: typeof saved.logo === "string" ? saved.logo : null };
  } catch { /* ignore */ }
  return { name: "", logo: null };
}

const TARGET_KEY = "nexus.reel.target";

/** The label on the reel, from what the story is. */
const CONTEXT_CHIP: Partial<Record<StoryContext, string>> = {
  mercado: "RUMOR", fichaje: "FICHAJE", final: "FINAL", cronica: "RESULTADO", previa: "PREVIA", lesion: "LESIÓN",
  record: "RÉCORD", polemica: "POLÉMICA", clasificacion: "LA TABLA", trayectoria: "PERFIL", declaraciones: "DECLARACIONES",
  historica: "COMPARACIÓN", tactica: "ANÁLISIS",
};

/** Team colours must glow on the dark reel stage: lift the dark ones. */
function forStage(hex: string): string {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  let [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const lum = () => (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  for (let i = 0; i < 10 && lum() < 0.42; i += 1) { r += (255 - r) * 0.18; g += (255 - g) * 0.18; b += (255 - b) * 0.18; }
  return `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
}

export default function ReelStudio({ initial, fromAi, images, charts, story, artifactId, teams: detectedTeams, onClose }: {
  initial: ParsedReel; fromAi: boolean; images: string[]; charts: string[]; story: StoryInput; artifactId: string;
  /** Teams of the story (crests + colours), from the editor's team directory. */
  teams: Team[];
  onClose: (edited: ParsedReel | null) => void;
}) {
  const autoType = useMemo(() => classifyStory(story), [story]);
  const [storyType, setStoryType] = useState<StoryType>(autoType);
  const [slides, setSlides] = useState<ReelSlide[]>(initial.slides);
  const [entityDirectoryChecks, setEntityDirectoryChecks] = useState<Record<number, { level: "error" | "warn"; text: string }[]>>({});
  const [captions, setCaptions] = useState<PlatformCaptions>(() => ({ ...platformCaptions(story, autoType), ...(initial.caption ? { tiktok: initial.caption } : {}) }));
  const [platform, setPlatform] = useState<Platform>("tiktok");
  // Where it will be published: one app (more room) or all of them (common safe area).
  const [target, setTarget] = useState<Target>("todas");
  const [format, setFormat] = useState<"mp4" | "webm" | null>(null);
  const [selected, setSelected] = useState(0);
  const [edited, setEdited] = useState(false);
  const [sponsorOn, setSponsorOn] = useState(false);
  const [sponsor, setSponsor] = useState<Sponsor>({ name: "", logo: null });
  const [logoBusy, setLogoBusy] = useState(false);
  const logoRef = useRef<HTMLInputElement>(null);
  const autoMood = useMemo(() => moodForStory(storyType, story), [storyType, story]);
  const [music, setMusic] = useState<MusicMood | "none" | "file">(autoMood);
  const [intensity, setIntensity] = useState<Intensity>("normal");
  const [volume, setVolume] = useState(0.9);
  const [track, setTrack] = useState<{ name: string; buffer: AudioBuffer } | null>(null);
  const trackRef = useRef<HTMLInputElement>(null);
  const [voiceOn, setVoiceOn] = useState(true);
  const [voiceId, setVoiceId] = useState(DEFAULT_VOICE);
  const [rate, setRate] = useState(-4);
  const [voiceList, setVoiceList] = useState<VoiceOption[]>(FALLBACK_VOICES);
  const [voices, setVoices] = useState<(VoiceClip | null)[]>([]);
  const [voiceBusy, setVoiceBusy] = useState<string | null>(null);
  // The editor's pronunciations ("Mier" -> "Míer"), on top of the built-in lexicon. Remembered.
  const [lexicon, setLexicon] = useState<Record<string, string>>({});
  const [lexWritten, setLexWritten] = useState("");
  const [lexSaid, setLexSaid] = useState("");
  const [assets, setAssets] = useState(() => new ImageAssets(new Map()));
  const [progress, setProgress] = useState<number | null>(null);
  // Backgrounds uploaded in the studio (AI series or real photos), offered to every scene.
  const [extraImages, setExtraImages] = useState<string[]>([]);
  const [bgBusy, setBgBusy] = useState<number | null>(null);
  const bgFileRef = useRef<HTMLInputElement>(null);
  const bgTarget = useRef<number>(0);

  useEffect(() => {
    const saved = loadSponsor();
    setSponsor(saved);
    setSponsorOn(!!(saved.name || saved.logo));
    try { const v = localStorage.getItem(VOICE_KEY); if (v) setVoiceId(v); } catch { /* ignore */ }
    try { const l = JSON.parse(localStorage.getItem(LEXICON_KEY) || "null"); if (l && typeof l === "object") setLexicon(l); } catch { /* ignore */ }
    void listVoices().then(setVoiceList);
    try { const t = localStorage.getItem(TARGET_KEY) as Target | null; if (t && (t === "todas" || t in PLATFORMS)) setTarget(t); } catch { /* ignore */ }
    setFormat(exportFormat());
  }, []);

  // ── Plan ──
  // Crests the editor fixed by hand (undefined = automatic, null = no crest).
  const [pick, setPick] = useState<{ a?: Team | null; b?: Team | null; from?: Team | null; to?: Team | null }>({});
  const teams = useMemo(
    () => [pick.a === undefined ? detectedTeams[0] ?? null : pick.a, pick.b === undefined ? detectedTeams[1] ?? null : pick.b].filter((t): t is Team => !!t),
    [pick.a, pick.b, detectedTeams],
  );
  const reelTeams = useMemo<ReelTeam[]>(() => teams.slice(0, 2).map((t) => ({ id: t.id, name: t.name, short: t.short || t.name, crest: t.logo, color: t.color ?? "#444" })), [teams]);
  const palette = useMemo(() => {
    const [a, b] = sideTones(teams[0] ?? null, teams[1] ?? null);
    return { a: a ? forStage(a.fill) : BRAND.a, b: b ? forStage(b.fill) : BRAND.b };
  }, [teams]);
  const activeSponsor = sponsorOn ? sponsor : null;
  // Official crests for every team a chart names (tables, rankings, streaks, head-to-head).
  const directory = useTeamDirectory();
  const crestFor = useMemo(() => (name: string): ReelTeam | null => {
    const t = directory?.match(name);
    return t?.logo ? { id: t.id, name: t.name, short: t.short || t.name, crest: t.logo, color: t.color ?? "#444" } : null;
  }, [directory]);
  // What the story IS decides how the reel frames it (same reading as the newsroom prompt):
  // a rumour about Vergara is about Vergara and his route Racing → Junior, never "Racing vs Junior".
  const framing = useMemo(() => {
    const paragraphs = story.blocks.filter((b) => b.type === "paragraph").map((b) => plainText((b as { html: string }).html));
    const read = readStory({ title: story.title, excerpt: story.excerpt, paragraphs });
    const mode: ReelMode = ["cronica", "previa", "final"].includes(read.context) ? "partido"
      : read.context === "mercado" || read.context === "fichaje" ? "traspaso" : "protagonista";
    const fichaSource = [...slides.map((sl) => sl.chart), ...charts].find((c) => c && /^:::\s*ficha/i.test(c));
    const ficha = fichaSource ? visualFromSource(fichaSource) : null;
    const parts = ficha ? fichaParts(ficha) : null;
    const asReel = (t: Team | null): ReelTeam | null => (t?.logo ? { id: t.id, name: t.name, short: t.short || t.name, crest: t.logo, color: t.color ?? "#444" } : null);
    // Route: the ficha's club is where he plays now; the other club of the story is where he would go.
    const autoFrom = parts?.club ? directory?.match(parts.club) ?? null : teams[1] ?? null;
    const fromT = pick.from === undefined ? autoFrom : pick.from;
    const toT = pick.to === undefined ? teams.find((t) => t.id !== autoFrom?.id) ?? null : pick.to;
    return {
      context: read.context, mode,
      player: ficha?.title ? { name: ficha.title.trim(), photo: parts?.photo ?? null } : null,
      from: fromT, to: toT, route: mode === "traspaso" ? { from: asReel(fromT), to: asReel(toT) } : null,
    };
  }, [story, slides, charts, teams, directory, pick.from, pick.to]);
  const chip = CONTEXT_CHIP[framing.context] ?? STORY_LABEL[storyType];
  const reelStory = useMemo<ReelStory>(() => ({ mode: framing.mode, player: framing.player, route: framing.route }), [framing]);
  const photos = useMemo(() => images.filter((u) => /^https:\/\//.test(u)), [images]);
  // Real headshots for the players in fichas and comparisons (players API, cached per session).
  const playerNames = useMemo(() => playersIn(slides.map((sl) => ({ visual: sl.chart ? visualFromSource(sl.chart) : null }))).join(""), [slides]);
  const [faces, setFaces] = useState<Record<string, string>>({});
  useEffect(() => {
    let alive = true;
    const names = playerNames ? playerNames.split("") : [];
    void Promise.all(names.map(async (n) => [n, (await findPlayer(apiUrl, n))?.image ?? null] as const)).then((found) => {
      if (!alive) return;
      const next = Object.fromEntries(found.filter(([, img]) => !!img)) as Record<string, string>;
      setFaces((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    });
    return () => { alive = false; };
  }, [playerNames]);
  const backgrounds = useMemo(() => [...new Set([...images, ...extraImages])], [images, extraImages]);
  // A transfer wears the destination club's colours.
  const reelPalette = useMemo(() => {
    if (framing.mode !== "traspaso" || !framing.to) return palette;
    const [a, b] = sideTones(framing.to, framing.from);
    return { a: a ? forStage(a.fill) : palette.a, b: b ? forStage(b.fill) : palette.b };
  }, [framing, palette]);
  const base = useMemo(() => buildPlan({ slides, photos, chip, teams: reelTeams, palette: reelPalette, sponsor: activeSponsor, target, crestFor, faces, story: reelStory }), [slides, photos, chip, reelTeams, reelPalette, activeSponsor, target, crestFor, faces, reelStory]);
  const narrations = useMemo(() => base.scenes.map((s) => s.narration), [base]);
  const narrationKey = narrations.join("\u0001");

  // AI voice: re-narrate 0.8 s after the last edit (each clip is cached, so only changed scenes cost).
  useEffect(() => {
    if (!voiceOn) { setVoices([]); setVoiceBusy(null); return; }
    let alive = true;
    const timer = setTimeout(() => {
      setVoiceBusy("Narrando con voz IA…");
      void narrate(narrations, voiceId, rate, lexicon, (done, total) => { if (alive) setVoiceBusy(`Narrando con voz IA ${done}/${total}…`); }).then(({ clips, error }) => {
        if (!alive) return;
        setVoices(clips);
        setVoiceBusy(null);
        if (error) toast.error("Voz IA", { description: error });
      });
    }, 800);
    return () => { alive = false; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [narrationKey, voiceId, rate, voiceOn, JSON.stringify(lexicon)]);

  const plan = useMemo(() => buildPlan({ slides, photos, chip, teams: reelTeams, palette: reelPalette, sponsor: activeSponsor, voices: voiceOn ? voices : [], target, crestFor, faces, story: reelStory }), [slides, photos, chip, reelTeams, reelPalette, activeSponsor, voices, voiceOn, target, crestFor, faces, reelStory]);
  const entitySourceKey = plan.scenes.map((scene) => scene.chartSource ?? "").join("|");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    let alive = true;
    setEntityDirectoryChecks({});
    const scenes = plan.scenes.map((scene, index) => ({ scene, index })).filter(({ scene }) => !!scene.visual);
    if (!scenes.length) { setEntityDirectoryChecks({}); return () => { alive = false; }; }
    void (async () => {
      const [competitionResponse, playerResults] = await Promise.all([
        fetch(apiUrl("/api/sports/competitions")).then((r) => r.ok ? r.json() as Promise<CompetitionRef[]> : null).catch(() => null),
        Promise.all([...new Set(scenes.flatMap(({ scene }) => playerNamesInVisual(scene.visual!)))].map(async (name) => {
          try {
            const response = await fetch(apiUrl("/api/players/search?q=" + encodeURIComponent(name) + "&limit=8"));
            if (!response.ok) return [name, null] as const;
            const payload = await response.json() as { players?: { name: string; team?: string | null }[] };
            const exact = (payload.players ?? []).find((player) => exactEntityName(player.name, name));
            return [name, exact ?? null] as const;
          } catch { return [name, null] as const; }
        })),
      ]);
      if (!alive) return;
      const playerMap = new Map(playerResults);
      const next: Record<number, { level: "error" | "warn"; text: string }[]> = {};
      for (const { scene, index } of scenes) {
        const visual = scene.visual!;
        const issues = [
          ...(directory ? validateTeamEntities(visual, directory) : []),
          ...(competitionResponse ? validateCompetitionEntities(visual, competitionResponse) : []),
        ].map((issue) => ({ level: issue.level, text: "Escena " + (index + 1) + ": " + issue.message }));
        const playerNames = playerNamesInVisual(visual);
        const declaredClubs = visual.kind === "ficha"
          ? [fichaParts(visual).club]
          : visual.kind === "comparativa" ? (duelProfile(visual)?.map((side) => side.club) ?? []) : [];
        playerNames.forEach((name, sideIndex) => {
          const player = playerMap.get(name);
          if (!player) {
            issues.push({ level: "warn", text: "Escena " + (index + 1) + ": «" + name + "» no tuvo una coincidencia exacta en el directorio de jugadores. Verifica identidad y escritura; no se sustituirá por un homónimo." });
            return;
          }
          const declared = declaredClubs[sideIndex];
          if (declared && player.team && directory) {
            const expectedTeam = directory.match(declared);
            const resolvedTeam = directory.match(player.team);
            if (expectedTeam && resolvedTeam && expectedTeam.id !== resolvedTeam.id) {
              issues.push({ level: "warn", text: "Escena " + (index + 1) + ": el club declarado para " + name + " («" + declared + "») difiere del club que devuelve el directorio de jugadores («" + player.team + "»). Comprueba la temporada y la fecha del dato." });
            }
          }
        });
        if (issues.length) next[index] = issues;
      }
      setEntityDirectoryChecks(next);
    })();
    return () => { alive = false; };
  }, [entitySourceKey, directory]);
  const imageKey = planImages(plan).join("|");
  useEffect(() => {
    let alive = true;
    void loadAssets(planImages(plan), assets).then((a) => { if (alive) setAssets(a); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageKey]);

  const audio: ReelAudio = music === "none" ? null : music === "file" ? (track ? { buffer: track.buffer } : null) : { mood: music };
  const mix = useMemo<MixOptions>(() => ({ music: audio, musicOptions: { volume, intensity }, sfx: true }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [music, track, volume, intensity]);
  // Music + voice + effects rendered once into a single track (smooth playback, identical export).
  const { buffer: mixBuffer, rendering } = useReelMix(plan, mix, !voiceBusy);
  const busy = voiceBusy ?? (rendering ? "Mezclando música y voz…" : null);

  // ── Editing ──
  const mutate = (next: (prev: ReelSlide[]) => ReelSlide[]) => { setEdited(true); setSlides(next); };
  const patch = (i: number, p: Partial<ReelSlide>) => mutate((prev) => prev.map((s, k) => (k === i ? { ...s, ...p } : s)));
  const move = (i: number, dir: -1 | 1) => mutate((prev) => {
    const j = i + dir;
    if (j < 0 || j >= prev.length) return prev;
    const copy = [...prev];
    [copy[i], copy[j]] = [copy[j], copy[i]];
    setSelected(j);
    return copy;
  });
  const regenerate = (type: StoryType) => {
    const reel = buildStoryReel(story, type);
    setStoryType(type);
    setSlides(reel.slides);
    setCaptions(platformCaptions(story, type));
    setMusic((m) => (m === "none" || m === "file" ? m : moodForStory(type, story)));
    setSelected(0);
    setEdited(true);
  };
  const saveSponsor = (next: Sponsor) => {
    setSponsor(next);
    try { localStorage.setItem(SPONSOR_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  };
  const uploadLogo = async (file: File) => {
    setLogoBusy(true);
    try { saveSponsor({ ...sponsor, logo: await uploadImage(artifactId, file) }); } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo subir el logo");
    } finally { setLogoBusy(false); }
  };
  const loadTrack = async (file: File) => {
    try { setTrack({ name: file.name, buffer: await decodeTrack(file) }); setMusic("file"); } catch {
      toast.error("No pude leer ese audio. Usa MP3, WAV, M4A u OGG.");
    }
  };
  const saveLexicon = (next: Record<string, string>) => {
    setLexicon(next);
    try { localStorage.setItem(LEXICON_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  };
  const addPronunciation = () => {
    const w = lexWritten.trim(); const said = lexSaid.trim();
    if (!w || !said) return;
    saveLexicon({ ...lexicon, [w]: said });
    setLexWritten(""); setLexSaid("");
  };
  const pickTarget = (t: Target) => {
    setTarget(t);
    if (t !== "todas") setPlatform(t);
    try { localStorage.setItem(TARGET_KEY, t); } catch { /* ignore */ }
  };
  // Own backgrounds: uploaded to NEXUS storage (AI series, own photos) or local files. Anything else is a third-party photo.
  const foreignPhotos = plan.scenes.filter((sc) => sc.photo && !extraImages.includes(sc.photo) && !/\/storage\/v1\/object\/|^\/(?!\/)|^blob:|^data:/.test(sc.photo)).length;
  const semanticChecks = plan.scenes.flatMap((scene, index) => {
    if (scene.chartSource && !scene.visual) return [{ level: "error" as const, text: `Escena ${index + 1}: el gráfico no se puede interpretar; revisa su estructura.` }];
    const structural = scene.visual
      ? validateVisual(scene.visual).map((text) => ({ level: isBlockingVisualIssue(text) ? "error" as const : "warn" as const, text: `Escena ${index + 1}: ${text}` }))
      : [];
    return [...structural, ...(entityDirectoryChecks[index] ?? [])];
  });
  const checks = [...publishChecks(target, plan.total, format, { foreignPhotos, uploadedMusic: music === "file", aiVoice: voiceOn && voices.some((v) => v?.words.length) }), ...semanticChecks];
  const copyBackgroundPrompts = async (model: ImageModel) => {
    const textSlides = slides.map((sl, i) => ({ sl, i })).filter(({ sl }) => !sl.chart && sl.text.trim());
    const prompt = buildReelBackgroundsPrompt(
      { title: story.title, excerpt: story.excerpt, blocks: story.blocks, tags: story.tags, category: null, teams: teams.slice(0, 2).map((t) => ({ name: t.name, colors: [t.color, t.alt].filter((c): c is string => !!c) })) },
      textSlides.map(({ sl, i }) => ({ text: sl.text, role: i === 0 ? "gancho" : i === slides.length - 1 ? "cierre" : "texto" })),
      model,
    );
    await copy(prompt, model === "chatgpt" ? `Prompt de ${textSlides.length} fondos (ChatGPT)` : "Prompts de fondos (Midjourney)");
  };
  const uploadBackground = async (i: number, file: File) => {
    setBgBusy(i);
    try {
      const url = await uploadImage(artifactId, file);
      setExtraImages((list) => [...new Set([...list, url])]);
      patch(i, { image: url });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo subir el fondo");
    } finally { setBgBusy(null); }
  };
  const pickVoice = (id: string) => { setVoiceId(id); try { localStorage.setItem(VOICE_KEY, id); } catch { /* ignore */ } };
  const copy = async (text: string, what: string) => {
    try { await navigator.clipboard.writeText(text); toast.success(`${what} copiado`); } catch { toast.error("El navegador no dejó copiar."); }
  };  // The dedicated reel prompt (ChatGPT) and pasting its answer back as the script.
  const copyReelPrompt = async () => {
    const paragraphs = story.blocks.filter((b) => b.type === "paragraph").map((b) => plainText((b as { html: string }).html)).filter(Boolean);
    const protagonist = framing.player?.name ?? (framing.mode === "partido" && teams.length > 1 ? teams.map((t) => t.name).join(" vs ") : teams[0]?.name ?? null);
    const today = new Date().toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    await copy(buildReelPrompt({ title: story.title, excerpt: story.excerpt, paragraphs, charts, tags: story.tags, today, protagonist }), "Prompt del reel");
  };
  const pasteScript = async () => {
    let text = "";
    try { text = await navigator.clipboard.readText(); } catch { toast.error("El navegador no dejó leer el portapapeles."); return; }
    const reel = parseReelScript(text, charts);
    if (!reel) { toast.error("No encontré un guion: copia la respuesta de ChatGPT (líneas «1: …»)."); return; }
    setSlides(reel.slides);
    if (reel.caption) setCaptions((c) => ({ ...c, tiktok: reel.caption }));
    setSelected(0);
    setEdited(true);
    toast.success(`Guion pegado: ${reel.slides.length} diapositivas`);
  };


  // ── Export ──
  const name = slugify(story.title || slides[0]?.text || "reel");
  const exportVideo = async () => {
    if (busy) { toast.message("Espera a que termine la narración y la mezcla."); return; }
    if (checks.some((check) => check.level === "error")) { toast.error("No se puede exportar: corrige primero los errores de calidad de los gráficos."); return; }
    setProgress(0);
    try {
      const { blob, ext } = await recordReel(plan, assets, mixBuffer, setProgress);
      downloadBlob(blob, `reel-${name}${target === "todas" ? "" : `-${target}`}.${ext}`);
      toast.success("Video listo", { description: `${Math.round(plan.total)} s · ${voiceOn && voices.some(Boolean) ? "con voz IA" : "sin voz"} · ${audio ? "con música" : "sin música"}.` });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo crear el video", { duration: 10000 });
    } finally { setProgress(null); }
  };
  const frameBlob = (t: number) => new Promise<Blob>((resolve, reject) => {
    const canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) { reject(new Error("Canvas no disponible")); return; }
    drawFrame(ctx, plan, assets, t);
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo crear la imagen"))), "image/png");
  });
  const downloadCover = async () => {
    const hook = plan.scenes[0];
    downloadBlob(await frameBlob(hook ? Math.min(hook.duration - 0.2, 2.2) : 0), `reel-${name}-portada.png`);
    toast.success("Portada descargada");
  };
  const downloadImages = async () => {
    for (let i = 0; i < plan.scenes.length; i += 1) {
      const s = plan.scenes[i];
      downloadBlob(await frameBlob(s.start + s.duration - 0.45), `reel-${name}-${i + 1}.png`);
      await new Promise((r) => setTimeout(r, 150));
    }
    toast.success(`${plan.scenes.length} imágenes descargadas (carrusel).`);
  };
  const downloadSrt = () => {
    downloadBlob(new Blob([planSrt(plan)], { type: "application/x-subrip" }), `reel-${name}.srt`);
    toast.success("Subtítulos descargados (.srt)");
  };

  const close = () => onClose(edited ? { slides, caption: captions.tiktok } : null);
  const label = "text-[11px] font-semibold uppercase tracking-wide text-neutral-400";
  const chipBtn = (active: boolean) => `rounded-full px-2.5 py-1 text-xs font-medium transition ${active ? "bg-neutral-900 text-white" : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"}`;
  const unusedCharts = charts.filter((c) => !slides.some((s) => s.chart === c));
  const photoName = (url: string) => (images.includes(url) ? `Foto ${images.indexOf(url) + 1} de la nota` : `Fondo subido ${extraImages.indexOf(url) + 1}`);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 font-sans sm:items-center sm:p-4" onClick={close}>
      <div className="flex max-h-[96dvh] w-full max-w-6xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-h-[94vh] sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 px-5 py-3">
          <div className="min-w-0">
            <h3 className="flex items-center gap-2 text-base font-semibold text-neutral-900"><Clapperboard size={17} /> Reel Studio <span className="text-xs font-normal text-neutral-500">{plan.scenes.length} escenas · {Math.round(plan.total)} s · 9:16</span></h3>
            <p className="text-[12px] text-neutral-500">{fromAi && !edited ? "Guion de ChatGPT" : "Guion armado desde la noticia"} · {framing.mode === "traspaso"
              ? `${framing.player?.name ?? "Traspaso"}${framing.from || framing.to ? `: ${framing.from?.short || framing.from?.name || "?"} → ${framing.to?.short || framing.to?.name || "?"}` : ""}`
              : framing.mode === "partido" && teams.length > 1 ? `partido: ${teams.map((t) => t.short || t.name).join(" vs ")}`
              : teams.length ? `protagonista: ${teams[0].short || teams[0].name}` : "sin equipos detectados"}</p>
            {/* If NEXUS picked the wrong crest, the editor swaps it here. */}
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {framing.mode === "traspaso" ? (
                <>
                  <CrestPicker label="Sale de" team={framing.from} auto={pick.from === undefined} directory={directory} onPick={(t) => setPick((p) => ({ ...p, from: t }))} />
                  <button type="button" title="Intercambiar" onClick={() => setPick((p) => ({ ...p, from: framing.to, to: framing.from }))}
                    className="rounded-full px-1.5 text-sm text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900">⇄</button>
                  <CrestPicker label="Llega a" team={framing.to} auto={pick.to === undefined} directory={directory} onPick={(t) => setPick((p) => ({ ...p, to: t }))} />
                </>
              ) : (
                <>
                  <CrestPicker label={framing.mode === "partido" ? "Local" : "Equipo"} team={teams[0] ?? null} auto={pick.a === undefined} directory={directory} onPick={(t) => setPick((p) => ({ ...p, a: t }))} />
                  {framing.mode === "partido" && (
                    <CrestPicker label="Visitante" team={teams[1] ?? null} auto={pick.b === undefined} directory={directory} onPick={(t) => setPick((p) => ({ ...p, b: t }))} />
                  )}
                </>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select value={storyType} onChange={(e) => regenerate(e.target.value as StoryType)} className="rounded-md border border-neutral-300 px-2 py-1 text-xs text-neutral-900" aria-label="Tipo de noticia">
              {(Object.keys(STORY_LABEL) as StoryType[]).map((t) => <option key={t} value={t}>{STORY_LABEL[t]}{t === autoType ? " ★" : ""}</option>)}
            </select>
            <button type="button" onClick={() => void copyReelPrompt()} title="Copia el prompt del reel para ChatGPT (con búsqueda web activada)"
              className="inline-flex items-center gap-1 rounded-md bg-yellow-400 px-2.5 py-1 text-xs font-bold text-black hover:bg-yellow-300"><Copy size={12} /> Prompt del reel</button>
            <button type="button" onClick={() => void pasteScript()} title="Pega aquí la respuesta de ChatGPT"
              className="inline-flex items-center gap-1 rounded-md bg-neutral-900 px-2.5 py-1 text-xs font-bold text-white hover:bg-neutral-700"><ClipboardPaste size={12} /> Pegar guion</button>
            <button type="button" onClick={() => regenerate(storyType)} className="inline-flex items-center gap-1 rounded-md border border-neutral-300 px-2 py-1 text-xs text-neutral-700 hover:bg-neutral-50"><RotateCcw size={12} /> Regenerar guion</button>
            <button type="button" onClick={close} aria-label="Cerrar" className="rounded-md p-1 text-neutral-400 hover:text-neutral-900"><X size={18} /></button>
          </div>
        </div>

        <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[340px_minmax(0,1fr)] lg:overflow-hidden">
          {/* live preview */}
          <div className="border-b border-neutral-100 bg-neutral-50 p-4 lg:overflow-y-auto lg:border-b-0 lg:border-r">
            <ReelPlayer plan={plan} assets={assets} audio={mixBuffer} busy={busy} onScene={setSelected} captions={captions} />
          </div>

          {/* controls */}
          <div className="space-y-4 p-4 lg:overflow-y-auto">
            {/* where it goes */}
            <section className="rounded-xl border border-neutral-200 p-3">
              <p className={label}>Dónde se publica</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button type="button" onClick={() => pickTarget("todas")} className={chipBtn(target === "todas")} title="Un solo video que se ve bien en las 5 apps">Todas (zona común)</button>
                {PLATFORM_ORDER.map((p) => <button key={p} type="button" onClick={() => pickTarget(p)} className={chipBtn(target === p)}>{PLATFORMS[p].label}</button>)}
              </div>
              <p className="mt-1.5 text-[11px] leading-snug text-neutral-500">
                {target === "todas" ? "Todo el contenido queda dentro de la zona que ninguna app tapa: un solo video sirve para TikTok, Instagram, Facebook, Shorts y X." : `Diseño ajustado a ${PLATFORMS[target].label}: aprovecha todo el espacio que esa app deja libre.`} Mira la vista previa con la interfaz de cada app (botones bajo el video).
              </p>
              <ul className="mt-2 space-y-0.5 text-[11.5px]">
                {checks.map((c, i) => <li key={i} className={c.level === "error" ? "text-red-600" : c.level === "warn" ? "text-amber-700" : "text-emerald-700"}>{c.level === "error" ? "✕" : c.level === "warn" ? "!" : "✓"} {c.text}</li>)}
                {format && <li className="text-neutral-500">Formato de exportación: {format.toUpperCase()} · 1080×1920 · 30 fps</li>}
              </ul>
            </section>

            {/* script */}
            <section>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className={label}>Guion · {slides.length} escenas</p>
                <div className="flex items-center gap-1 text-[11px]">
                  <span className="text-neutral-500">Fondos con IA (serie coherente, sin texto ni logos):</span>
                  <button type="button" onClick={() => void copyBackgroundPrompts("chatgpt")} className="rounded-full bg-yellow-400 px-2.5 py-1 font-semibold text-black hover:bg-yellow-300">ChatGPT</button>
                  <button type="button" onClick={() => void copyBackgroundPrompts("midjourney")} className="rounded-full bg-neutral-100 px-2.5 py-1 font-medium text-neutral-700 hover:bg-neutral-200">Midjourney</button>
                </div>
              </div>
              <input ref={bgFileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void uploadBackground(bgTarget.current, f); }} />
              <div className="mt-2 space-y-1.5">
                {slides.map((slide, i) => {
                  const scene = plan.scenes[i];
                  return (
                    <div key={i} onClick={() => setSelected(i)} className={`flex flex-wrap items-start gap-2 rounded-xl border p-2 sm:flex-nowrap ${i === selected ? "border-yellow-400 bg-yellow-50/60" : "border-neutral-200"}`}>
                      <span className="mt-1 w-16 flex-none text-[10px] font-bold uppercase leading-tight tracking-wide text-neutral-500">
                        {i + 1}. {i === 0 ? "Gancho" : slide.beat ? BEAT_LABEL[slide.beat as Beat] ?? slide.beat : slide.chart ? "Gráfico" : "Texto"}
                        {scene && <span className="mt-0.5 block font-medium normal-case text-neutral-400">{scene.duration.toFixed(1)} s{scene.voice ? " · 🎙" : ""}</span>}
                      </span>
                      {slide.chart ? (
                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                          <div className="flex items-center gap-2 rounded-lg bg-yellow-50 px-3 py-2 text-[13px] text-neutral-800">
                            <BarChart3 size={14} className="flex-none text-yellow-600" /> <span className="truncate">{chartLabel(slide.chart)}</span>
                            <span className="ml-auto flex-none text-[10px] text-neutral-500">{hasNativeChart(scene?.visual ?? null) ? "animado" : "imagen"}</span>
                          </div>
                          {scene?.narration && <p className="line-clamp-2 px-1 text-[11px] italic text-neutral-500">🎙 {scene.voice?.spoken ?? scene.narration}</p>}
                        </div>
                      ) : (
                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                          <textarea value={slide.text} rows={i === 0 ? 1 : 2} maxLength={i === 0 ? 90 : 220}
                            onChange={(e) => patch(i, { text: e.target.value })}
                            className="min-w-0 resize-y rounded-lg border border-neutral-300 p-2 text-[13px] text-neutral-900 outline-none focus:border-neutral-600" />
                          {scene?.voice?.spoken && scene.voice.spoken !== scene.text && (
                            <p className="px-1 text-[11px] text-neutral-500" title="Así lo pronuncia el narrador (los subtítulos muestran tu texto)">🎙 Se lee: <span className="italic">{scene.voice.spoken}</span></p>
                          )}
                          <select value={slide.image === undefined ? "auto" : slide.image ?? "none"}
                            onChange={(e) => patch(i, { image: e.target.value === "auto" ? undefined : e.target.value === "none" ? null : e.target.value })}
                            className="w-fit rounded-md border border-neutral-200 px-1.5 py-0.5 text-[11px] text-neutral-600">
                            <option value="auto">Fondo: fotos de la nota</option>
                            <option value="none">Fondo: escenario NEXUS animado</option>
                            {backgrounds.map((url) => <option key={url} value={url}>Fondo: {photoName(url)}</option>)}
                          </select>
                          <button type="button" disabled={bgBusy !== null} onClick={() => { bgTarget.current = i; bgFileRef.current?.click(); }}
                            className="ml-1 inline-flex items-center gap-1 text-[11px] text-neutral-500 hover:text-neutral-900 disabled:opacity-50">
                            {bgBusy === i ? <Loader2 size={11} className="animate-spin" /> : <Upload size={11} />} Subir fondo
                          </button>
                        </div>
                      )}
                      <label className="mt-1 flex flex-none items-center gap-1 text-[11px] text-neutral-500" title="Segundos (vacío = lo que dure la voz)">
                        <Clock size={12} />
                        <input type="number" min={1.5} max={15} step={0.5} value={slide.seconds ?? ""} placeholder={scene?.duration.toFixed(1)}
                          onChange={(e) => patch(i, { seconds: e.target.value ? Number(e.target.value) : undefined })}
                          className="w-14 rounded-md border border-neutral-200 px-1.5 py-0.5 text-[12px] text-neutral-900" />
                      </label>
                      <div className="mt-0.5 flex flex-none items-center">
                        <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Subir" className="rounded p-1 text-neutral-400 hover:text-neutral-900 disabled:opacity-30"><ArrowUp size={14} /></button>
                        <button type="button" onClick={() => move(i, 1)} disabled={i === slides.length - 1} aria-label="Bajar" className="rounded p-1 text-neutral-400 hover:text-neutral-900 disabled:opacity-30"><ArrowDown size={14} /></button>
                        {slides.length > 2 && (
                          <button type="button" onClick={() => { mutate((prev) => prev.filter((_, k) => k !== i)); setSelected(Math.max(0, i - 1)); }} aria-label="Quitar escena" className="rounded p-1 text-neutral-400 hover:text-red-600"><Trash2 size={14} /></button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {slides.length < REEL_MAX_SLIDES && (
                  <div className="flex flex-wrap gap-1.5 pl-1">
                    <button type="button" onClick={() => mutate((prev) => [...prev.slice(0, -1), { text: "" }, ...prev.slice(-1)])} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-neutral-600 hover:bg-neutral-100"><Plus size={13} /> Texto</button>
                    {unusedCharts.map((c) => (
                      <button key={c} type="button" onClick={() => mutate((prev) => [...prev.slice(0, -1), { text: "", chart: c, beat: "dato" }, ...prev.slice(-1)])}
                        className="inline-flex max-w-[16rem] items-center gap-1 rounded-md bg-yellow-50 px-2 py-1 text-xs text-yellow-800 hover:bg-yellow-100">
                        <Plus size={13} /> <span className="truncate">{chartLabel(c)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>

            <div className="grid gap-4 xl:grid-cols-2">
              {/* voice */}
              <section className="rounded-xl border border-neutral-200 p-3">
                <label className="flex items-center justify-between">
                  <span className={`${label} flex items-center gap-1.5`}><Mic size={13} /> Voz IA (narración automática)</span>
                  <input type="checkbox" checked={voiceOn} onChange={(e) => setVoiceOn(e.target.checked)} />
                </label>
                {voiceOn && (
                  <div className="mt-2 space-y-2 text-[12px] text-neutral-600">
                    <div className="flex flex-wrap gap-1.5">
                      {voiceList.map((v) => <button key={v.id} type="button" onClick={() => pickVoice(v.id)} className={chipBtn(voiceId === v.id)}>{v.label}</button>)}
                    </div>
                    <label className="flex items-center gap-2">
                      Ritmo
                      <input type="range" min={-20} max={20} step={2} value={rate} onChange={(e) => setRate(Number(e.target.value))} className="flex-1" />
                      <span className="w-10 text-right tabular-nums">{rate >= 0 ? "+" : ""}{rate}%</span>
                    </label>
                    <div className="rounded-lg bg-neutral-50 p-2">
                      <p className="text-[11px] font-semibold text-neutral-700">Pronunciación</p>
                      <p className="text-[11px] leading-snug text-neutral-500">Ya lee bien temporadas (2026/27), marcadores, minutos, montos y cientos de nombres (Raphinha, Mbappé, Haaland…). Si un nombre suena mal, enséñale cómo se dice:</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <input value={lexWritten} onChange={(e) => setLexWritten(e.target.value)} placeholder="Se escribe (Mier)" maxLength={60}
                          className="w-32 rounded-md border border-neutral-300 px-2 py-1 text-[12px] text-neutral-900" />
                        <span className="text-neutral-400">→</span>
                        <input value={lexSaid} onChange={(e) => setLexSaid(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") addPronunciation(); }} placeholder="Se dice (Míer)" maxLength={80}
                          className="w-32 rounded-md border border-neutral-300 px-2 py-1 text-[12px] text-neutral-900" />
                        <button type="button" onClick={addPronunciation} className="rounded-md bg-neutral-900 px-2 py-1 text-[11px] font-semibold text-white">Agregar</button>
                      </div>
                      {Object.keys(lexicon).length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {Object.entries(lexicon).map(([w, said]) => (
                            <span key={w} className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] text-neutral-700 ring-1 ring-neutral-200">
                              {w} → <b>{said}</b>
                              <button type="button" aria-label={`Quitar ${w}`} onClick={() => { const next = { ...lexicon }; delete next[w]; saveLexicon(next); }} className="text-neutral-400 hover:text-red-600">×</button>
                            </span>
                          ))}
                        </div>
                      )}
                      <p className="mt-1 text-[10.5px] text-neutral-400">Usa tildes para marcar el acento (Jóland, Ódegor). Se guarda para tus próximos reels.</p>
                    </div>
                    <p className="text-[11px] leading-snug text-neutral-500">Lee cada escena y los gráficos (con su Lectura NEXUS). La escena dura lo que dura la voz; los subtítulos se iluminan palabra por palabra. Voces neuronales gratuitas en la nube.</p>
                  </div>
                )}
              </section>

              {/* music */}
              <section className="rounded-xl border border-neutral-200 p-3">
                <span className={`${label} flex items-center gap-1.5`}><Music2 size={13} /> Música original</span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(Object.keys(MOODS) as MusicMood[]).map((m) => (
                    <button key={m} type="button" title={MOODS[m].hint} onClick={() => setMusic(m)} className={chipBtn(music === m)}>{MOODS[m].label}{m === autoMood ? " ★" : ""}</button>
                  ))}
                  <button type="button" onClick={() => setMusic("none")} className={chipBtn(music === "none")}>Sin música</button>
                  <input ref={trackRef} type="file" accept="audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void loadTrack(f); }} />
                  <button type="button" onClick={() => trackRef.current?.click()} className={`max-w-[12rem] truncate ${chipBtn(music === "file")}`}>{track ? `♪ ${track.name}` : "Subir mi canción"}</button>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-neutral-600">
                  <div className="flex gap-1">
                    {(Object.keys(INTENSITIES) as Intensity[]).map((k) => (
                      <button key={k} type="button" disabled={music === "file" || music === "none"} onClick={() => setIntensity(k)} className={`${chipBtn(intensity === k)} disabled:opacity-40`}>{INTENSITIES[k]}</button>
                    ))}
                  </div>
                  <label className="flex flex-1 items-center gap-2">Volumen
                    <input type="range" min={0} max={1.5} step={0.05} value={volume} disabled={!audio} onChange={(e) => setVolume(Number(e.target.value))} className="flex-1" />
                  </label>
                </div>
                <p className="mt-2 text-[11px] leading-snug text-neutral-500">Producida en tu navegador, sin derechos de terceros. Golpea en cada cambio de escena y baja sola cuando habla la voz. Dale play al reel para oírla.</p>
              </section>
            </div>

            {/* sponsor */}
            <section className="rounded-xl border border-neutral-200 p-3">
              <label className="flex items-center justify-between">
                <span className={label}>Patrocinador</span>
                <input type="checkbox" checked={sponsorOn} onChange={(e) => setSponsorOn(e.target.checked)} />
              </label>
              {sponsorOn && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input value={sponsor.name} onChange={(e) => saveSponsor({ ...sponsor, name: e.target.value })} placeholder="Nombre del pautante" maxLength={32}
                    className="min-w-0 flex-1 rounded-lg border border-neutral-300 px-2 py-1.5 text-[13px] text-neutral-900 outline-none focus:border-neutral-600" />
                  <input ref={logoRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void uploadLogo(f); }} />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {sponsor.logo && <img src={sponsor.logo} alt="Logo del patrocinador" className="h-8 max-w-[7rem] rounded bg-neutral-100 object-contain p-1" />}
                  <button type="button" onClick={() => logoRef.current?.click()} disabled={logoBusy} className="inline-flex items-center gap-1 rounded-md border border-neutral-300 px-2 py-1 text-xs text-neutral-700 hover:bg-neutral-50 disabled:opacity-50">
                    {logoBusy ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />} {sponsor.logo ? "Cambiar logo" : "Subir logo"}
                  </button>
                  {sponsor.logo && <button type="button" onClick={() => saveSponsor({ ...sponsor, logo: null })} className="text-xs text-neutral-500 hover:text-red-600">Quitar</button>}
                </div>
              )}
            </section>

            {/* per-platform copy */}
            <section className="rounded-xl border border-neutral-200 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1">
                  {PLATFORM_ORDER.map((p) => <button key={p} type="button" onClick={() => setPlatform(p)} className={chipBtn(platform === p)}>{PLATFORMS[p].short}</button>)}
                </div>
                <button type="button" onClick={() => void copy(captions[platform], "Texto")} className="inline-flex items-center gap-1 text-xs font-medium text-neutral-700 hover:text-neutral-900"><Copy size={12} /> Copiar</button>
              </div>
              <textarea value={captions[platform]} rows={platform === "tiktok" || platform === "x" ? 3 : 5}
                onChange={(e) => { setEdited(true); const text = e.target.value; setCaptions((c) => ({ ...c, [platform]: text })); }}
                className="mt-2 w-full resize-y rounded-lg border border-neutral-300 p-2 text-[13px] text-neutral-900 outline-none focus:border-neutral-600" />
              <p className={`text-right text-[11px] ${captions[platform].length > PLATFORMS[platform].captionMax ? "font-semibold text-red-600" : "text-neutral-400"}`}>
                {captions[platform].length} / {PLATFORMS[platform].captionMax}{platform === "youtube" ? " (título del Short: la primera línea)" : ""}
              </p>
            </section>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-neutral-200 px-5 py-3">
          {progress !== null && <span className="mr-auto text-[11px] text-amber-700">Grabando en tiempo real: deja esta pestaña visible hasta que termine.</span>}
          <button type="button" onClick={downloadSrt} disabled={progress !== null} className="inline-flex items-center gap-1.5 rounded-md border border-neutral-300 px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-40"><Captions size={13} /> Subtítulos</button>
          <button type="button" onClick={() => void downloadCover()} disabled={progress !== null} className="inline-flex items-center gap-1.5 rounded-md border border-neutral-300 px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-40"><ImageIcon size={13} /> Portada</button>
          <button type="button" onClick={() => void downloadImages()} disabled={progress !== null} className="inline-flex items-center gap-1.5 rounded-md border border-neutral-300 px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-40"><Download size={13} /> Carrusel</button>
          <button type="button" onClick={() => void exportVideo()} disabled={progress !== null || !!busy} className="inline-flex items-center gap-1.5 rounded-md bg-neutral-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60">
            {progress !== null ? <><Loader2 size={13} className="animate-spin" /> Grabando {Math.round(progress * 100)}%</> : <><Clapperboard size={13} /> Exportar video</>}
          </button>
        </div>
      </div>
    </div>
  );
}
