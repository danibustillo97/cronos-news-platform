// Trivia: one question for the reader, answered in place. Without the
// reader layer (crawlers, no JS) the answer is printed under the options;
// with it, the answer stays hidden until the reader picks an option.

import { esc, registerVisual, type Visual } from "../core";

const WHY = /^(por qu[eé]|explicaci[oó]n|dato|respuesta)$/i;
const YES = /^(s[ií]|x|correcta|correcto|ok|✓|\*)$/i;

export function quiz(v: Visual): { options: { text: string; ok: boolean }[]; why: string } {
  const options: { text: string; ok: boolean }[] = [];
  let why = "";
  // minCells 1: the parser keeps each line whole, so split the cells here.
  for (const row of v.rows) {
    const [first = "", second = ""] = row.length === 1 ? row[0].split("|").map((c) => c.trim()) : row;
    if (WHY.test(first.trim()) && second) { why = second.trim(); continue; }
    const star = /\s*\*$/.test(first);
    options.push({ text: first.replace(/\s*\*$/, "").trim(), ok: star || YES.test((second ?? "").trim()) });
  }
  return { options, why };
}

registerVisual({
  kind: "trivia", label: "¿Lo sabías?", family: "lector",
  purpose: "Una pregunta para el lector sobre un dato de la noticia; responde con un toque.",
  aliases: ["quiz", "pregunta", "adivina", "test"],
  columns: ["Opción", "¿Correcta? (sí)"], minCells: 1, minRows: 3, maxRows: 6,
  exampleTitle: "¿Pregunta sobre un dato de la noticia?", example: [["Opción", ""], ["Opción correcta", "sí"], ["Opción", ""], ["Por qué", "Una frase con el dato que lo explica."]],
  rule: "El título es la pregunta. De 2 a 4 opciones y una sola marcada con «sí». Opcional: una fila «Por qué | …» con la explicación",
  interaction: "El lector elige una opción y ve si acertó.",
  normalize: (rows) => {
    const q = quiz({ kind: "trivia", title: "", rows, source: null, basis: null });
    return q.options.length >= 2 && q.options.filter((o) => o.ok).length === 1 ? rows : null;
  },
  render: (v) => {
    const q = quiz(v);
    const right = q.options.find((o) => o.ok);
    return `<div class="nx-quiz"><ol class="nx-quiz-opts">${q.options.map((o, i) =>
      `<li><button type="button" class="nx-quiz-opt" data-nx-ok="${o.ok ? 1 : 0}"><span class="nx-quiz-l">${"ABCDEF"[i]}</span>${esc(o.text)}</button></li>`).join("")}</ol>`
      + `<p class="nx-quiz-ans"><span class="nx-quiz-verdict"></span><b>Respuesta: ${esc(right?.text ?? "")}.</b>${q.why ? ` ${esc(q.why)}` : ""}</p></div>`;
  },
  describe: (v) => {
    const q = quiz(v);
    return `${v.title} Opciones: ${q.options.map((o) => o.text).join(", ")}. Respuesta: ${q.options.find((o) => o.ok)?.text ?? ""}.${q.why ? ` ${q.why}` : ""}`;
  },
  checks: (v) => (!v.title?.trim() ? ["Falta la pregunta en el título."] : !/\?\s*$/.test(v.title) ? ["El título de la trivia debe ser una pregunta (termina en «?»)."] : []),
});
