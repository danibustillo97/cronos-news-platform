// Development preview of the player ficha (cutout + card). Never served in production.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import FichaDemo from "./FichaDemo";

export const metadata: Metadata = { title: "Ficha (desarrollo)", robots: { index: false, follow: false } };

export default function FichaDevPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <FichaDemo />;
}
