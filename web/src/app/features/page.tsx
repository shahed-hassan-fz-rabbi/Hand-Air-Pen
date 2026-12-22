import type { Metadata } from "next";
import { FeaturesPage } from "@/components/marketing/marketing-pages";

export const metadata: Metadata = { title: "Features", description: "Explore the browser canvas, local Air Writing, and portable Likhio boards." };

export default function Page() { return <FeaturesPage />; }
