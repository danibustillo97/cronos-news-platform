"use client";

// A faithful mock of each app's vertical-player interface (header, action
// rail, caption block, nav bar), laid over the reel preview so the editor sees
// what the audience sees. Sized in container units: it scales with any player.

import { createContext, useContext } from "react";
import {
  ArrowLeft, BarChart2, Bookmark, Camera, Forward, Heart, Home, Inbox, MessageCircle, MoreHorizontal, MoreVertical,
  Music2, Plus, PlusSquare, Repeat2, Search, Send, Share, ThumbsDown, ThumbsUp, Tv, User, Users, Clapperboard,
} from "lucide-react";
import type { ReactNode } from "react";
import { PLATFORMS, insetsFor, type Platform, type Target } from "./platforms";
import { H, W } from "./draw";

const ic = "h-[6.8cqw] w-[6.8cqw] drop-shadow";
const sm = "h-[5cqw] w-[5cqw]";

function Rail({ items, right = "2.5cqw", bottom }: { items: { icon: ReactNode; label?: string }[]; right?: string; bottom: string }) {
  return (
    <div className="absolute flex flex-col items-center gap-[3.2cqw]" style={{ right, bottom }}>
      {items.map((it, i) => (
        <div key={i} className="flex flex-col items-center gap-[0.6cqw]">
          {it.icon}
          {it.label && <span className="text-[2.9cqw] font-semibold leading-none drop-shadow">{it.label}</span>}
        </div>
      ))}
    </div>
  );
}

function NavBar({ items, dark = true }: { items: ReactNode[]; dark?: boolean }) {
  return (
    <div className={`absolute inset-x-0 bottom-0 flex h-[13cqw] items-center justify-around ${dark ? "bg-black" : "bg-black/90"}`}>
      {items.map((n, i) => <span key={i} className="flex items-center justify-center">{n}</span>)}
    </div>
  );
}

const Avatar = ({ size = "8cqw", ring = false }: { size?: string; ring?: boolean }) => (
  <span className={`inline-flex items-center justify-center rounded-full bg-gradient-to-br from-yellow-300 to-amber-600 text-[2.6cqw] font-black text-black ${ring ? "ring-[0.5cqw] ring-white" : ""}`} style={{ width: size, height: size }}>N</span>
);

function TikTok() {
  return (
    <>
      <div className="absolute inset-x-0 top-[4.2%] flex items-center justify-center gap-[4cqw] text-[4.1cqw] font-semibold">
        <Tv className={`absolute left-[4cqw] ${sm}`} />
        <span className="text-white/60">Siguiendo</span>
        <span className="relative">Para ti<span className="absolute -bottom-[1.4cqw] left-1/2 h-[0.6cqw] w-[6cqw] -translate-x-1/2 rounded bg-white" /></span>
        <Search className={`absolute right-[4cqw] ${sm}`} />
      </div>
      <Rail bottom="17%" items={[
        { icon: <span className="relative"><Avatar size="11cqw" ring /><span className="absolute -bottom-[1.6cqw] left-1/2 flex h-[4.4cqw] w-[4.4cqw] -translate-x-1/2 items-center justify-center rounded-full bg-[#fe2c55]"><Plus className="h-[3.4cqw] w-[3.4cqw]" /></span></span> },
        { icon: <Heart className={ic} fill="currentColor" />, label: "48,2 K" },
        { icon: <MessageCircle className={ic} fill="currentColor" />, label: "1.204" },
        { icon: <Bookmark className={ic} fill="currentColor" />, label: "3.981" },
        { icon: <Forward className={ic} fill="currentColor" />, label: "2.117" },
        { icon: <span className="flex h-[10cqw] w-[10cqw] animate-spin items-center justify-center rounded-full bg-neutral-800 [animation-duration:4s]"><Avatar size="5.5cqw" /></span> },
      ]} />
      <div className="absolute bottom-[9%] left-[3.5cqw] right-[22cqw] space-y-[1cqw] text-[3.4cqw] leading-snug drop-shadow">
        <p className="font-bold">NEXUS News</p>
        <p className="line-clamp-2"><Cap /></p>
        <p className="flex items-center gap-[1cqw] text-[3cqw]"><Music2 className="h-[3.4cqw] w-[3.4cqw]" /> sonido original - NEXUS News</p>
      </div>
      <NavBar items={[<Home key="h" className={sm} />, <Users key="u" className={sm} />, <span key="p" className="rounded-[1.4cqw] bg-white px-[2.6cqw] py-[0.8cqw] text-black"><Plus className="h-[4cqw] w-[4cqw]" /></span>, <Inbox key="i" className={sm} />, <User key="me" className={sm} />]} />
    </>
  );
}

function Instagram() {
  return (
    <>
      <div className="absolute inset-x-[4cqw] top-[4.5%] flex items-center justify-between">
        <span className="text-[5.2cqw] font-bold">Reels</span>
        <Camera className={ic} />
      </div>
      <Rail bottom="18%" items={[
        { icon: <Heart className={ic} />, label: "21,8 mil" },
        { icon: <MessageCircle className={`${ic} -scale-x-100`} />, label: "512" },
        { icon: <Send className={ic} />, label: "1.902" },
        { icon: <MoreHorizontal className={ic} /> },
        { icon: <span className="block h-[7cqw] w-[7cqw] rounded-[1.4cqw] border-[0.5cqw] border-white bg-gradient-to-br from-yellow-300 to-amber-600" /> },
      ]} />
      <div className="absolute bottom-[9.5%] left-[3.5cqw] right-[20cqw] space-y-[1.4cqw] text-[3.3cqw] leading-snug drop-shadow">
        <p className="flex items-center gap-[2cqw] font-semibold"><Avatar size="7cqw" /> nexusnews <span className="rounded-[1.4cqw] border border-white/80 px-[2cqw] py-[0.4cqw] text-[3cqw]">Seguir</span></p>
        <p className="line-clamp-1"><Cap /> … más</p>
        <p className="flex items-center gap-[1cqw] text-[3cqw]"><Music2 className="h-[3.2cqw] w-[3.2cqw]" /> NEXUS News · Audio original</p>
      </div>
      <NavBar items={[<Home key="h" className={sm} />, <Search key="s" className={sm} />, <PlusSquare key="p" className={sm} />, <Clapperboard key="r" className={sm} />, <Avatar key="a" size="5.5cqw" />]} />
    </>
  );
}

function Facebook() {
  return (
    <>
      <div className="absolute inset-x-[4cqw] top-[4.5%] flex items-center justify-between">
        <span className="flex items-center gap-[2cqw] text-[5cqw] font-bold"><ArrowLeft className={sm} /> Reels</span>
        <span className="flex items-center gap-[4cqw]"><Search className={sm} /><Avatar size="6.5cqw" /></span>
      </div>
      <Rail bottom="19%" items={[
        { icon: <ThumbsUp className={ic} fill="currentColor" />, label: "9,4 mil" },
        { icon: <MessageCircle className={ic} fill="currentColor" />, label: "387" },
        { icon: <Share className={ic} />, label: "1,1 mil" },
        { icon: <MoreHorizontal className={ic} /> },
      ]} />
      <div className="absolute bottom-[9.5%] left-[3.5cqw] right-[20cqw] space-y-[1.4cqw] text-[3.3cqw] leading-snug drop-shadow">
        <p className="flex items-center gap-[2cqw] font-semibold"><Avatar size="7cqw" /> NEXUS News · <span className="text-[#4599ff]">Seguir</span></p>
        <p className="line-clamp-2"><Cap /></p>
        <p className="flex items-center gap-[1cqw] text-[3cqw]"><Music2 className="h-[3.2cqw] w-[3.2cqw]" /> NEXUS News · Audio original</p>
      </div>
      <NavBar items={[<Home key="h" className={sm} />, <Tv key="v" className={sm} />, <Users key="u" className={sm} />, <Inbox key="n" className={sm} />, <Avatar key="a" size="5.5cqw" />]} />
    </>
  );
}

function YouTube() {
  return (
    <>
      <div className="absolute inset-x-[4cqw] top-[4.2%] flex items-center justify-end gap-[5cqw]">
        <Search className={ic} />
        <MoreVertical className={ic} />
      </div>
      <Rail bottom="17%" right="2cqw" items={[
        { icon: <ThumbsUp className={ic} fill="currentColor" />, label: "15 K" },
        { icon: <ThumbsDown className={ic} fill="currentColor" />, label: "No me gusta" },
        { icon: <MessageCircle className={ic} fill="currentColor" />, label: "642" },
        { icon: <Share className={ic} />, label: "Compartir" },
        { icon: <Repeat2 className={ic} />, label: "Remix" },
        { icon: <span className="block h-[8cqw] w-[8cqw] rounded-[1.6cqw] bg-gradient-to-br from-yellow-300 to-amber-600" /> },
      ]} />
      <div className="absolute bottom-[9.5%] left-[3.5cqw] right-[24cqw] space-y-[1.6cqw] text-[3.4cqw] leading-snug drop-shadow">
        <p className="flex items-center gap-[2cqw] font-semibold"><Avatar size="7cqw" /> @nexusnews <span className="rounded-full bg-white px-[2.6cqw] py-[0.8cqw] text-[3cqw] font-bold text-black">Suscribirme</span></p>
        <p className="line-clamp-2 font-medium"><Cap /> #Shorts</p>
        <p className="flex items-center gap-[1cqw] text-[3cqw]"><Music2 className="h-[3.2cqw] w-[3.2cqw]" /> Sonido original</p>
      </div>
      <NavBar items={[<Home key="h" className={sm} />, <Clapperboard key="s" className={sm} />, <span key="p" className="rounded-full bg-white/15 p-[1.4cqw]"><Plus className="h-[5cqw] w-[5cqw]" /></span>, <Tv key="sub" className={sm} />, <Avatar key="a" size="5.5cqw" />]} />
    </>
  );
}

function XApp() {
  return (
    <>
      <div className="absolute inset-x-[4cqw] top-[4%] flex items-center justify-between">
        <ArrowLeft className={ic} />
        <MoreHorizontal className={ic} />
      </div>
      <div className="absolute bottom-[12%] left-[3.5cqw] right-[3.5cqw] space-y-[1.4cqw] text-[3.4cqw] leading-snug drop-shadow">
        <p className="flex items-center gap-[2cqw] font-semibold"><Avatar size="7cqw" /> NEXUS News <span className="text-white/60">@nexusnews</span> <span className="ml-auto rounded-full bg-white px-[2.6cqw] py-[0.6cqw] text-[3cqw] font-bold text-black">Seguir</span></p>
        <p className="line-clamp-2"><Cap /></p>
      </div>
      <div className="absolute bottom-[8.6%] left-[3.5cqw] right-[3.5cqw] h-[0.6cqw] rounded bg-white/30"><span className="block h-full w-1/3 rounded bg-white" /></div>
      <div className="absolute bottom-[3%] left-[3.5cqw] right-[3.5cqw] flex items-center justify-between text-[2.9cqw] text-white/85">
        <span className="flex items-center gap-[1cqw]"><MessageCircle className={sm} />98</span>
        <span className="flex items-center gap-[1cqw]"><Repeat2 className={sm} />412</span>
        <span className="flex items-center gap-[1cqw]"><Heart className={sm} />2,3 K</span>
        <span className="flex items-center gap-[1cqw]"><BarChart2 className={sm} />88 K</span>
        <span className="flex items-center gap-[2cqw]"><Bookmark className={sm} /><Share className={sm} /></span>
      </div>
    </>
  );
}

const MOCK: Record<Platform, () => React.JSX.Element> = { tiktok: TikTok, instagram: Instagram, facebook: Facebook, youtube: YouTube, x: XApp };

/** The safe area of a target, shaded outside (red) with a dashed edge. */
export function SafeZone({ target }: { target: Target }) {
  const s = insetsFor(target);
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      <div className="absolute inset-x-0 top-0 bg-red-500/25" style={{ height: pct(s.top, H) }} />
      <div className="absolute inset-x-0 bottom-0 bg-red-500/25" style={{ height: pct(s.bottom, H) }} />
      <div className="absolute left-0 bg-red-500/25" style={{ top: pct(s.top, H), bottom: pct(s.bottom, H), width: pct(s.left, W) }} />
      <div className="absolute right-0 bg-red-500/25" style={{ top: pct(s.top, H), bottom: pct(s.bottom, H), width: pct(s.right, W) }} />
      <div className="absolute border-2 border-dashed border-red-400" style={{ top: pct(s.top, H), bottom: pct(s.bottom, H), left: pct(s.left, W), right: pct(s.right, W) }} />
    </div>
  );
}

/** The post text the editor wrote for this reel (so the mock shows THIS story, not a placeholder). */
const CaptionContext = createContext("");
function Cap() {
  const text = useContext(CaptionContext);
  return <>{text || "Texto del post"}</>;
}

/** The app's interface over the video. `platform` picks the app to mock; `caption` is the real post text. */
export default function PlatformOverlay({ platform, caption = "" }: { platform: Platform; caption?: string }) {
  const Mock = MOCK[platform];
  return (
    <CaptionContext.Provider value={caption}>
    <div className="pointer-events-none absolute inset-0 text-left text-white [container-type:inline-size]" aria-label={`Interfaz de ${PLATFORMS[platform].label}`}>
      <Mock />
    </div>
    </CaptionContext.Provider>
  );
}
