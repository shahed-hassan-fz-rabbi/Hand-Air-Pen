import type { Metadata } from "next";
import { DownloadPage } from "@/components/marketing/marketing-pages";

export const metadata: Metadata = { title: "Windows app", description: "The Likhio Windows installer is an unsigned prototype and is not available for public download." };

export default function Page() { return <DownloadPage />; }
