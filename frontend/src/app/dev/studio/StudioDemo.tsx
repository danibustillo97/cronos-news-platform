"use client";

import { useMemo } from "react";
import ReelStudio from "@/components/admin/Editorial/reels/ReelStudio";
import { fromMarkdown } from "@/components/admin/Editorial/blocks/markdown";
import { useStoryTeams, useTeamDirectory } from "@/lib/visual-engine/useTeams";
import { SAMPLE } from "./sample";

export default function StudioDemo() {
  const parsed = useMemo(() => fromMarkdown(SAMPLE), []);
  const dir = useTeamDirectory();
  const tags = useMemo(() => parsed.seo.tags ?? [], [parsed]);
  const { teams } = useStoryTeams(dir, parsed.title ?? "", tags);
  const story = useMemo(() => ({ title: parsed.title ?? "", excerpt: parsed.excerpt ?? "", blocks: parsed.blocks, tags }), [parsed, tags]);
  if (!parsed.reel || !dir) return <p className="p-6">Cargando…</p>;
  return <ReelStudio initial={parsed.reel} fromAi images={[]} charts={[]} story={story} artifactId="dev" teams={teams} onClose={() => {}} />;
}
