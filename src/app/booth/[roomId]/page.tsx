import { BoothRoom } from "@/components/BoothRoom";

export default async function BoothRoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ roomId: string }>;
  searchParams: Promise<{ invite?: string }>;
}) {
  const { roomId } = await params;
  const { invite } = await searchParams;
  return <BoothRoom roomId={roomId} inviteToken={invite ?? ""} />;
}
