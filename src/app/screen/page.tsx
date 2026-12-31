"use client";

import { QRCodeSVG } from "qrcode.react";
import { CheerRain } from "@/components/cheers";
import { Board, Lost, QuestionBody, Reveal, RoundHeader } from "@/components/shared";
import { WrappedBackdrop } from "@/components/wrapped";
import { usePoll } from "@/lib/client";
import { LOOKS, sceneOf } from "@/lib/looks";
import { coverOf, pageOf, type PublicState } from "@/lib/quiz";

export default function ScreenPage() {
  const { data, lost } = usePoll<PublicState>("/api/state", "x-team-token", null, pageOf, coverOf);
  if (!data) return <main className="stage grid place-items-center text-3xl">{lost ? <Lost /> : "Laster …"}</main>;
  const q = data.question;
  const answered = data.teams.filter((t) => t.answered).length;
  return (
    <main data-round={q?.round ?? "lobby"} data-tint={q ? q.number % 5 : undefined} data-look={LOOKS.song} data-scene={sceneOf(q)} className="stage">
      {q?.round === "wrapped" && <WrappedBackdrop excited={!!data.answer} scene={sceneOf(q)} />}
      {lost && <Lost />}
      <div className="screen-type mx-auto flex min-h-dvh w-[88vw] flex-col justify-center gap-[1.2em] py-10">
        {q ? (
          <>
            <RoundHeader q={q} />
            <QuestionBody q={q} answer={data.answer} open={data.phase === "open"} />
            {data.answer && <Reveal q={q} answer={data.answer} elapsed={data.elapsed} />}
            {data.answer && <CheerRain key={q.id} counts={data.cheers.others} />}
            {!data.answer && (
              <div>
                <p className="mb-3 font-bold">
                  {data.phase === "open" ? `${answered} av ${data.teams.length} har svart` : "Svarene er stengt"}
                </p>
                <ul className="flex flex-wrap gap-2 text-[0.8em]">
                  {data.teams.map((t) => (
                    <li key={t.id} className={`chip rounded-full px-4 py-1 font-semibold ${t.answered ? "chip-on" : ""}`}>{t.name}</li>
                  ))}
                </ul>
              </div>
            )}
          </>
        ) : data.scores ? (
          <>
            <h1 className="text-[2.4em] font-extrabold tracking-tight">Stillingen</h1>
            <Board rows={data.scores} />
          </>
        ) : (
          <div className="grid items-center gap-12 md:grid-cols-[1fr_auto]">
            <div>
              <h1 className="text-[3.2em] leading-[0.95] font-extrabold tracking-tight">Musikk&shy;quiz <span className="text-sun">2026</span></h1>
              <p className="mt-6">Skann koden og skriv inn lagnavnet. Én telefon per lag.</p>
              <ul className="mt-8 flex flex-wrap gap-2 text-[0.8em]">
                {data.teams.map((t) => <li key={t.id} className="rounded-full bg-sun px-4 py-1 font-bold text-ink">{t.name}</li>)}
              </ul>
            </div>
            <div className="rounded-3xl bg-paper p-6 text-center text-[0.65em] font-bold text-ink">
              <QRCodeSVG value={location.origin} size={300} className="h-auto w-[24vw]" bgColor="#fff8ea" fgColor="#17142b" />
              <p className="mt-4">{location.host}</p>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
