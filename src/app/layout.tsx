import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import "./globals.css";

const font = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: "Musikkquiz 2026",
  description: "Én telefon per lag. Bli med og gjett.",
  robots: { index: false },
};
export const viewport: Viewport = { themeColor: "#17142b" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="nb" className={font.variable}>
      <body>{children}</body>
    </html>
  );
}
