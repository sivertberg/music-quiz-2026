"use client";

import { useEffect, useRef, useState } from "react";

type Clip = { image: string; quote?: string[] } | { video: string; title: string; short?: boolean };

/** Add to the feed here. Images live in public/memes, videos are YouTube ids. */
const CLIPS: Clip[] = [
  { image: "/memes/mvp.jpg" },
  { video: "w7HqN0ovZPI", title: "I Go Meow", short: true },
  { image: "/memes/wolf.jpg", quote: ["De andre googlet svaret.", "Ulven husket det."] },
  { video: "J---aiyznGQ", title: "Keyboard Cat" },
  { image: "/memes/taco.jpg" },
  { video: "oavMtUWDBTM", title: "Trololo" },
  { image: "/memes/wolf.jpg", quote: ["Ulven venter ikke på quizen.", "Quizen venter på ulven."] },
  { video: "0Bmhjf0rKe8", title: "Surprised Kitty" },
  { video: "jofNR_WkoCE", title: "Ylvis – The Fox" },
  { image: "/memes/wolf.jpg", quote: ["Ett poeng for låt. Ett for artist.", "Null for følelser."] },
  { video: "_OBlgSz8sSM", title: "Charlie bit my finger" },
  { video: "dQw4w9WgXcQ", title: "Hemmelig fasit til kveldens quiz" },
];

/** Something to scroll through while waiting for the quiz to start. */
export function WaitingFeed() {
  const box = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const seen = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setActive(Number((e.target as HTMLElement).dataset.i))),
      { root: box.current, threshold: 0.6 },
    );
    for (const el of box.current?.children ?? []) seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return (
    <ol ref={box} tabIndex={0} aria-label="Memes mens dere venter" className="feed">
      {CLIPS.map((c, i) => (
        <li key={i} data-i={i} className="feed-item">
          {"video" in c ? <Video clip={c} active={i === active} /> : <Picture clip={c} />}
          {i === 0 && active === 0 && <span className="feed-hint">Sveip opp ↑</span>}
        </li>
      ))}
    </ol>
  );
}

function Picture({ clip }: { clip: { image: string; quote?: string[] } }) {
  return (
    <>
      {/* eslint-disable @next/next/no-img-element -- small local files, already sized */}
      <img src={clip.image} alt="" loading="lazy" className="feed-blur" />
      <img src={clip.image} alt={clip.quote ? "Ensom ulv ved et stormfullt hav" : "Meme"} loading="lazy" className="feed-fit" />
      {clip.quote && (
        <>
          <p className="feed-quote top-[7%]">{clip.quote[0]}</p>
          <p className="feed-quote bottom-[9%]">{clip.quote[1]}</p>
        </>
      )}
    </>
  );
}

function Video({ clip, active }: { clip: { video: string; title: string; short?: boolean }; active: boolean }) {
  const thumb = `https://i.ytimg.com/vi/${clip.video}/hqdefault.jpg`;
  return (
    <>
      <img src={thumb} alt="" loading="lazy" className="feed-blur" />
      {active ? <Player clip={clip} /> : <img src={thumb} alt="" loading="lazy" className="feed-fit" />}
      {/* Shorts already show their own title. */}
      {!clip.short && <p className="feed-title">{clip.title}</p>}
    </>
  );
}

/** Only the clip on show has a player, so the rest cost nothing. */
function Player({ clip }: { clip: { video: string; title: string } }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [sound, setSound] = useState(false);
  const send = (func: string) =>
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args: [] }), "https://www.youtube-nocookie.com");
  const src = `https://www.youtube-nocookie.com/embed/${clip.video}?autoplay=1&mute=1&playsinline=1&controls=0&loop=1&playlist=${clip.video}&rel=0&enablejsapi=1`;
  return (
    <>
      <iframe ref={frame} src={src} title={clip.title} allow="autoplay; encrypted-media" className="feed-fit" />
      {/* Covers the player, which would otherwise swallow the swipes. */}
      <button type="button" className="feed-tap" aria-pressed={sound}
        onClick={() => { send(sound ? "mute" : "unMute"); send("playVideo"); setSound(!sound); }}>
        <span>{sound ? "Skru av lyd" : "Trykk for lyd"}</span>
      </button>
    </>
  );
}
