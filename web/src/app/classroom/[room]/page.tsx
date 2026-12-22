import type { Metadata } from "next";
import { ClassroomScreen } from "@/components/classroom/classroom-screen";

export const metadata: Metadata = { title: "Join a live classroom" };

export default async function JoinClassroomPage({ params }: { params: Promise<{ room: string }> }) {
  const { room } = await params;
  return <ClassroomScreen roomFromUrl={room} />;
}
