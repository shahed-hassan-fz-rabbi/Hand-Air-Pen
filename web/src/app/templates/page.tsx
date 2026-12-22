import type { Metadata } from "next";
import { TemplatesPage } from "@/components/marketing/marketing-pages";

export const metadata: Metadata = { title: "Templates", description: "Start an idea workshop, weekly planning board, or lesson notes." };

export default function Page() { return <TemplatesPage />; }
