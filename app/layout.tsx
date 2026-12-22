import type { Metadata } from "next";
import { meta } from "@/lib/meta";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { ExperienceProvider } from "@/components/experience/ExperienceProvider";
import { caveat, fraunces, hanken, syne } from "./fonts";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-serif",
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // link previews (LinkedIn, iMessage, Slack) need absolute image URLs on the real domain
  metadataBase: new URL("https://adarshsetty.is-a.dev"),
  ...meta(
    "Adarsh Setty — Engineer, Product Builder, AI Safety",
    "Portfolio of Adarsh Setty, Computer Science at Georgia Tech: trading systems, AI products and technical AI safety.",
  ),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable} ${syne.variable} ${fraunces.variable} ${hanken.variable} ${caveat.variable} antialiased`}
      >
        <ExperienceProvider>{children}</ExperienceProvider>
        <Analytics />
      </body>
    </html>
  );
}
