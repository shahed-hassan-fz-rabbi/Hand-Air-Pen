import type { Metadata } from "next";
import localFont from "next/font/local";
import { OfflineServiceWorker } from "@/components/layout/offline-service-worker";
import "./globals.css";

const manrope = localFont({
  src: "../../public/fonts/Manrope-wght.ttf",
  variable: "--font-manrope",
  weight: "200 800",
  display: "swap",
  preload: true,
});

const hindSiliguri = localFont({
  src: [
    { path: "../../public/fonts/HindSiliguri-Regular.ttf", weight: "400" },
    { path: "../../public/fonts/HindSiliguri-SemiBold.ttf", weight: "600" },
  ],
  variable: "--font-hind-siliguri",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: { default: "Likhio — Ideas take shape here", template: "%s · Likhio" },
  description: "A calm, collaborative space to sketch ideas, teach, and think together.",
  applicationName: "Likhio",
  icons: { icon: "/icon.svg" },
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${manrope.variable} ${hindSiliguri.variable}`}>
      <body>{children}<OfflineServiceWorker /></body>
    </html>
  );
}
