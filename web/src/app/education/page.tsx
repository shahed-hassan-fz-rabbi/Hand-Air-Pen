import type { Metadata } from "next";
import { EducationPage } from "@/components/marketing/marketing-pages";

export const metadata: Metadata = { title: "Likhio for education", description: "Prepare visual lesson notes and editable classroom boards with Likhio." };

export default function Page() { return <EducationPage />; }
