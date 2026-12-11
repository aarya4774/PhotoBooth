import type { Metadata, Viewport } from "next";
import { Caveat, IBM_Plex_Mono, Inter } from "next/font/google";
import { SoundProvider } from "@/components/SoundProvider";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-sans",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
});

const caveat = Caveat({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-hand",
});

export const metadata: Metadata = {
  title: "Together Booth — Liquid Glass Long-Distance Photobooth",
  description:
    "Two cities, one invitation link, live dual cameras, and cinematic film photobooth strips developed together.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F8F7F4",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${plexMono.variable} ${caveat.variable}`}
    >
      <body className="paper-grain ambient-canvas min-h-screen bg-ivory text-graphite selection:bg-blush selection:text-graphite">
        <SoundProvider>{children}</SoundProvider>
      </body>
    </html>
  );
}
