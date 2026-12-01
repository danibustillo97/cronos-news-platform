// Development preview of the Reel Engine: a sample reel (fictional teams,
// illustrative numbers) played by the real player, plus a frame strip.
// Never served in production (404) and never indexed.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import ReelDemo from "./ReelDemo";

export const metadata: Metadata = { title: "Reel Engine (desarrollo)", robots: { index: false, follow: false } };

export default function ReelDevPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Suspense><ReelDemo /></Suspense>;
}
