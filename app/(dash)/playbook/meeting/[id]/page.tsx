import MeetingMode from "@/components/playbook/MeetingMode";
import { meetingById } from "@/lib/playbook";
import Link from "next/link";
import { notFound } from "next/navigation";

export default async function MeetingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const meeting = meetingById(id);
  if (!meeting) notFound();
  const team = id.includes("dev") ? "Development" : id.includes("design") ? "Design" : undefined;

  return (
    <>
      <p className="small">
        <Link href="/playbook?tab=meetings">← Meetings</Link>
      </p>
      <MeetingMode meeting={meeting} team={team} />
    </>
  );
}
