"use client";

import { flushSync } from "react-dom";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

const POLL_MS = 1500;
const LOST_AFTER = 3;

export async function call<T = { ok: true }>(url: string, headers: Record<string, string>, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: body ? "POST" : "GET",
      headers: { "content-type": "application/json", ...headers },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw Object.assign(new Error("Får ikke kontakt. Sjekk nettet og prøv igjen."), { status: 0 });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error ?? "Noe gikk galt. Prøv igjen."), { status: res.status });
  return data;
}

/** Have the image ready before its page swipes in, but never wait long for it. */
async function preload(src: string) {
  const img = new Image();
  img.src = src;
  await Promise.race([img.decode().catch(() => {}), new Promise((r) => setTimeout(r, 1200))]);
}

/** Swap pages with an upward swipe, where the browser supports it. */
function swipe(update: () => void) {
  if (!document.startViewTransition || document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches)
    return update();
  const t = document.startViewTransition(() => flushSync(update));
  // Skipped transitions reject, but the update itself still goes through.
  t.ready.catch(() => {});
  t.finished.catch(() => {});
}

/**
 * Poll `url`. Keeps the last good data while the network is down.
 * When `page` returns something new, the change is animated as a page swipe.
 */
export function usePoll<T>(url: string, header: string, value: string | null, page?: (data: T) => string, image?: (data: T) => string | undefined) {
  const [data, setData] = useState<T | null>(null);
  const [status, setStatus] = useState<number | null>(null);
  const [misses, setMisses] = useState(0);
  const seq = useRef(0);
  const shown = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    const mine = ++seq.current;
    try {
      const next = await call<T>(url, value ? { [header]: value } : {});
      if (mine !== seq.current) return; // a newer request is on its way
      const to = page?.(next) ?? null;
      const turned = shown.current !== null && to !== shown.current;
      const src = turned && image?.(next);
      if (src) {
        await preload(src);
        if (mine !== seq.current) return;
      }
      shown.current = to;
      if (turned) swipe(() => setData(next));
      else setData(next);
      setStatus(200);
      setMisses(0);
    } catch (e) {
      if (mine !== seq.current) return;
      setStatus((e as { status: number }).status);
      setMisses((n) => n + 1);
    }
  }, [url, header, value, page, image]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const loop = async () => {
      await refresh();
      if (!stopped) timer = setTimeout(loop, POLL_MS);
    };
    loop();
    const wake = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", wake);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [refresh]);

  return { data, status, lost: misses >= LOST_AFTER, refresh };
}

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

/** localStorage string. `undefined` until the browser has taken over. */
export function useStored(key: string) {
  const value = useSyncExternalStore<string | null | undefined>(
    subscribe,
    () => localStorage.getItem(key),
    () => undefined,
  );
  const set = useCallback(
    (v: string | null) => {
      if (v === null) localStorage.removeItem(key);
      else localStorage.setItem(key, v);
      listeners.forEach((fn) => fn());
    },
    [key],
  );
  return [value, set] as const;
}
