import "server-only";
import { matches, type Question } from "./quiz";

const BUDGET_MS = 6000; // the host is waiting for the save

type Track = { title: string; artist: { name: string }; album: { cover_big?: string } };
type Artist = { name: string; picture_big?: string };

async function search<T>(path: string, q: string, ms: number): Promise<T[]> {
  const res = await fetch(`https://api.deezer.com/${path}?limit=10&q=${encodeURIComponent(q)}`, {
    signal: AbortSignal.timeout(ms),
    cache: "no-store",
  });
  return (await res.json()).data ?? [];
}

const first = (s: string) => s.split("|")[0].trim();

async function findCover(q: Question, ms: number) {
  const title = first(q.title);
  const artist = first(q.artist);
  // "Toppartist" questions are about the artist named in the title.
  if (artist.toLowerCase() === "toppartist")
    return (await search<Artist>("search/artist", title, ms)).find((a) => matches(a.name, title))?.picture_big;
  const lead = artist.split(/ feat\.? | ft\.? /i)[0];
  // Only a real match will do: no cover beats the wrong one.
  const hit = (await search<Track>("search", `${title} ${lead}`, ms)).find(
    (t) => matches(t.title, title) && matches(t.artist.name, lead),
  );
  return hit?.album.cover_big ?? appleCover(title, lead, ms);
}

/** Apple's catalogue has some smaller releases that Deezer lacks. */
async function appleCover(title: string, artist: string, ms: number) {
  const q = new URLSearchParams({ media: "music", country: "NO", limit: "10", term: `${title} ${artist}` });
  const res = await fetch(`https://itunes.apple.com/search?${q}`, { signal: AbortSignal.timeout(ms), cache: "no-store" });
  const { results = [] } = (await res.json()) as { results?: { trackName: string; artistName: string; artworkUrl100?: string }[] };
  return results
    .find((t) => matches(t.trackName, title) && matches(t.artistName, artist))
    ?.artworkUrl100?.replace("100x100bb", "500x500bb");
}

/** Fill in missing covers. Failures are fine; the next save tries again. */
export async function addCovers(questions: Question[]) {
  const end = Date.now() + BUDGET_MS;
  for (const q of questions) {
    const left = end - Date.now();
    if (left < 300) return;
    if (q.cover || q.round === "hints" || !q.title || !q.artist) continue;
    q.cover = (await findCover(q, left).catch(() => undefined)) ?? "";
  }
}
