import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic, Aref_Ruqaa } from "next/font/google";
import "./globals.css";

const plex = IBM_Plex_Sans_Arabic({ subsets: ["arabic"], weight: ["400", "500", "600"], variable: "--font-plex" });
const ruqaa = Aref_Ruqaa({ subsets: ["arabic"], weight: ["700"], variable: "--font-ruqaa" });

export const metadata: Metadata = { title: "خيال للديكور" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${plex.variable} ${ruqaa.variable}`}>
      <body>{children}</body>
    </html>
  );
}
