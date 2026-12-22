import type { Metadata } from "next";
import { AboutPage } from "@/components/marketing/marketing-pages";

export const metadata: Metadata = { title: "About Likhio", description: "Learn about Likhio, a local-first canvas for handwriting, notes, and diagrams." };

export default function Page() { return <AboutPage />; }
