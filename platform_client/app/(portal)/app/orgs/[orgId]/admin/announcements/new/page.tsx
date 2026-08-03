import { AnnouncementForm } from "@/components/announcements/announcement-form";

type Props = { params: Promise<{ orgId: string }> };

export default async function NewAnnouncementPage({ params }: Props) {
  const { orgId } = await params;
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h2 className="font-heading text-xl font-bold">New announcement</h2>
      <AnnouncementForm orgId={orgId} />
    </div>
  );
}
