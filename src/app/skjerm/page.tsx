"use client";

import { QRCodeSVG } from "qrcode.react";
import { Board, Lost, QuestionBody, Reveal, RoundHeader } from "@/components/shared";
import { usePoll } from "@/lib/client";
import type { PublicState } from "@/lib/quiz";

export default function ScreenPage() {
  const { data, lost } = usePoll<PublicState>("/api/state", "x-team-token", null);
  if (!data) return <main className="stage grid place-items-center text-3xl">{lost ? <Lost /> : "Laster …"}</main>;
  const q = data.question;
  const answered = data.teams.filter((t) => t.answered).length;
  return (
    <main data-round={q?.round ?? "lobby"} className="stage">
      {lost && <Lost />}
      <div className="mx-auto flex min-h-dvh max-w-6xl flex-col justify-center gap-10 p-10 text-3xl">
        {q ? (
          <>
            <RoundHeader q={q} />
            <QuestionBody q={q} />
            {data.answer && <Reveal q={q} answer={data.answer} />}
            {!data.answer && (
              <div>
                <p className="mb-3 font-bold">
                  {data.phase === "open" ? `${answered} av ${data.teams.length} har svart` : "Svarene er stengt"}
                </p>
                <ul className="flex flex-wrap gap-2 text-2xl">
                  {data.teams.map((t) => (
                    <li key={t.id} className={`rounded-full border-2 border-ink px-4 py-1 font-semibold ${t.answered ? "bg-ink text-paper" : ""}`}>{t.name}</li>
                  ))}
                </ul>
              </div>
            )}
          </>
        ) : data.scores ? (
          <>
            <h1 className="text-7xl font-extrabold tracking-tight">Stillingen</h1>
            <Board rows={data.scores} />
          </>
        ) : (
          <div className="grid items-center gap-12 md:grid-cols-[1fr_auto]">
            <div>
              <h1 className="text-8xl leading-[0.95] font-extrabold tracking-tight">Musikk&shy;quiz <span className="text-sun">2026</span></h1>
              <p className="mt-6">Skann koden og skriv inn lagnavnet. Én telefon per lag.</p>
              <ul className="mt-8 flex flex-wrap gap-2 text-2xl">
                {data.teams.map((t) => <li key={t.id} className="rounded-full bg-sun px-4 py-1 font-bold text-ink">{t.name}</li>)}
              </ul>
            </div>
            <div className="rounded-3xl bg-paper p-6 text-center text-xl font-bold text-ink">
              <QRCodeSVG value={location.origin} size={300} bgColor="#fff8ea" fgColor="#17142b" />
              <p className="mt-4">{location.host}</p>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
