import type { Metadata } from "next";
import { PricingPage } from "@/components/marketing/marketing-pages";

export const metadata: Metadata = { title: "Pricing", description: "Likhio paid plans are not available yet. Start a free local board in your browser." };

export default function Page() { return <PricingPage />; }
