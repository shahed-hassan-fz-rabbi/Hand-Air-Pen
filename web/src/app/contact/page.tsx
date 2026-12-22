import type { Metadata } from "next";
import { ContactPage } from "@/components/marketing/marketing-pages";

export const metadata: Metadata = { title: "Contact", description: "Find current Likhio support and account recovery options." };

export default function Page() { return <ContactPage />; }
