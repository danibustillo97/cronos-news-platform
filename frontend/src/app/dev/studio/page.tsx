// Development: the real Reel Studio on a sample story. Never served in production.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import StudioDemo from "./StudioDemo";

export const metadata: Metadata = { title: "Reel Studio (desarrollo)", robots: { index: false, follow: false } };

export default function StudioDevPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <StudioDemo />;
}
