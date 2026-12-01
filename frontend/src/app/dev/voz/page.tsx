// Development: runs the studio's voice pipeline and exposes the joined clip as WAV. Never in production.
import { notFound } from "next/navigation";
import VozDemo from "./VozDemo";
export default function VozDevPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <VozDemo />;
}
