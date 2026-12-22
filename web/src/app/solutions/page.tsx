import type { Metadata } from "next";
import { SolutionsPage } from "@/components/marketing/marketing-pages";

export const metadata: Metadata = { title: "Solutions", description: "Use Likhio to explore ideas, plan work, and explain a lesson on an open canvas." };

export default function Page() { return <SolutionsPage />; }
