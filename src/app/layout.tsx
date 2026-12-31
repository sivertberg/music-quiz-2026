import type { Metadata, Viewport } from "next";
import { Archivo, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";

const font = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin", "latin-ext"] });
// Widest cut in the Wrapped round, narrowest in the song round.
const wide = Archivo({ variable: "--font-archivo", subsets: ["latin", "latin-ext"], axes: ["wdth"] });

export const metadata: Metadata = {
  title: "Musikkquiz 2026",
  description: "Én telefon per lag. Bli med og gjett.",
  robots: { index: false },
};
export const viewport: Viewport = { themeColor: "#17142b" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="nb" className={`${font.variable} ${wide.variable}`}>
      <body>{children}</body>
    </html>
  );
}
