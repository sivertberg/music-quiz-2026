"use client";

import { useEffect, useRef, useState } from "react";

/** `shape` is height divided by width of the picture inside Instagram's embed. */
type Post = { post: string; by: string; shape?: number; still?: boolean };
type Clip = { image: string } | Post | { link: string; by: string; text: string };

/**
 * Add to the feed here. Images live in public/memes; posts are the id in an
 * Instagram address. Reels with licensed music only play in Instagram itself,
 * and some accounts don't allow embedding at all: those are plain links.
 */
const CLIPS: Clip[] = [
  { image: "/memes/mvp.jpg" },
  { post: "De2h5cCO7va", by: "skriketterhjelp", shape: 0.905, still: true },
  { post: "DeoHClkuU8C", by: "jonsindre" },
  { post: "DeHgzJaJPqQ", by: "luirl67" },
  { post: "De2nDmju5B1", by: "skriketterhjelp", shape: 1.22, still: true },
  { post: "DcJl52dp7K1", by: "1freediddybop" },
  { image: "/memes/taco.jpg" },
  { post: "De_5hF4oEBF", by: "turbotom1973" },
  { post: "DfKD3DhxBEp", by: "walkwiththelord69" },
  { post: "DfMkxTlsScQ", by: "norwegian.npc" },
  { link: "DeDS-RxKAn7", by: "SecretAsian", text: "I found a Goonphone" },
  { post: "DeOG9gYMJWS", by: "keoni.anderson" },
  { link: "DfaDneUIIsP", by: "Eiei the boy", text: "YouTubes frigjøringsdag!" },
  { post: "Dey0NBBt_Yu", by: "hassanludvig" },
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
          {"image" in c && <Picture src={c.image} />}
          {/* The next one loads early. Leaving one removes it, which stops its sound. */}
          {"post" in c && (i === active || i === active + 1) && <Embed clip={c} />}
          {"link" in c && (
            <a className="feed-link" href={`https://www.instagram.com/reel/${c.link}/`} target="_blank" rel="noreferrer">
              <span className="tall text-[3.2rem] text-balance">{c.text}</span>
              <span className="mt-3 font-bold">{c.by}</span>
              <span className="mt-8 rounded-full bg-ink px-5 py-3 font-bold text-paper">Se på Instagram</span>
            </a>
          )}
          {i === 0 && active === 0 && <span className="feed-hint">Sveip opp ↑</span>}
        </li>
      ))}
    </ol>
  );
}

function Picture({ src }: { src: string }) {
  return (
    <>
      {/* eslint-disable @next/next/no-img-element -- small local files, already sized */}
      <img src={src} alt="" loading="lazy" className="feed-blur" />
      <img src={src} alt="Meme" loading="lazy" className="feed-fit" />
    </>
  );
}

/** Instagram's own embed, cropped to the picture. */
function Embed({ clip }: { clip: Post }) {
  return (
    <>
      <iframe
        src={`https://www.instagram.com/${clip.still ? "p" : "reel"}/${clip.post}/embed/`}
        title={`Instagram-innlegg fra ${clip.by}`} allow="autoplay; encrypted-media; fullscreen" scrolling="no"
        className={`feed-embed ${clip.still ? "pointer-events-none" : ""}`}
        style={{ "--shape": clip.shape ?? 1.25 } as React.CSSProperties}
      />
      <p className="feed-by">
        <span className="min-w-0 truncate">@{clip.by}</span>
        {/* Embeds drop the music from picture posts, so offer the original. */}
        <a className="shrink-0 underline underline-offset-4" href={`https://www.instagram.com/${clip.still ? "p" : "reel"}/${clip.post}/`} target="_blank" rel="noreferrer">
          {clip.still ? "Se med lyd på Instagram" : "Åpne i Instagram"}
        </a>
      </p>
    </>
  );
}
