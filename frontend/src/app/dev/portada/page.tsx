// Development preview of the cover compositor (fictional teams and crests).
// Never served in production (404) and never indexed.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CoverDemo from "./CoverDemo";

export const metadata: Metadata = { title: "Portada con escudos (desarrollo)", robots: { index: false, follow: false } };

export default function CoverDevPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <CoverDemo />;
}
