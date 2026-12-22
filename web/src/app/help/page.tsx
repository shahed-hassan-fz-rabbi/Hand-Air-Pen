import type { Metadata } from "next";
import { HelpPage } from "@/components/marketing/marketing-pages";

export const metadata: Metadata = { title: "Help center", description: "Find answers about local boards, Air Writing, file export, and Likhio accounts." };

export default function Page() { return <HelpPage />; }
