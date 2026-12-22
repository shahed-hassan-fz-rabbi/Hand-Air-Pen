import type { Metadata } from "next";
import { ClassroomScreen } from "@/components/classroom/classroom-screen";

export const metadata: Metadata = { title: "Start a live classroom" };

export default function NewClassroomPage() {
  return <ClassroomScreen />;
}
