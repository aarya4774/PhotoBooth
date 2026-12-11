import { InvitationScreen } from "@/components/InvitationScreen";

export default async function InvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ roomId: string }>;
  searchParams: Promise<{ invite?: string }>;
}) {
  const { roomId } = await params;
  const { invite } = await searchParams;
  return <InvitationScreen roomId={roomId} inviteToken={invite ?? ""} />;
}
