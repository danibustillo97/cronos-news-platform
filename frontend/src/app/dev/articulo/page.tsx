// Development: the real portal article component with player visuals in the body. Never in production.
import { notFound } from "next/navigation";
import ArticleDemo from "./ArticleDemo";
export default function ArticuloDevPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <ArticleDemo />;
}
