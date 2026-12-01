"use client";

import { useState } from "react";
import { synthesize } from "@/components/admin/Editorial/reels/media";

function wav(buffer: AudioBuffer): string {
  const data = buffer.getChannelData(0);
  const bytes = new DataView(new ArrayBuffer(44 + data.length * 2));
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i += 1) bytes.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); bytes.setUint32(4, 36 + data.length * 2, true); w(8, "WAVE"); w(12, "fmt ");
  bytes.setUint32(16, 16, true); bytes.setUint16(20, 1, true); bytes.setUint16(22, 1, true);
  bytes.setUint32(24, buffer.sampleRate, true); bytes.setUint32(28, buffer.sampleRate * 2, true);
  bytes.setUint16(32, 2, true); bytes.setUint16(34, 16, true); w(36, "data"); bytes.setUint32(40, data.length * 2, true);
  for (let i = 0; i < data.length; i += 1) bytes.setInt16(44 + i * 2, Math.max(-1, Math.min(1, data[i])) * 32767, true);
  let bin = ""; const u = new Uint8Array(bytes.buffer);
  for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(bin);
}

export default function VozDemo() {
  const [out, setOut] = useState("");
  const run = async () => {
    const text = (document.getElementById("t") as HTMLTextAreaElement).value;
    const clip = await synthesize(text);
    (window as unknown as { __wav: string }).__wav = wav(clip.buffer!);
    setOut(JSON.stringify({ duration: clip.duration, words: clip.words.map((x) => `${x.t.toFixed(2)} ${x.w}`) }));
  };
  return (
    <main className="p-6 font-sans">
      <textarea id="t" className="w-full border" defaultValue="" />
      <button data-run onClick={() => void run()} className="border px-2">Narrar</button>
      <pre data-out className="whitespace-pre-wrap text-xs">{out}</pre>
    </main>
  );
}
